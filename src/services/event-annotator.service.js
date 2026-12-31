'use strict';

const mongoose = require('mongoose');
const Event = require('../models/Event');
const EventAnnotator = require('../models/EventAnnotator');
const EventCoOrganizer = require('../models/EventCoOrganizer');
const User = require('../models/User');
const { generateToken, hashToken } = require('./token.service');
const { createNotificationSafe } = require('./notification.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const communicationService = require('./communication.service');
const {
  INVITE_TTL_MS,
  normalizeEmail,
  isActiveAccount,
  requireOwner
} = require('./event-co-organizer.service');

const OWNER_ONLY = 'Only the primary event owner can manage annotators.';
const USER_FACING_ERRORS = new Set([
  'Event not found.',
  OWNER_ONLY,
  'No HelloRun account uses that email address. Ask them to sign up first.',
  'The invited account must be active and email verified.',
  'That account owns this event and can already suggest edits.',
  'That account is a co-organizer and can already suggest edits.',
  'That account is already an annotator.',
  'An active invitation already exists for that account.',
  'Annotator record not found.',
  'Only pending invitations can be cancelled.',
  'Only active annotators can be removed.',
  'Only pending invitations can be resent.',
  'The invited account is no longer eligible.',
  'The invited account email has changed. Cancel this invitation and invite the current address.'
]);

async function requireAnnotatorManager(eventId, actorId, actorRole) {
  try {
    return await requireOwner(eventId, actorId, actorRole);
  } catch (error) {
    if (error.code === 'OWNER_REQUIRED') error.message = OWNER_ONLY;
    throw error;
  }
}

async function inviteAnnotator({ eventId, email, invitedBy, actorRole = '', now = new Date() }) {
  const event = await requireAnnotatorManager(eventId, invitedBy, actorRole);
  const invitedEmail = normalizeEmail(email);
  const user = await User.findOne({ email: invitedEmail })
    .select('_id email firstName lastName emailVerified accountStatus')
    .lean();
  if (!user) throw new Error('No HelloRun account uses that email address. Ask them to sign up first.');
  if (!user.emailVerified || !isActiveAccount(user)) throw new Error('The invited account must be active and email verified.');
  if (String(user._id) === String(event.organizerId)) throw new Error('That account owns this event and can already suggest edits.');
  if (await EventCoOrganizer.exists({ eventId, userId: user._id, status: 'active' })) {
    throw new Error('That account is a co-organizer and can already suggest edits.');
  }

  const existing = await EventAnnotator.findOne({ eventId, userId: user._id }).select('+tokenHash');
  if (existing?.status === 'active') throw new Error('That account is already an annotator.');
  if (existing?.status === 'pending' && existing.expiresAt && existing.expiresAt > now) {
    throw new Error('An active invitation already exists for that account.');
  }

  const token = generateToken(32);
  const membership = existing || new EventAnnotator({ eventId, userId: user._id });
  membership.set({
    invitedEmail,
    status: 'pending',
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
    invitedBy,
    invitedAt: now,
    acceptedAt: null,
    declinedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    revokedAt: null,
    revokedBy: null
  });
  await membership.save();
  await sendInvite({ event, membership, user, token });
  audit('event.annotator_invited', event, invitedBy, membership);
  return { event, membership, user, token };
}

async function resendInvitation({ eventId, membershipId, actorId, actorRole = '', now = new Date() }) {
  const event = await requireAnnotatorManager(eventId, actorId, actorRole);
  const membership = await findForEvent(eventId, membershipId);
  if (!membership || membership.status !== 'pending') throw new Error('Only pending invitations can be resent.');
  const user = await User.findById(membership.userId).select('_id email firstName lastName emailVerified accountStatus').lean();
  if (!user || !user.emailVerified || !isActiveAccount(user)) throw new Error('The invited account is no longer eligible.');
  if (normalizeEmail(user.email) !== membership.invitedEmail) {
    throw new Error('The invited account email has changed. Cancel this invitation and invite the current address.');
  }
  const token = generateToken(32);
  membership.set({ tokenHash: hashToken(token), expiresAt: new Date(now.getTime() + INVITE_TTL_MS), invitedAt: now, invitedBy: actorId });
  await membership.save();
  await sendInvite({ event, membership, user, token });
  audit('event.annotator_invitation_resent', event, actorId, membership);
  return membership;
}

async function cancelOrRevoke({ eventId, membershipId, actorId, actorRole = '', action }) {
  const event = await requireAnnotatorManager(eventId, actorId, actorRole);
  const membership = await findForEvent(eventId, membershipId);
  if (!membership) throw new Error('Annotator record not found.');
  const cancel = action === 'cancel';
  if (cancel && membership.status !== 'pending') throw new Error('Only pending invitations can be cancelled.');
  if (!cancel && membership.status !== 'active') throw new Error('Only active annotators can be removed.');
  const now = new Date();
  membership.set({ status: cancel ? 'cancelled' : 'revoked', tokenHash: '' });
  membership.set(cancel ? { cancelledAt: now, cancelledBy: actorId } : { revokedAt: now, revokedBy: actorId });
  await membership.save();
  audit(`event.annotator_${cancel ? 'cancelled' : 'revoked'}`, event, actorId, membership);
  if (!cancel) {
    await createNotificationSafe({
      userId: membership.userId,
      type: 'event_annotator_revoked',
      title: 'Annotator access removed',
      message: `Your proof annotator access to ${event.title} has been removed.`,
      href: `/events/${event.slug}`,
      dedupeKey: `event-annotator-revoked-${membership._id}-${now.getTime()}`
    }, 'annotator revocation notification');
  }
  return membership;
}

/** Looks up a pending invitation by emailed token or by the in-app membership id. */
async function resolveInvitation({ token = '', membershipId = '', now = new Date() }) {
  let membership = null;
  if (token) {
    if (!/^[a-f0-9]{64}$/i.test(token)) return { ok: false, reason: 'invalid' };
    membership = await EventAnnotator.findOne({ tokenHash: hashToken(token) }).select('+tokenHash');
  } else if (mongoose.Types.ObjectId.isValid(String(membershipId))) {
    membership = await EventAnnotator.findById(membershipId).select('+tokenHash');
  }
  if (!membership) return { ok: false, reason: 'invalid' };
  if (membership.status !== 'pending') return { ok: false, reason: membership.status };
  if (!membership.expiresAt || membership.expiresAt <= now) {
    membership.set({ status: 'expired', tokenHash: '' });
    await membership.save();
    return { ok: false, reason: 'expired' };
  }
  const event = await Event.findOne({ _id: membership.eventId, isDeleted: { $ne: true } }).select('title slug').lean();
  if (!event) return { ok: false, reason: 'event_unavailable' };
  return { ok: true, membership, event };
}

function checkRecipient(membership, user) {
  if (!user || String(user._id) !== String(membership.userId) || normalizeEmail(user.email) !== membership.invitedEmail) {
    return 'account_mismatch';
  }
  if (!user.emailVerified || !isActiveAccount(user)) return 'account_ineligible';
  return '';
}

async function respondToInvitation({ token = '', membershipId = '', user, decision }) {
  const now = new Date();
  const resolved = await resolveInvitation({ token, membershipId, now });
  if (!resolved.ok) return resolved;
  const reason = checkRecipient(resolved.membership, user);
  if (reason) return { ok: false, reason };
  const accepted = decision === 'accept';
  const membership = await EventAnnotator.findOneAndUpdate({
    _id: resolved.membership._id,
    tokenHash: resolved.membership.tokenHash,
    status: 'pending',
    expiresAt: { $gt: now }
  }, {
    $set: {
      status: accepted ? 'active' : 'declined',
      acceptedAt: accepted ? now : null,
      declinedAt: accepted ? null : now,
      tokenHash: ''
    }
  }, { new: true });
  if (!membership) return { ok: false, reason: 'used' };
  audit(`event.annotator_${accepted ? 'accepted' : 'declined'}`, resolved.event, user._id, membership);
  return { ok: true, membership, event: resolved.event };
}

/** Active and unexpired pending annotators, for the event team section. */
async function listEventAnnotators(eventId, { now = new Date() } = {}) {
  const rows = await EventAnnotator.find({
    eventId,
    $or: [{ status: 'active' }, { status: 'pending', expiresAt: { $gt: now } }]
  })
    .sort({ status: 1, acceptedAt: 1, invitedAt: 1, _id: 1 })
    .populate('userId', 'firstName lastName email displayName accountStatus')
    .lean();
  return rows
    .filter((row) => isActiveAccount(row.userId))
    .map((row) => ({
      id: String(row._id),
      name: row.userId.displayName || [row.userId.firstName, row.userId.lastName].filter(Boolean).join(' ') || 'Unnamed account',
      email: row.userId.email || row.invitedEmail,
      status: row.status,
      expiresAt: row.status === 'pending' ? row.expiresAt : null
    }));
}

/** Where this account may annotate: everywhere, or only the listed events. */
async function getAnnotatorScope(user) {
  if (user?.isAnnotator) return { platform: true, eventIds: [] };
  const rows = user?._id
    ? await EventAnnotator.find({ userId: user._id, status: 'active' }).select('eventId').lean()
    : [];
  return { platform: false, eventIds: rows.map((row) => row.eventId) };
}

async function canAnnotateEvent(userId, eventId) {
  if (await User.exists({ _id: userId, isAnnotator: true })) return true;
  return Boolean(await EventAnnotator.exists({ userId, eventId, status: 'active' }));
}

function getAnnotatorErrorMessage(error) {
  const message = String(error?.message || '');
  return USER_FACING_ERRORS.has(message) ? message : 'Unable to update annotators. Please try again.';
}

function findForEvent(eventId, membershipId) {
  if (!mongoose.Types.ObjectId.isValid(String(membershipId || ''))) return null;
  return EventAnnotator.findOne({ _id: membershipId, eventId }).select('+tokenHash');
}

async function sendInvite({ event, membership, user, token }) {
  const baseUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/$/, '');
  await communicationService.notify('event.annotator_invited', {
    notification: {
      userId: user._id,
      type: 'event_annotator_invited',
      title: 'Proof annotator invitation',
      message: `You were invited to check run proofs for ${event.title}.`,
      // The in-app link uses the membership id, never the raw email token.
      href: `/annotator/invitations/account/${membership._id}`,
      dedupeKey: `event-annotator-invite-${membership._id}-${membership.invitedAt.getTime()}`,
      metadata: { eventId: String(event._id), membershipId: String(membership._id) }
    },
    email: {
      to: user.email,
      firstName: user.firstName || '',
      eventTitle: event.title,
      invitationUrl: `${baseUrl}/annotator/invitations/${token}`,
      expiresAt: membership.expiresAt.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }),
      metadata: { eventId: String(event._id), membershipId: String(membership._id) }
    }
  });
}

function audit(action, event, actorMongoUserId, membership) {
  recordCriticalAuditEventInBackground({
    action,
    actorMongoUserId,
    targetType: 'event',
    targetId: String(event._id),
    notes: JSON.stringify({ membershipId: String(membership._id), targetUserId: String(membership.userId) }),
    idempotencyKey: `event-annotator:${action}:${membership._id}:${membership.invitedAt?.getTime?.() || 0}`
  });
}

module.exports = {
  inviteAnnotator,
  resendInvitation,
  cancelOrRevoke,
  resolveInvitation,
  checkRecipient,
  respondToInvitation,
  listEventAnnotators,
  getAnnotatorScope,
  canAnnotateEvent,
  getAnnotatorErrorMessage
};
