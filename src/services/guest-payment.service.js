'use strict';

/*
 * Paying for a guest registration from its private link. The caller has already resolved the
 * link, so the registration id it passes is the proof of access here. The queries still
 * require a guest record: a claimed registration belongs to its account and is paid there.
 */

const crypto = require('crypto');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const User = require('../models/User');
const logger = require('../utils/logger');
const uploadService = require('./upload.service');
const { getPaymentQrKey, getRegistrationPaymentPage } = require('./registration-payment.service');
const { recordReceipt } = require('./payment-decision.service');
const { isProofReferencedByReviewDecision } = require('./review-decision.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const { notifyWithRetryInBackground } = require('./reliable-communication.service');
const { syncRegistrationPaymentShadow } = require('./registration-payment-shadow.service');
const { recordSyncFailureInBackground } = require('./sync-failure.service');
const { parseStatedPayment } = require('../utils/payment-record');
const { canRunnerSubmitPaymentProof } = require('../utils/payment-workflow');

const guestFilter = (id) => ({ _id: id, participantType: 'guest', userId: null });

const defaults = {
  findRegistration: (id) => Registration.findOne(guestFilter(id)).lean(),
  // Applies only while the payment is unchanged, so a second submit cannot replace a receipt
  // that is already being checked.
  saveReceipt: (registration, paymentProof) => Registration.findOneAndUpdate(
    { ...guestFilter(registration._id), status: registration.status, paymentStatus: registration.paymentStatus },
    {
      $set: {
        paymentProof,
        paymentStatus: 'proof_submitted',
        paymentReviewedAt: null,
        paymentReviewedBy: null,
        paymentReviewNotes: '',
        paymentRejectionReason: '',
        paymentRejectionCode: ''
      },
      $inc: { paymentSubmissionCount: 1 }
    },
    { new: true }
  ),
  findEvent: (id) => Event.findById(id).lean(),
  findOrganizer: (id) => User.findById(id).select('firstName email').lean(),
  upload: (input) => uploadService.uploadPaymentProofToR2(input),
  deleteFile: (key) => uploadService.deleteObjects([key]),
  isKeptByDecision: isProofReferencedByReviewDecision,
  recordReceipt,
  audit: recordCriticalAuditEventInBackground,
  notify: notifyWithRetryInBackground,
  syncShadow(registration) {
    if (!process.env.DATABASE_URL) return;
    syncRegistrationPaymentShadow(registration, { operation: 'live_sync' }).catch((error) => {
      logger.error('Guest receipt shadow sync failed:', { registrationId: String(registration._id), error: error.message });
      recordSyncFailureInBackground('registration', String(registration._id), error, { operation: 'live_sync' });
    });
  }
};

// The shared payment page asks for an owner. A guest has none; the filter above replaces it.
const pageInput = (registrationId) => ({ registrationId, userId: 'guest' });

async function getGuestPaymentPage({ registrationId, token }) {
  const page = await getRegistrationPaymentPage(pageInput(registrationId), {
    findRegistration: defaults.findRegistration,
    getBasePath: () => `/guest/registrations/${token}`
  });
  return page && { ...page, isGuest: true };
}

function getGuestPaymentQrKey({ registrationId, code }) {
  return getPaymentQrKey({ ...pageInput(registrationId), code }, { findRegistration: defaults.findRegistration });
}

/** @returns {Promise<{ok: boolean, error?: string}>} */
async function submitGuestReceipt({ registrationId, file, uploadError = '', body = {}, context = {} }, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  const registration = await deps.findRegistration(registrationId);
  if (!registration || !canRunnerSubmitPaymentProof(registration)) {
    return { ok: false, error: 'This registration is not waiting for a receipt.' };
  }
  if (uploadError || !file) return { ok: false, error: uploadError || 'Select a payment receipt file before submitting.' };
  const { stated, error: detailsError } = parseStatedPayment(body);
  if (detailsError) return { ok: false, error: detailsError };

  const id = String(registration._id);
  const deleteFile = (key) => Promise.resolve(deps.deleteFile(key)).catch((error) => {
    logger.error('Guest receipt cleanup failed:', { registrationId: id, error: error.message });
  });
  // There is no account to file it under, so the registration owns the stored receipt.
  const uploaded = await deps.upload({ userId: id, paymentProofFile: file });
  let updated;
  try {
    updated = await deps.saveReceipt(registration, {
      url: uploaded.url,
      key: uploaded.key,
      mimeType: file.mimetype || '',
      size: Number(file.size || 0),
      uploadedAt: new Date(),
      submittedBy: null
    });
  } catch (error) {
    await deleteFile(uploaded.key);
    throw error;
  }
  if (!updated) {
    await deleteFile(uploaded.key);
    return { ok: false, error: 'A receipt for this registration was already submitted.' };
  }

  deps.syncShadow(updated);
  const event = await deps.findEvent(updated.eventId);
  // The receipt is saved. A review creates the record if this write fails.
  await deps.recordReceipt({
    registration: updated, event, stated, receiptHash: crypto.createHash('sha256').update(file.buffer).digest('hex')
  }).catch((error) => logger.error('Guest payment record failed:', { registrationId: id, error: error.message }));
  const oldKey = registration.paymentProof?.key;
  if (oldKey && !await deps.isKeptByDecision(oldKey)) await deleteFile(oldKey);

  deps.audit({
    actorMongoUserId: null,
    action: 'payment.receipt_submitted',
    targetType: 'registration',
    targetId: id,
    statusFrom: registration.paymentStatus,
    statusTo: 'proof_submitted',
    notes: `Guest payment receipt submitted for ${updated.confirmationCode}.`,
    ipAddress: context.ipAddress || '',
    userAgent: context.userAgent || '',
    occurredAt: new Date()
  });
  const organizer = await deps.findOrganizer(event?.organizerId);
  if (organizer?.email) {
    deps.notify('payment.receipt_submitted', {
      email: {
        to: organizer.email,
        organizerFirstName: organizer.firstName || 'Organizer',
        runnerName: [updated.participant?.firstName, updated.participant?.lastName].filter(Boolean).join(' '),
        eventTitle: event.title,
        confirmationCode: updated.confirmationCode,
        recipientUserId: organizer._id,
        metadata: { registrationId: id, eventId: String(event._id) }
      }
    }, { source: 'guest.payment_receipt' });
  }
  return { ok: true };
}

module.exports = { getGuestPaymentPage, getGuestPaymentQrKey, submitGuestReceipt };
