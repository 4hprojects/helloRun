// src/services/guest-registration-claim.service.js
// Moving a guest registration onto an account.
//
// The proof of ownership is a verified email. A guest registered with an address; if an
// account holder has proved they control that same address, they are the same person for
// this purpose. Nothing weaker will do — the registration reference is printed and spoken
// aloud, and the management link can be forwarded.
//
// Matching is never enough on its own to *act*. A match makes a registration claimable;
// the person still has to confirm each one, so nothing is silently merged into an account
// on the strength of an address alone.

const mongoose = require('mongoose');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const { revokeTokensForRegistration } = require('./guest-registration-token.service');
const { syncRegistrationPaymentShadow } = require('./registration-payment-shadow.service');
const { canRegisterAgain } = require('../utils/re-registration');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const logger = require('../utils/logger');

/**
 * Why an account cannot claim anything at all.
 * Returns null when it can.
 */
function getClaimEligibilityError(user) {
  if (!user) return 'Sign in to claim a registration.';
  if (!user.emailVerified) {
    // Without this, registering an address you do not control would be enough to take
    // somebody else's registration.
    return 'Verify your email address before claiming a registration.';
  }
  if (['restricted', 'suspended', 'closed'].includes(String(user.accountStatus || ''))) {
    return 'This account cannot claim registrations.';
  }
  return null;
}

/**
 * Guest registrations that belong to this account's verified address.
 *
 * Cancelled ones are excluded: there is nothing to take ownership of, and surfacing them
 * would just invite a confusing failure.
 */
async function findClaimableRegistrations(user) {
  if (getClaimEligibilityError(user)) return [];

  const email = String(user.email || '').trim().toLowerCase();
  if (!email) return [];

  const registrations = await Registration.find({
    participantType: 'guest',
    userId: null,
    'participant.email': email,
    status: { $ne: 'cancelled' }
  })
    .select('eventId confirmationCode participant raceDistance participationMode paymentStatus registeredAt')
    .sort({ registeredAt: -1 })
    .lean();

  if (registrations.length === 0) return [];

  const events = await Event.find({ _id: { $in: registrations.map((r) => r.eventId) } })
    .select('title slug eventStartAt venueName')
    .lean();
  const eventsById = new Map(events.map((event) => [String(event._id), event]));

  // An account may already hold a registration for the same event, in which case
  // claiming would collide with the one-per-account index. Surface that as a reason
  // rather than letting the write fail.
  const existing = await Registration.find({
    userId: user._id,
    eventId: { $in: registrations.map((r) => r.eventId) }
  })
    .select('eventId status paymentStatus paymentAmountDue addOnsSubtotal paymentProof.url paymentProof.uploadedAt unpaidClosedAt')
    .lean();
  const alreadyRegistered = new Set(existing.filter((r) => !canRegisterAgain(r)).map((r) => String(r.eventId)));

  return registrations.map((registration) => ({
    registrationId: String(registration._id),
    confirmationCode: registration.confirmationCode,
    raceDistance: registration.raceDistance,
    participationMode: registration.participationMode,
    paymentStatus: registration.paymentStatus,
    registeredAt: registration.registeredAt,
    event: eventsById.get(String(registration.eventId)) || null,
    blockedReason: alreadyRegistered.has(String(registration.eventId))
      ? 'You already have a registration for this event.'
      : null
  }));
}

/**
 * Take a cancelled registration off its account, so the account can hold the new one.
 *
 * An account has one registration per event. The cancelled record is kept, with its details.
 * @returns {Promise<Function>} puts it back
 */
async function detachCancelledRegistration(cancelled, userId) {
  const moveTo = async (owner, participantType) => {
    // Save only while nobody else has moved it, so a double submit cannot detach it twice.
    cancelled.$where = { userId: cancelled.userId, status: 'cancelled' };
    cancelled.userId = owner;
    cancelled.participantType = participantType;
    await cancelled.save();
  };
  await moveTo(null, 'guest');
  // PostgreSQL has the same one-per-account rule, and the save hook does not wait for it.
  if (process.env.DATABASE_URL) {
    await syncRegistrationPaymentShadow(cancelled, { operation: 'live_sync' }).catch((error) => {
      logger.error(`[Claim] Shadow sync failed for cancelled registration ${cancelled._id}: ${error.message}`);
    });
  }
  return () => moveTo(userId, 'account');
}

/**
 * Move one guest registration onto an account.
 *
 * @param {Object} input
 * @param {string} input.registrationId
 * @param {Object} input.user - the signed-in account, with email and emailVerified
 */
async function claimRegistration({ registrationId, user }) {
  const eligibility = getClaimEligibilityError(user);
  if (eligibility) throw new Error(eligibility);

  if (!mongoose.Types.ObjectId.isValid(String(registrationId || ''))) {
    throw new Error('Invalid registration reference.');
  }

  const registration = await Registration.findById(registrationId);
  if (!registration) throw new Error('Registration not found.');

  if (registration.participantType !== 'guest' || registration.userId) {
    throw new Error('That registration already belongs to an account.');
  }
  if (registration.status === 'cancelled') {
    throw new Error('That registration was cancelled.');
  }

  // The check that actually matters. Everything else is bookkeeping.
  const claimantEmail = String(user.email || '').trim().toLowerCase();
  const registrationEmail = String(registration.participant?.email || '').trim().toLowerCase();
  if (!claimantEmail || claimantEmail !== registrationEmail) {
    throw new Error('This registration was made with a different email address.');
  }

  const duplicate = await Registration.findOne({
    userId: user._id,
    eventId: registration.eventId
  });
  if (duplicate && !canRegisterAgain(duplicate)) {
    throw new Error('You already have a registration for this event.');
  }

  const restoreCancelled = duplicate ? await detachCancelledRegistration(duplicate, user._id) : null;

  registration.userId = user._id;
  registration.participantType = 'account';

  // save() rather than an atomic update, so the post-save hook re-syncs the Postgres
  // shadow — the row now has a user, and onsite operations resolve through it.
  try {
    await registration.save();
  } catch (error) {
    await restoreCancelled?.().catch((restoreError) => {
      logger.error(`[Claim] Could not restore cancelled registration ${duplicate._id}: ${restoreError.message}`);
    });
    throw error;
  }
  const { updateAssignmentOwner } = require('./race-bib-assignment.service');
  await updateAssignmentOwner(registration._id).catch((error) => {
    logger.error(`[Claim] Could not update bib owner for ${registration._id}: ${error.message}`);
  });

  // The guest links were the only way in while it had no owner. It has one now, so they
  // stop working; a forwarded link must not outlive the claim.
  await revokeTokensForRegistration(registration._id);

  recordCriticalAuditEventInBackground({
    actorMongoUserId: user._id,
    action: 'registration.claimed',
    targetType: 'registration',
    targetId: String(registration._id),
    statusFrom: 'guest',
    statusTo: 'account',
    notes: `Claimed by ${claimantEmail}`,
    occurredAt: new Date()
  });

  // An onsite result approved while this was a guest entry ranks but stops short of a
  // certificate and badges. The verified email that just proved ownership is exactly what
  // those were waiting for, so hand them over now.
  const { materialiseClaimedRegistration } = require('./onsite-result-submission.service');
  const materialised = await materialiseClaimedRegistration({ registration, user });

  logger.debug(
    `[Claim] Registration ${registration._id} claimed by user ${user._id}` +
      (materialised.materialised ? ` (result ${materialised.submissionId} materialised)` : '')
  );
  return registration;
}

module.exports = {
  getClaimEligibilityError,
  findClaimableRegistrations,
  claimRegistration,
  detachCancelledRegistration
};
