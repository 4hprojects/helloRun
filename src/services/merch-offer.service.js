'use strict';

/*
 * Tells registered runners about merch: a section in the confirmation email, then one
 * separate email after three days if they have not bought. Runners who registered before
 * merch was turned on get that email only from send-merch-offer.js, after the owner checks
 * the count. A runner gets the separate email at most once for each registration.
 */

const Event = require('../models/Event');
const EventReminderDelivery = require('../models/EventReminderDelivery');
const PackageUpgrade = require('../models/PackageUpgrade');
const Registration = require('../models/Registration');
const User = require('../models/User');
const logger = require('../utils/logger');
const { createEmailUnsubscribeToken } = require('../utils/email-unsubscribe-token');
const { isMerchOnSale, canAddMerch, getMerchOptions } = require('../utils/merch-options');
const { notifyWithRetry } = require('./reliable-communication.service');

const OFFER_KEY = 'event.merch_offer';
const FOLLOW_UP_DELAY_MS = 3 * 24 * 60 * 60 * 1000;
// Resend accepts about two emails a second.
const SEND_INTERVAL_MS = 600;

const hasOptedOut = (user) => (user?.notificationPreferences?.emailOptOut || [])
  .some((key) => key === OFFER_KEY || key === 'event.promotion');

function buildMerchOffer({ event, registration, user, now = new Date() }) {
  if (!user || hasOptedOut(user) || !isMerchOnSale(event, now) || !canAddMerch(registration)) return null;
  const items = getMerchOptions(event, registration, now).map((option) => ({
    name: option.name,
    amountText: option.amountText,
    includedText: option.includedItems.join(', '),
    shippingLabel: option.shippingLabel,
    imageUrl: option.imageUrl
  }));
  if (!items.length) return null;
  const appUrl = String(process.env.APP_URL || 'https://hellorun.online').replace(/\/+$/, '');
  const token = createEmailUnsubscribeToken({ userId: user._id, key: OFFER_KEY });
  return {
    items,
    merchUrl: `${appUrl}/my-registrations/${registration._id}/merch`,
    unsubscribeUrl: token
      ? `${appUrl}/unsubscribe?token=${encodeURIComponent(token)}`
      : `${appUrl}/unsubscribe?key=${encodeURIComponent(OFFER_KEY)}`
  };
}

const defaults = {
  findRegistrations: (filter) => Registration.find(filter)
    .select('userId status paymentStatus paymentAmountDue packageShipping.rule raceDistance participant.firstName registeredAt')
    .sort({ registeredAt: 1 })
    .lean(),
  findOffered: (eventId) => EventReminderDelivery.distinct('registrationId', { eventId, reminderType: 'merch_offer' }),
  findOrdered: (eventId) => PackageUpgrade.distinct('registrationId', { eventId }),
  findUsers: (ids) => User.find({ _id: { $in: ids } })
    .select('email firstName emailVerified accountStatus notificationPreferences').lean(),
  claim: (entry) => EventReminderDelivery.create(entry),
  finish: (id, values) => EventReminderDelivery.updateOne({ _id: id }, { $set: values }),
  release: (id) => EventReminderDelivery.deleteOne({ _id: id }),
  notify: notifyWithRetry,
  wait: (ms) => new Promise((resolve) => { setTimeout(resolve, ms); })
};

/** @param {'new'|'early'} audience registered after, or before, merch was turned on */
async function sendMerchOffers({ event, audience, now = new Date(), limit = 20, dryRun = false }, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  const counts = { registered: 0, alreadyOffered: 0, alreadyOrdered: 0, unverified: 0, optedOut: 0, notEligible: 0, ready: 0, sent: 0, failed: 0, stoppedBy: '' };
  if (!isMerchOnSale(event, now) || !event.merchOffersEnabledAt) return counts;

  const registrations = await deps.findRegistrations({
    eventId: event._id,
    userId: { $ne: null },
    status: { $in: ['confirmed', 'paid'] },
    registeredAt: audience === 'early'
      ? { $lt: event.merchOffersEnabledAt }
      : { $gte: event.merchOffersEnabledAt, $lte: new Date(now.getTime() - FOLLOW_UP_DELAY_MS) }
  });
  counts.registered = registrations.length;
  if (!registrations.length) return counts;

  const toSet = (ids) => new Set(ids.map(String));
  const [offered, ordered, users] = await Promise.all([
    deps.findOffered(event._id).then(toSet),
    deps.findOrdered(event._id).then(toSet),
    deps.findUsers(registrations.map((item) => item.userId))
  ]);
  const userById = new Map(users.map((user) => [String(user._id), user]));

  for (const registration of registrations) {
    const id = String(registration._id);
    const user = userById.get(String(registration.userId));
    const isReachable = user?.email && user.emailVerified && !['suspended', 'closed'].includes(user.accountStatus);
    const offer = buildMerchOffer({ event, registration, user, now });
    if (offered.has(id)) counts.alreadyOffered += 1;
    else if (ordered.has(id) || registration.packageShipping?.rule) counts.alreadyOrdered += 1;
    else if (!isReachable) counts.unverified += 1;
    else if (hasOptedOut(user)) counts.optedOut += 1;
    else if (!offer) counts.notEligible += 1;
    else {
      counts.ready += 1;
      if (!dryRun && !counts.stoppedBy && counts.sent + counts.failed < limit) {
        // eslint-disable-next-line no-await-in-loop
        await sendOne({ event, registration, user, offer, now, counts, deps });
      }
    }
  }
  return counts;
}

async function sendOne({ event, registration, user, offer, now, counts, deps }) {
  const metadata = { registrationId: String(registration._id), eventId: String(event._id) };
  let delivery;
  try {
    // Claimed before sending and never claimed twice: a missed offer is better than two.
    delivery = await deps.claim({
      registrationId: registration._id, eventId: event._id, userId: user._id,
      reminderType: 'merch_offer', scheduledFor: now, status: 'processing', claimedAt: now, attemptCount: 1
    });
  } catch (error) {
    if (error?.code === 11000) return;
    throw error;
  }
  try {
    const result = await deps.notify(OFFER_KEY, {
      email: {
        to: user.email,
        recipientUserId: user._id,
        firstName: user.firstName || registration.participant?.firstName || 'Runner',
        eventTitle: event.title,
        offer,
        metadata
      }
    }, { source: 'registration.merch_offer', idempotencyKey: `merch-offer:${registration._id}` });
    const email = result?.email || {};
    if (!result?.queued && email.status === 'skipped' && email.reason) {
      // Nothing was sent because of the daily limit or a setting. Try again later.
      await deps.release(delivery._id);
      counts.stoppedBy = email.reason;
      return;
    }
    await deps.finish(delivery._id, {
      status: 'completed', emailStatus: result?.queued ? 'queued' : email.status || '', completedAt: now, deliveredAt: now
    });
    counts.sent += 1;
    await deps.wait(SEND_INTERVAL_MS);
  } catch (error) {
    counts.failed += 1;
    logger.error('Merch offer failed:', { registrationId: metadata.registrationId, error: error.message });
    await deps.finish(delivery._id, { status: 'failed', lastError: String(error.message).slice(0, 1000), completedAt: now });
  }
}

async function processMerchFollowUps({ now = new Date() } = {}) {
  const events = await Event.find({ merchOffersEnabled: true, status: 'published', isDeleted: { $ne: true }, eventEndAt: { $gt: now } }).lean();
  let sent = 0;
  for (const event of events) {
    // eslint-disable-next-line no-await-in-loop
    const counts = await sendMerchOffers({ event, audience: 'new', now });
    sent += counts.sent;
    if (counts.stoppedBy) break;
  }
  return { sent };
}

module.exports = { OFFER_KEY, buildMerchOffer, sendMerchOffers, processMerchFollowUps };
