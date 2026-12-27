'use strict';

/*
 * Runners may add activities while their payment is pending. Those activities are held:
 * nothing can approve them, and public leaderboards leave them out, until the payment is
 * approved. The hold is read from the registration, so there is no extra state to keep in step.
 */

const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const Event = require('../models/Event');
const logger = require('../utils/logger');
const { PENDING_PAYMENT_STATUSES, isHeldForPayment } = require('../utils/payment-workflow');

const HELD_APPROVAL_MESSAGE = 'Approve the payment first. This runner’s registration is not paid yet.';

/** @param {Object} entry a run result or challenge activity */
async function isEntryHeldForPayment(entry) {
  if (!entry?.registrationId || entry.isPersonalRecord) return false;
  const registration = await Registration.findById(entry.registrationId).select('paymentStatus').lean();
  return isHeldForPayment(registration);
}

async function assertEntryNotHeldForPayment(entry) {
  if (!await isEntryHeldForPayment(entry)) return;
  const error = new Error(HELD_APPROVAL_MESSAGE);
  error.code = 'payment_pending';
  throw error;
}

/** Registration ids whose activities must not be counted or shown publicly yet. */
async function getHeldRegistrationIds(eventIds) {
  return Registration.distinct('_id', {
    eventId: { $in: [].concat(eventIds) },
    paymentStatus: { $in: PENDING_PAYMENT_STATUSES }
  });
}

/**
 * Runs after a payment is approved. Entries that qualify for automatic approval are approved;
 * the rest stay in the organizer's queue. One failing entry does not stop the others.
 */
async function releaseHeldActivities(registrationId) {
  const { applyAutoApprovalIfEligible } = require('./submission.service');
  const { applyAccumulatedAutoApprovalIfEligible } = require('./accumulated-activity.service');
  const { invalidateLeaderboardCache } = require('./leaderboard.service');
  const waiting = { registrationId, status: 'submitted' };
  const [results, activities] = await Promise.all([
    Submission.find(waiting),
    AccumulatedActivitySubmission.find(waiting)
  ]);
  const entries = [
    ...results.map((entry) => [entry, applyAutoApprovalIfEligible]),
    ...activities.map((entry) => [entry, applyAccumulatedAutoApprovalIfEligible])
  ];
  if (!entries.length) return 0;
  for (const [entry, approveIfEligible] of entries) {
    try {
      await approveIfEligible(entry);
    } catch (error) {
      logger.error('Held activity was not rechecked after payment approval:', { entryId: String(entry._id), error: error.message });
    }
  }
  const event = await Event.findById(entries[0][0].eventId).select('slug').lean();
  if (event?.slug) invalidateLeaderboardCache(event.slug);
  return entries.length;
}

function releaseHeldActivitiesInBackground(registrationId) {
  releaseHeldActivities(registrationId).catch((error) => {
    logger.error('Held activities were not rechecked after payment approval:', { registrationId: String(registrationId), error: error.message });
  });
}

module.exports = {
  HELD_APPROVAL_MESSAGE,
  isEntryHeldForPayment,
  assertEntryNotHeldForPayment,
  getHeldRegistrationIds,
  releaseHeldActivities,
  releaseHeldActivitiesInBackground
};
