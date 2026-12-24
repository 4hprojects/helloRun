// src/services/registration-cancellation.service.js
// Organiser-initiated registration cancellation.
//
// `cancelled` and `refunded` were already valid Registration statuses and downstream code
// reacted to them — submissions are blocked, the runner dashboard buckets them into
// history — but nothing ever set them. The app's own policy copy said as much: "No general
// runner-facing cancellation endpoint currently exists."
//
// Cancelling has to reach more than the Mongo document: the slot must free up, the bib
// must become reusable, and any check-in must stop counting.

const mongoose = require('mongoose');
const Registration = require('../models/Registration');
const PackageUpgrade = require('../models/PackageUpgrade');
const Event = require('../models/Event');
const User = require('../models/User');
const { getPostgresClient } = require('../db/postgres');
const communicationService = require('./communication.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const { releaseCategorySlot } = require('./category-capacity.service');
const { revokeTokensForRegistration } = require('./bib-qr-token.service');
const { revokeTokensForRegistration: revokeGuestRegistrationTokens } = require('./guest-registration-token.service');
const logger = require('../utils/logger');

const CANCELLABLE_STATUSES = ['pending_payment', 'paid', 'confirmed'];

/**
 * Release the onsite artefacts a cancelled registration should no longer hold.
 *
 * Voiding the bib matters because the live-bib index is partial on
 * `assignment_status <> 'voided'` — voiding is what lets the organiser reissue that
 * number to somebody else. Best effort: the cancellation itself is already recorded in
 * Mongo, and failing here must not undo it.
 */
async function releaseOnsiteArtefacts(registrationId) {
  try {
    const sql = getPostgresClient();
    const rows = await sql`
      SELECT id FROM registrations WHERE mongo_registration_id = ${String(registrationId)} LIMIT 1
    `;
    if (rows.length === 0) return { released: false, reason: 'No onsite record for this registration.' };

    const registrationCoreId = rows[0].id;

    await sql`
      UPDATE bib_assignments
      SET assignment_status = 'voided', updated_at = CURRENT_TIMESTAMP
      WHERE registration_id = ${registrationCoreId} AND assignment_status <> 'voided'
    `;
    await sql`
      UPDATE check_ins
      SET check_in_status = 'cancelled', updated_at = CURRENT_TIMESTAMP
      WHERE registration_id = ${registrationCoreId}
    `;

    return { released: true };
  } catch (error) {
    logger.error(`[Cancellation] Could not release onsite artefacts for ${registrationId}: ${error.message}`);
    return { released: false, reason: error.message };
  }
}

/** An unpaid merch order has nothing to go with any more. One with a receipt stays for the owner. */
async function closeUnpaidMerch(registration) {
  try {
    await PackageUpgrade.updateMany(
      { registrationId: registration._id, status: 'confirmed', paymentStatus: 'unpaid' },
      { $set: { status: 'cancelled', cancelledAt: registration.cancelledAt, cancellationReason: 'The registration was cancelled.', paymentDeadlineAt: null } }
    );
  } catch (error) {
    logger.error(`[Cancellation] Could not close unpaid merch for ${registration._id}: ${error.message}`);
  }
}

/**
 * Pass a freed slot to the next person waiting.
 *
 * Required lazily: the waitlist service reaches back into capacity and communication, and
 * a top-level require here would close a cycle through this file.
 */
function offerFreedSlotInBackground(eventId, categoryId) {
  (async () => {
    try {
      const Event = require('../models/Event');
      const event = await Event.findById(eventId).lean();
      if (!event?.waitlistEnabled) return;

      const { offerNextSlotAndNotify } = require('./waitlist.service');
      const result = await offerNextSlotAndNotify({ event, categoryId });
      if (result.offered) {
        logger.info(`[Waitlist] Freed slot offered to ${result.entry._id} for event ${eventId}`);
      }
    } catch (error) {
      logger.error(`[Waitlist] Could not offer freed slot for event ${eventId}: ${error.message}`);
    }
  })();
}

/**
 * Cancel a registration on the organiser's behalf.
 *
 * @param {Object} input
 * @param {string} input.registrationId
 * @param {string} input.eventId - the event the caller is authorised for
 * @param {string} input.actorUserId
 * @param {string} [input.reason]
 * @param {Object} [input.guard] - save only while the stored registration still matches this
 * @param {Object} [input.values] - other fields to save with the cancellation
 * @param {boolean} [input.notifyRunner] - false when the caller sends its own message
 * @returns {Promise<Object>} the cancelled registration plus onsite release outcome
 */
async function cancelRegistration({
  registrationId, eventId, actorUserId, reason = '', guard = null, values = {}, notifyRunner = true
}) {
  if (!mongoose.Types.ObjectId.isValid(String(registrationId || ''))) {
    throw new Error('Invalid registration reference.');
  }

  const registration = await Registration.findById(registrationId);
  if (!registration) {
    throw new Error('Registration not found.');
  }

  // The caller is authorised for one event; never let that authority reach another.
  if (String(registration.eventId) !== String(eventId)) {
    throw new Error('That registration does not belong to this event.');
  }

  if (registration.status === 'cancelled') {
    throw new Error('This registration is already cancelled.');
  }
  if (!CANCELLABLE_STATUSES.includes(registration.status)) {
    throw new Error(`A ${registration.status} registration cannot be cancelled.`);
  }

  const previousStatus = registration.status;
  registration.status = 'cancelled';
  registration.cancelledAt = new Date();
  registration.cancelledBy = actorUserId || null;
  registration.cancellationReason = String(reason || '').trim().slice(0, 500);
  registration.set(values);
  if (guard) registration.$where = guard;

  // save() rather than an atomic update, so the post-save hook syncs the new status to
  // the Postgres shadow. The capacity check counts confirmed registrations, so the slot
  // frees up as a consequence of this write.
  await registration.save();

  await closeUnpaidMerch(registration);
  const onsite = await releaseOnsiteArtefacts(registration._id);
  await revokeTokensForRegistration(registration._id, 'Registration cancelled');
  await revokeGuestRegistrationTokens(registration._id);

  // Put a collected kit back on the books. Nothing physically returns, but this person is
  // no longer a participant, and leaving the count down would have the organiser short a
  // shirt on paper that is still in the box.
  if (registration.kitSizeReleased) {
    try {
      const { returnKitForRegistration } = require('./race-kit-release.service');
      await returnKitForRegistration(registration);
    } catch (error) {
      logger.error(`[Cancellation] Could not return kit size for ${registration._id}: ${error.message}`);
    }
  }

  // Give the category slot back. The old count-based check did this implicitly by no
  // longer counting a cancelled row; with an explicit counter it has to be explicit too.
  const categoryId = registration.pricingSnapshot?.raceCategoryId;
  if (categoryId) {
    await releaseCategorySlot(registration.eventId, categoryId);
    // A freed slot is the whole reason a waitlist exists, so offer it on immediately
    // rather than waiting for an organiser to notice. Backgrounded and never allowed to
    // throw: the cancellation is done and correct, and failing it because the next person
    // could not be emailed would be the wrong trade.
    offerFreedSlotInBackground(registration.eventId, categoryId);
  }

  recordCriticalAuditEventInBackground({
    actorMongoUserId: actorUserId,
    action: 'registration.cancelled',
    targetType: 'registration',
    targetId: String(registration._id),
    statusFrom: previousStatus,
    statusTo: 'cancelled',
    notes: registration.cancellationReason,
    occurredAt: registration.cancelledAt
  });

  if (notifyRunner) notifyRunnerInBackground(registration);

  return { registration, onsite };
}

/**
 * A runner asks to be cancelled.
 *
 * This records the ask and tells the organiser; it does not cancel. Cancelling a paid
 * registration decides what happens to the money, and that is the organiser's call, not
 * something to infer from a runner tapping a button.
 *
 * @param {Object} input
 * @param {string} input.registrationId
 * @param {string} input.userId - the signed-in runner; scopes the lookup to their own row
 * @param {string} [input.reason]
 */
async function requestCancellation({ registrationId, userId, reason = '' }) {
  if (!mongoose.Types.ObjectId.isValid(String(registrationId || ''))) {
    throw new Error('Invalid registration reference.');
  }

  const registration = await Registration.findOne({ _id: registrationId, userId });
  if (!registration) {
    throw new Error('Registration not found.');
  }

  if (registration.status === 'cancelled') {
    throw new Error('This registration is already cancelled.');
  }
  if (!CANCELLABLE_STATUSES.includes(registration.status)) {
    throw new Error(`A ${registration.status} registration cannot be cancelled.`);
  }
  if (registration.cancellationRequestedAt) {
    throw new Error('You have already asked to cancel this registration.');
  }

  registration.cancellationRequestedAt = new Date();
  registration.cancellationRequestReason = String(reason || '').trim().slice(0, 500);
  await registration.save();

  recordCriticalAuditEventInBackground({
    actorMongoUserId: userId,
    action: 'registration.cancellation_requested',
    targetType: 'registration',
    targetId: String(registration._id),
    statusFrom: registration.status,
    statusTo: registration.status,
    notes: registration.cancellationRequestReason,
    occurredAt: registration.cancellationRequestedAt
  });

  notifyOrganiserInBackground(registration);

  return registration;
}

function notifyOrganiserInBackground(registration) {
  (async () => {
    try {
      const event = await Event.findById(registration.eventId)
        .select('title organizerId')
        .lean();
      if (!event?.organizerId) return;

      const organiser = await User.findById(event.organizerId).select('email firstName').lean();
      if (!organiser?.email) return;

      const runnerName =
        [registration.participant?.firstName, registration.participant?.lastName]
          .filter(Boolean)
          .join(' ') || 'A runner';

      await communicationService.notify('registration.cancellation_requested', {
        notification: {
          userId: event.organizerId,
          type: 'registration_cancellation_requested',
          title: 'Cancellation requested',
          message: `${runnerName} asked to cancel their registration for ${event.title || 'your event'}.`,
          href: `/organizer/events/${registration.eventId}/registrants`,
          metadata: {
            registrationId: String(registration._id),
            eventId: String(registration.eventId)
          }
        },
        email: {
          to: organiser.email,
          firstName: organiser.firstName || '',
          eventTitle: event.title || 'your event',
          runnerName,
          confirmationCode: registration.confirmationCode || '',
          cancellationReason: registration.cancellationRequestReason || '',
          recipientUserId: event.organizerId,
          metadata: {
            registrationId: String(registration._id),
            eventId: String(registration.eventId)
          }
        }
      });
    } catch (error) {
      // A failed notification must not undo a recorded request.
      logger.error(`[Cancellation] Organiser notification failed: ${error.message}`);
    }
  })();
}

function notifyRunnerInBackground(registration) {
  (async () => {
    try {
      const event = await Event.findById(registration.eventId).select('title').lean();
      const eventTitle = event?.title || 'the event';
      const reasonSuffix = registration.cancellationReason
        ? ` Reason: ${registration.cancellationReason}`
        : '';

      await communicationService.notify('registration.cancelled', {
        // Only when there is an account to notify. A guest is reached by email alone,
        // the same way the guest confirmation is sent.
        notification: registration.userId ? {
          userId: registration.userId,
          type: 'registration_cancelled',
          title: 'Registration cancelled',
          message: `Your registration for ${eventTitle} was cancelled.${reasonSuffix}`,
          href: '/my-registrations',
          metadata: {
            registrationId: String(registration._id),
            eventId: String(registration.eventId),
            eventTitle
          }
        } : null,
        email: {
          to: registration.participant?.email || '',
          firstName: registration.participant?.firstName || '',
          eventTitle,
          confirmationCode: registration.confirmationCode || '',
          cancellationReason: registration.cancellationReason || '',
          recipientUserId: registration.userId,
          metadata: {
            registrationId: String(registration._id),
            eventId: String(registration.eventId)
          }
        }
      });
    } catch (error) {
      // A failed notification must not undo a recorded cancellation.
      logger.error(`[Cancellation] Runner notification failed: ${error.message}`);
    }
  })();
}

module.exports = {
  cancelRegistration,
  requestCancellation,
  releaseOnsiteArtefacts,
  CANCELLABLE_STATUSES
};
