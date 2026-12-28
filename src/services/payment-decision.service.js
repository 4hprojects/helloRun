'use strict';

/*
 * Every decision on a registration payment: prepare, approve, reject, and reverse. The
 * payment review screen and the shop review both call this, so the self-approval block,
 * history, audit, bib, badge, email, and linked order steps cannot differ between them.
 *
 * The payment record is claimed before the registration changes. Its unique key is what
 * stops one transfer from confirming two registrations, even at the same moment.
 */

const Registration = require('../models/Registration');
const PaymentRecord = require('../models/PaymentRecord');
const User = require('../models/User');
const logger = require('../utils/logger');
const { formatRejectionAuditNote } = require('../utils/rejection-reasons');
const {
  toCentavos,
  getPaymentMethodLabel,
  parseConfirmation,
  resolvePaymentReversalReason,
  getExpectedAmount
} = require('../utils/payment-record');
const { describeOrder, getPaymentDeadline } = require('../utils/registration-order');
const { canOrganizerReviewPaymentProof } = require('../utils/payment-workflow');
const { recordReviewDecisionInBackground } = require('./review-decision.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const { evaluateRegistrationAchievementsInBackground } = require('./achievement.service');
const { reserveCategorySlot, releaseCategorySlot } = require('./category-capacity.service');
const { releaseHeldActivitiesInBackground } = require('./payment-hold.service');
const { issueVirtualBib } = require('./race-bib-assignment.service');
const { notifyWithRetry } = require('./reliable-communication.service');
const communicationService = require('./communication.service');
const { issueToken } = require('./guest-registration-token.service');
const { syncRegistrationPaymentShadow } = require('./registration-payment-shadow.service');
const { recordSyncFailureInBackground } = require('./sync-failure.service');
const { updateRegistrationOrderPayment } = require('./shop/payment-review.service');

class PaymentDecisionError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'PaymentDecisionError';
    this.code = code;
    this.status = status;
  }
}

const defaults = {
  // Merch orders pass their own model here. Its payment fields have the same names.
  Registration,
  RegistrationLookup: Registration,
  PaymentRecord,
  // Which payment records belong to an order, and what a new record is linked to.
  recordFilter: (orderId) => ({ registrationId: orderId, upgradeId: null }),
  recordLinks: () => ({ purpose: 'registration' }),
  registrationIdOf: (order) => order._id,
  auditLabel: '',
  emailDetails: {},
  findRunner: (id) => User.findById(id).select('email firstName').lean(),
  audit: recordCriticalAuditEventInBackground,
  recordDecision: recordReviewDecisionInBackground,
  evaluateAchievements: evaluateRegistrationAchievementsInBackground,
  releaseActivities: releaseHeldActivitiesInBackground,
  issueBib: issueVirtualBib,
  reserveSlot: reserveCategorySlot,
  releaseSlot: releaseCategorySlot,
  /**
   * Runs after the money is claimed and before the order becomes paid.
   * @returns {Promise<{values: Object, undo: Function}>} fields to save with the approval
   */
  async settle(registration, event, deps) {
    if (!isClosedOrder(registration)) return { values: {}, undo: async () => {} };
    const reservedCategoryId = await reserveSlotAgain(registration, event, deps);
    return {
      values: REOPENED_ORDER,
      undo: async () => { if (reservedCategoryId) await deps.releaseSlot(event._id, reservedCategoryId); }
    };
  },
  /** Runs before an approval is reversed. Returns a function that puts everything back. */
  async unsettle(registration) {
    if (registration.packageUpgradeId) {
      throw new PaymentDecisionError('has_merch', 'This runner also paid for merch. Reverse the merch order first.', 409);
    }
    return async () => {};
  },
  notify: notifyWithRetry,
  // For a message that carries a private link: a retry job would store the link in the open.
  notifyOnce: (eventKey, payload) => communicationService.notify(eventKey, { ...payload, throwOnEmailFailure: true }),
  async createGuestPaymentUrl(registration) {
    const { token } = await issueToken(registration._id, registration.eventId, 'manage');
    return `${String(process.env.APP_URL || '').replace(/\/$/, '')}/guest/registrations/${token}/payment`;
  },
  updateOrder: updateRegistrationOrderPayment,
  syncShadow(registration) {
    if (!process.env.DATABASE_URL) return;
    syncRegistrationPaymentShadow(registration, { operation: 'live_sync' }).catch((error) => {
      logger.error('Payment decision shadow sync failed:', { registrationId: String(registration._id), error: error.message });
      recordSyncFailureInBackground('registration', String(registration._id), error, { operation: 'live_sync' });
    });
  }
};

// A decision takes seconds. A claim older than this was left by a crash and is released.
const STALE_CLAIM_MS = 2 * 60 * 1000;

const CLOSED_ORDER_NOTE = 'This order was closed as unpaid before the receipt arrived. Approving it reopens the registration.';
const isClosedOrder = (registration) => registration.status === 'cancelled' && Boolean(registration.unpaidClosedAt);

const REOPENED_ORDER = Object.freeze({
  status: 'confirmed', unpaidClosedAt: null, cancelledAt: null, cancelledBy: null, cancellationReason: ''
});

/** A closed order gave its place away. Returns the category id when a place was taken again. */
async function reserveSlotAgain(registration, event, deps) {
  const categoryId = registration.pricingSnapshot?.raceCategoryId;
  if (!categoryId) return '';
  const slot = await deps.reserveSlot(event._id, categoryId);
  if (slot.reserved) return categoryId;
  if (!slot.limited) return '';
  throw new PaymentDecisionError('category_full', 'This order was closed and its category is now full. Add a slot first, or return the money.', 409);
}

/** With two-step approval on, a co-organizer checks receipts but never confirms money. */
function canConfirmPayments(event, accessLevel) {
  if (accessLevel === 'owner' || accessLevel === 'admin') return true;
  return accessLevel === 'co_organizer' && event?.paymentApprovalMode !== 'two_step';
}

function createPaymentDecisionService(overrides = {}) {
  const deps = { ...defaults, ...overrides };
  if (overrides.Registration && !overrides.RegistrationLookup) deps.RegistrationLookup = overrides.Registration;
  const activeReceipt = (registration) => ({
    _id: registration._id,
    paymentStatus: 'proof_submitted',
    'paymentProof.url': registration.paymentProof.url
  });

  async function getReceivedTotal(orderId, exceptRecordId = null) {
    const records = await deps.PaymentRecord
      .find({ ...deps.recordFilter(orderId), state: 'confirmed', _id: { $ne: exceptRecordId } })
      .select('confirmed.amount')
      .lean();
    return records.reduce((total, record) => total + toCentavos(record.confirmed?.amount), 0) / 100;
  }

  /** The record of the receipt now on the registration, created if the receipt predates records. */
  async function ensureRecord(registration, event, details = {}) {
    const proof = registration.paymentProof || {};
    const key = { ...deps.recordFilter(registration._id), receiptUrl: proof.url };
    const existing = await deps.PaymentRecord.findOne(key);
    if (existing) return existing;
    const received = await getReceivedTotal(registration._id);
    try {
      return await deps.PaymentRecord.create({
        ...key,
        ...deps.recordLinks(registration),
        eventId: event._id,
        runnerId: registration.userId,
        amountDue: Math.max(0, toCentavos(getExpectedAmount(registration, event)) - toCentavos(received)) / 100,
        currency: registration.paymentCurrency || event.feeCurrency || 'PHP',
        receiptKey: proof.key || '',
        receiptHash: details.receiptHash || '',
        submittedAt: proof.uploadedAt || new Date(),
        stated: details.stated || {}
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      return deps.PaymentRecord.findOne(key);
    }
  }

  /** The record of a receipt that is still waiting for a decision. */
  async function loadOpenRecord(registration, event) {
    const record = await ensureRecord(registration, event);
    if (record.state !== 'confirmed') return record;
    const isStale = Date.now() - new Date(record.confirmed?.at || 0).getTime() > STALE_CLAIM_MS;
    const released = isStale && await deps.PaymentRecord.findOneAndUpdate(
      { _id: record._id, state: 'confirmed', 'confirmed.at': record.confirmed.at },
      { $set: { state: 'submitted', confirmed: null } },
      { new: true }
    );
    if (released) return released;
    throw new PaymentDecisionError('not_reviewable', 'This payment is already being confirmed. Refresh the page in a few minutes.', 409);
  }

  /** Called after a runner's receipt is saved. */
  async function recordReceipt({ registration, event, receiptHash, stated }) {
    const record = await ensureRecord(registration, event, { receiptHash, stated });
    await deps.PaymentRecord.updateMany(
      { ...deps.recordFilter(registration._id), state: 'submitted', _id: { $ne: record._id } },
      { $set: { state: 'superseded' } }
    );
    if (isClosedOrder(registration)) {
      await deps.PaymentRecord.updateOne(
        { _id: record._id, state: 'submitted' },
        { $set: { prepared: { result: 'problem', note: CLOSED_ORDER_NOTE, by: null, at: new Date() } } }
      );
    }
    return record;
  }

  function writeAudit({ actor, context, registration, action, statusFrom = '', statusTo = '', notes }) {
    deps.audit({
      actorMongoUserId: actor._id,
      action,
      targetType: 'registration',
      targetId: String(deps.registrationIdOf(registration)),
      statusFrom,
      statusTo,
      notes: `${deps.auditLabel}${notes}`,
      ipAddress: context.ipAddress || '',
      userAgent: context.userAgent || '',
      occurredAt: new Date()
    });
  }

  async function updateLinkedOrder(registration, paymentStatus, values = {}) {
    try {
      await deps.updateOrder({ registrationId: registration._id, paymentStatus, ...values });
    } catch (error) {
      logger.error('Linked registration order was not updated:', {
        registrationId: String(registration._id), paymentStatus, error: error.message
      });
    }
  }

  async function notifyRunner(eventKey, { registration, event, type, title, message, email, source }) {
    try {
      const isGuest = !registration.userId;
      let runner = null;
      if (email) runner = isGuest ? registration.participant : await deps.findRunner(registration.userId);
      const registrationId = String(deps.registrationIdOf(registration));
      const metadata = { registrationId, eventId: String(event._id) };
      const payload = {
        notification: {
          userId: registration.userId,
          type,
          title,
          message,
          href: `/my-registrations#registration-${registrationId}`,
          metadata: { ...metadata, eventTitle: event.title || '' }
        },
        email: runner?.email ? {
          to: runner.email,
          firstName: runner.firstName || 'Runner',
          eventTitle: event.title || 'Event',
          confirmationCode: registration.confirmationCode || '',
          recipientUserId: registration.userId,
          isGuest,
          metadata,
          ...deps.emailDetails,
          ...email
        } : null
      };
      if (isGuest && payload.email && eventKey === 'payment.rejected') {
        try {
          // The first link cannot be shown again, so a guest who lost it needs a new one here.
          const paymentUrl = await deps.createGuestPaymentUrl(registration);
          await deps.notifyOnce(eventKey, { ...payload, email: { ...payload.email, paymentUrl } });
          return;
        } catch (error) {
          logger.error('Guest rejection email will be sent without a link:', { registrationId, error: error.message });
        }
      }
      await deps.notify(eventKey, payload, { source });
    } catch (error) {
      logger.error('Payment decision communication failed:', { registrationId: String(registration._id), error: error.message });
    }
  }

  async function loadReviewable(registrationId, event, verb) {
    const registration = await deps.Registration.findOne({ _id: registrationId, eventId: event._id });
    if (!registration) throw new PaymentDecisionError('not_found', 'Registration record not found.', 404);
    if (!canOrganizerReviewPaymentProof(registration)) {
      throw new PaymentDecisionError('not_reviewable', `Only registrations with submitted payment receipts can be ${verb}.`, 409);
    }
    return registration;
  }

  function blockOwnPayment({ registration, actor, context }) {
    if (String(registration.userId) !== String(actor._id)) return;
    writeAudit({
      actor, context, registration,
      action: 'payment.self_approval_blocked',
      notes: '[SELF-APPROVAL BLOCKED] Reviewer attempted to approve their own payment proof.'
    });
    throw new PaymentDecisionError('own_payment', 'You cannot approve your own payment proof.', 403);
  }

  function requireConfirmAccess(event, accessLevel) {
    if (canConfirmPayments(event, accessLevel)) return;
    throw new PaymentDecisionError('owner_only', 'Only the event owner can confirm payments for this event. Mark the receipt as ready instead.', 403);
  }

  async function prepare({ registrationId, event, actor, result, note = '', context = {} }) {
    const safeNote = String(note || '').trim().slice(0, 500);
    if (!['ready', 'problem'].includes(result)) throw new PaymentDecisionError('invalid', 'Choose a check result.');
    if (result === 'problem' && safeNote.length < 5) {
      throw new PaymentDecisionError('invalid', 'Describe the problem in at least 5 characters.');
    }
    const registration = await loadReviewable(registrationId, event, 'checked');
    blockOwnPayment({ registration, actor, context });
    const record = await ensureRecord(registration, event);
    const updated = await deps.PaymentRecord.findOneAndUpdate(
      { _id: record._id, state: 'submitted' },
      { $set: { prepared: { result, note: safeNote, by: actor._id, at: new Date() } } },
      { new: true }
    );
    if (!updated) throw new PaymentDecisionError('not_reviewable', 'This receipt was already decided.', 409);
    writeAudit({
      actor, context, registration,
      action: 'payment.prepared',
      notes: result === 'ready' ? `Ready for approval. ${safeNote}`.trim() : `Problem: ${safeNote}`
    });
    return updated;
  }

  /** Shared by a rejection and a short payment: the runner has to send another receipt. */
  async function askForChanges({ registration, event, actor, code, reason, reviewNotes, context, source, message, isPartial = false }) {
    const decidedAt = new Date();
    const updated = await deps.Registration.findOneAndUpdate(
      activeReceipt(registration),
      {
        $set: {
          paymentStatus: 'proof_rejected',
          paymentReviewedAt: decidedAt,
          paymentReviewedBy: actor._id,
          paymentReviewNotes: reviewNotes,
          paymentRejectionReason: reason,
          paymentRejectionCode: code,
          // A runner who already sent some money is never closed automatically.
          paymentDeadlineAt: isPartial || isClosedOrder(registration) ? null : getPaymentDeadline(event, decidedAt),
          paymentReminderAt: null
        }
      },
      { new: true, runValidators: true }
    );
    if (!updated) return null;

    deps.syncShadow(updated);
    await updateLinkedOrder(updated, 'proof_rejected', { reviewerId: actor._id, reviewNote: reviewNotes, rejectionReason: reason });
    writeAudit({
      actor, context, registration: updated,
      action: 'payment.rejected',
      statusFrom: 'proof_submitted',
      statusTo: 'proof_rejected',
      notes: formatRejectionAuditNote({ rejectionCode: code, rejectionReason: reason })
    });
    deps.recordDecision({
      kind: 'payment_proof', entry: updated, event,
      decision: 'rejected', statusFrom: 'proof_submitted', statusTo: 'proof_rejected',
      decidedBy: actor._id, reviewerRole: actor.role,
      isSelfReview: String(updated.userId || '') === String(actor._id),
      decidedAt, rejectionCode: code, rejectionReason: reason, reviewNotes
    });
    await notifyRunner('payment.rejected', {
      registration: updated, event, source,
      type: 'payment_rejected',
      title: 'Payment Needs Update',
      message: message || `Your payment receipt for ${event.title || 'the event'} was rejected. Please review and resubmit.`,
      email: { rejectionReason: reason, reviewNotes }
    });
    return updated;
  }

  async function reject({ registrationId, event, actor, rejection, reviewNotes = '', context = {}, source = 'organizer.payment_reject' }) {
    const registration = await loadReviewable(registrationId, event, 'rejected');
    const record = await loadOpenRecord(registration, event);
    const updated = await askForChanges({
      registration, event, actor, context, source,
      code: rejection.code,
      reason: rejection.runnerMessage,
      reviewNotes: String(reviewNotes || '').trim().slice(0, 1000)
    });
    if (!updated) {
      throw new PaymentDecisionError('not_reviewable', 'Only registrations with submitted payment receipts can be rejected.', 409);
    }
    await deps.PaymentRecord.updateOne({ _id: record._id, state: 'submitted' }, { $set: { state: 'rejected' } });
    return { outcome: 'rejected', registration: updated };
  }

  async function claimRecord(record, confirmed) {
    try {
      return await deps.PaymentRecord.findOneAndUpdate(
        { _id: record._id, state: { $ne: 'confirmed' } },
        { $set: { state: 'confirmed', confirmed } },
        { new: true, runValidators: true }
      );
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const used = await deps.PaymentRecord.findOne({ 'confirmed.uniqueKey': confirmed.uniqueKey }).select('registrationId').lean();
      const other = used ? await deps.RegistrationLookup.findById(used.registrationId).select('confirmationCode').lean() : null;
      throw new PaymentDecisionError(
        'duplicate_reference',
        `This reference number already confirmed another payment${other?.confirmationCode ? ` (${other.confirmationCode})` : ''}. Each transfer can be used once.`,
        409
      );
    }
  }

  async function approve({ registrationId, event, actor, accessLevel, input, reviewNotes = '', context = {}, source = 'organizer.payment_approve' }) {
    requireConfirmAccess(event, accessLevel);
    const registration = await loadReviewable(registrationId, event, 'approved');
    blockOwnPayment({ registration, actor, context });

    const { confirmation, error } = parseConfirmation(input);
    if (error) throw new PaymentDecisionError('invalid', error);

    const record = await loadOpenRecord(registration, event);
    const receivedBefore = await getReceivedTotal(registration._id, record._id);
    const due = Math.max(0, toCentavos(getExpectedAmount(registration, event)) - toCentavos(receivedBefore));
    const difference = toCentavos(confirmation.amount) - due;
    const currency = registration.paymentCurrency || event.feeCurrency || 'PHP';
    const money = (centavos) => `${currency} ${(centavos / 100).toFixed(2)}`;
    if (due > 0 && difference !== 0 && !confirmation.amountDiffers) {
      throw new PaymentDecisionError(
        'amount_differs',
        `${money(due)} is due, but you entered ${money(due + difference)}. Correct it, or tick "The amount is different" to continue.`
      );
    }

    const decidedAt = new Date();
    const safeNotes = String(reviewNotes || '').trim().slice(0, 1000);
    const claimed = await claimRecord(record, {
      method: confirmation.method,
      amount: confirmation.amount,
      reference: confirmation.reference,
      referenceKey: confirmation.referenceKey,
      ...(confirmation.referenceKey
        ? { uniqueKey: `${event.organizerId}:${confirmation.method}:${confirmation.referenceKey}` }
        : {}),
      noReferenceReason: confirmation.noReferenceReason,
      overpaidAmount: due > 0 ? Math.max(0, difference) / 100 : 0,
      by: actor._id,
      at: decidedAt
    });
    if (!claimed) throw new PaymentDecisionError('not_reviewable', 'This payment was already decided. Refresh the page.', 409);

    let updated = null;
    let settled = null;
    try {
      if (due > 0 && difference < 0) {
        updated = await askForChanges({
          registration, event, actor, context, source,
          code: 'wrong_amount',
          isPartial: true,
          reason: `We received ${money(due + difference)}. Please pay the remaining ${money(-difference)}, then upload that receipt.`,
          reviewNotes: safeNotes,
          message: `We received ${money(due + difference)} for ${event.title || 'the event'}. Please pay the remaining ${money(-difference)}.`
        });
        if (updated) return { outcome: 'partial', registration: updated, record: claimed };
      } else {
        settled = await deps.settle(registration, event, deps);
        updated = await deps.Registration.findOneAndUpdate(
          { ...activeReceipt(registration), status: registration.status },
          {
            $set: {
              ...settled.values,
              paymentDeadlineAt: null,
              paymentStatus: 'paid',
              paymentReviewedAt: decidedAt,
              paymentReviewedBy: actor._id,
              paymentReviewNotes: safeNotes,
              paymentRejectionReason: '',
              paymentRejectionCode: ''
            }
          },
          { new: true, runValidators: true }
        );
      }
    } finally {
      // The registration did not change, so the transfer must stay free to confirm it later.
      if (!updated) {
        if (settled) await settled.undo();
        await deps.PaymentRecord.updateOne({ _id: record._id, state: 'confirmed' }, { $set: { state: 'submitted', confirmed: null } });
      }
    }
    if (!updated) {
      throw new PaymentDecisionError('not_reviewable', 'Only registrations with submitted payment receipts can be approved.', 409);
    }

    deps.syncShadow(updated);
    await updateLinkedOrder(updated, 'paid', { reviewerId: actor._id, reviewNote: safeNotes });
    if (event.bibSettings?.releaseStatus === 'released' && updated.participationMode === 'virtual') {
      deps.issueBib(updated._id).catch((bibError) => {
        logger.error(`Race bib issuance will retry on runner view: ${bibError.message}`);
      });
    }
    deps.evaluateAchievements(updated, { performedBy: actor._id });
    deps.releaseActivities(updated._id);
    const summary = `${money(toCentavos(confirmation.amount))} by ${getPaymentMethodLabel(confirmation.method)}`
      + `, ${confirmation.reference ? `reference ${confirmation.reference}` : `no reference: ${confirmation.noReferenceReason}`}`;
    writeAudit({
      actor, context, registration: updated,
      action: 'payment.approved',
      statusFrom: 'proof_submitted',
      statusTo: 'paid',
      notes: `Received ${summary}.${safeNotes ? ` ${safeNotes}` : ''}`
    });
    deps.recordDecision({
      kind: 'payment_proof', entry: updated, event,
      decision: 'approved', statusFrom: 'proof_submitted', statusTo: 'paid',
      decidedBy: actor._id, reviewerRole: actor.role, decidedAt, reviewNotes: safeNotes
    });
    await notifyRunner('payment.approved', {
      registration: updated, event, source,
      type: 'payment_approved',
      title: 'Payment Approved',
      message: `Your payment for ${event.title || 'the event'} has been approved.`,
      email: describeOrder(updated)
    });
    return { outcome: 'approved', registration: updated, record: claimed };
  }

  /** Puts a wrong approval back in the queue. The runner keeps the same receipt. */
  async function reverse({ registrationId, event, actor, accessLevel, reasonCode, note = '', context = {} }) {
    requireConfirmAccess(event, accessLevel);
    let reason;
    try {
      reason = resolvePaymentReversalReason(reasonCode, note);
    } catch (error) {
      throw new PaymentDecisionError('invalid', error.message);
    }
    const registration = await deps.Registration.findOne({ _id: registrationId, eventId: event._id });
    if (!registration) throw new PaymentDecisionError('not_found', 'Registration record not found.', 404);
    if (registration.paymentStatus !== 'paid' || !String(registration.paymentProof?.url || '').trim()) {
      throw new PaymentDecisionError('not_reversible', 'Only an approved receipt can be reversed.', 409);
    }
    const shipped = 'The package has shipped, so this approval can no longer be reversed.';
    if (registration.packageShipping?.shippedAt) throw new PaymentDecisionError('shipped', shipped, 409);

    const settleAgain = await deps.unsettle(registration, event);
    const decidedAt = new Date();
    const updated = await deps.Registration.findOneAndUpdate(
      {
        _id: registration._id,
        paymentStatus: 'paid',
        'paymentProof.url': registration.paymentProof.url,
        'packageShipping.shippedAt': null
      },
      {
        $set: {
          paymentStatus: 'proof_submitted',
          paymentReviewedAt: null,
          paymentReviewedBy: null,
          paymentReviewNotes: '',
          paymentRejectionReason: '',
          paymentRejectionCode: ''
        }
      },
      { new: true, runValidators: true }
    );
    if (!updated) {
      await settleAgain();
      throw new PaymentDecisionError('not_reversible', 'This registration just changed. Refresh the page.', 409);
    }
    await deps.PaymentRecord.updateOne(
      { ...deps.recordFilter(registration._id), receiptUrl: registration.paymentProof.url },
      { $set: { state: 'submitted', confirmed: null, prepared: null } }
    );

    deps.syncShadow(updated);
    await updateLinkedOrder(updated, 'proof_submitted');
    writeAudit({
      actor, context, registration: updated,
      action: 'payment.approval_reversed',
      statusFrom: 'paid',
      statusTo: 'proof_submitted',
      notes: `[${reason.code}] ${reason.message}`
    });
    deps.recordDecision({
      kind: 'payment_proof', entry: updated, event,
      decision: 'approval_reversed', statusFrom: 'paid', statusTo: 'proof_submitted',
      decidedBy: actor._id, reviewerRole: actor.role, decidedAt,
      rejectionCode: reason.code, rejectionReason: reason.message
    });
    await notifyRunner('payment.rejected', {
      registration: updated, event, source: 'organizer.payment_reverse',
      type: 'payment_rejected',
      title: 'Payment Being Checked Again',
      message: `The organizer is checking your payment for ${event.title || 'the event'} again. You do not need to pay or upload anything now.`,
      email: null
    });
    return { outcome: 'reversed', registration: updated };
  }

  return { recordReceipt, getReceivedTotal, prepare, approve, reject, reverse };
}

module.exports = {
  ...createPaymentDecisionService(),
  createPaymentDecisionService,
  syncRegistrationShadow: defaults.syncShadow,
  REOPENED_ORDER,
  canConfirmPayments,
  PaymentDecisionError
};
