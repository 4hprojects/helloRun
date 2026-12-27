'use strict';

const crypto = require('crypto');
const express = require('express');
const { requireAuth, requireRunnerWorkspace } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const Event = require('../models/Event');
const PackageUpgrade = require('../models/PackageUpgrade');
const User = require('../models/User');
const uploadService = require('../services/upload.service');
const merchService = require('../services/package-upgrade.service');
const { sendPaymentMessage } = require('../services/registration-email.service');
const { notifyWithRetryInBackground } = require('../services/reliable-communication.service');
const { recordCriticalAuditEventInBackground } = require('../services/critical-audit.service');
const { isProofReferencedByReviewDecision } = require('../services/review-decision.service');
const { parseStatedPayment } = require('../utils/payment-record');
const { canRunnerSubmitPaymentProof } = require('../utils/payment-workflow');
const { getShirtSizeChart, readShippingForm } = require('../utils/package-shipping');
const logger = require('../utils/logger');
const { createPaymentHandlers } = require('./registration-payment.routes');

const router = express.Router();
const runnerOnly = [requireAuth, requireRunnerWorkspace];
const orderLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000, maxRequests: 20, message: 'Too many attempts. Please wait a few minutes and try again.'
});
const receiptLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000, maxRequests: 8, message: 'Too many payment receipt submissions. Please wait a few minutes and try again.'
});

const listWith = (res, type, msg) => res.redirect(`/my-registrations?${new URLSearchParams({ type, msg })}`);
const paymentPath = (upgrade) => `/my-registrations/${upgrade.registrationId}/merch/${upgrade._id}/payment`;
const run = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function renderChoices(res, page, { status = 200, errors = {}, form = {}, selectedId = '' } = {}) {
  return res.status(status).render('pages/registration-merch', {
    title: `Add merch - ${page.event.title}`,
    event: page.event,
    registration: page.registration,
    options: page.options,
    shirtSizeChart: getShirtSizeChart(page.event, page.options),
    errors,
    formData: { registrationPackageId: selectedId || (page.options.length === 1 ? page.options[0].id : ''), packageShippingForm: form }
  });
}

async function loadPage(req, res) {
  res.set('Cache-Control', 'private, no-store');
  const page = await merchService.loadMerchPage({ registrationId: req.params.registrationId, userId: req.session.userId });
  if (!page) {
    res.status(404).render('error', { title: 'Merch Not Found', status: 404, message: 'This page was not found.' });
    return null;
  }
  if (page.status.state === 'available') return page;
  if (page.status.state === 'open' && page.status.href) res.redirect(page.status.href);
  else if (page.status.state === 'open') listWith(res, 'success', 'Your merch payment is being checked.');
  else if (page.status.state === 'bought') listWith(res, 'success', 'You already have merch for this registration.');
  else listWith(res, 'error', 'Merch is not available for this registration right now.');
  return null;
}

router.get('/my-registrations/:registrationId/merch', runnerOnly, run(async (req, res) => {
  const page = await loadPage(req, res);
  if (page) renderChoices(res, page, { form: { shippingName: `${page.registration.participant?.firstName || ''} ${page.registration.participant?.lastName || ''}`.trim(), shippingMobile: page.registration.participant?.mobile || '' } });
}));

router.post('/my-registrations/:registrationId/merch', runnerOnly, orderLimiter, requireCsrfProtection, run(async (req, res) => {
  const page = await loadPage(req, res);
  if (!page) return;
  const { errors, upgrade, isNew } = await merchService.createUpgrade({ page, body: req.body });
  if (!upgrade) {
    renderChoices(res, page, { status: 400, errors, form: readShippingForm(req.body), selectedId: String(req.body.registrationPackageId || '') });
    return;
  }
  if (isNew) {
    recordCriticalAuditEventInBackground({
      actorMongoUserId: req.session.userId,
      action: 'merch.ordered',
      targetType: 'registration',
      targetId: String(upgrade.registrationId),
      statusTo: 'unpaid',
      notes: `${upgrade.pricingSnapshot.packageName}, ${upgrade.paymentCurrency} ${upgrade.paymentAmountDue.toFixed(2)} due.`,
      occurredAt: new Date()
    });
    const user = await User.findById(req.session.userId).select('email firstName timezone timezoneConfirmedAt').lean();
    await sendPaymentMessage('instructions', { registration: upgrade, event: page.event, user });
  }
  res.redirect(`${paymentPath(upgrade)}?registered=1`);
}));

const payment = createPaymentHandlers({
  getPage: merchService.getUpgradePaymentPage,
  getQrKey: merchService.getUpgradeQrKey,
  idParam: 'upgradeId'
});
const BASE = '/my-registrations/:registrationId/merch/:upgradeId';
router.get(`${BASE}/payment`, runnerOnly, payment.page);
router.get(`${BASE}/payment-qr/:code([a-z0-9_]{2,30})`, runnerOnly, payment.qr);

router.post(`${BASE}/cancel`, runnerOnly, orderLimiter, requireCsrfProtection, run(async (req, res) => {
  const cancelled = await merchService.cancelUnpaidUpgrade({ upgradeId: req.params.upgradeId, userId: req.session.userId });
  if (!cancelled) return listWith(res, 'error', 'This merch order can no longer be cancelled here.');
  return listWith(res, 'success', 'Merch order cancelled. Your registration did not change.');
}));

router.post(`${BASE}/payment-proof`, runnerOnly, receiptLimiter, uploadService.uploadPaymentProof, requireCsrfProtection, run(async (req, res) => {
  const { upgradeId } = req.params;
  const { userId } = req.session;
  const upgrade = /^[a-f0-9]{24}$/i.test(upgradeId) ? await merchService.findPayableUpgrade(upgradeId, userId) : null;
  if (!upgrade || !canRunnerSubmitPaymentProof(upgrade)) return listWith(res, 'error', 'This merch order is not waiting for a receipt.');
  if (req.uploadError || !req.file) return listWith(res, 'error', req.uploadError || 'Please select a payment receipt file before submitting.');
  const { stated, error } = parseStatedPayment(req.body);
  if (error) return listWith(res, 'error', error);

  const uploaded = await uploadService.uploadPaymentProofToR2({ userId, paymentProofFile: req.file });
  const updated = await PackageUpgrade.findOneAndUpdate(
    { _id: upgrade._id, userId, paymentStatus: upgrade.paymentStatus },
    {
      $set: {
        paymentProof: {
          url: uploaded.url, key: uploaded.key, mimeType: req.file.mimetype || '', size: Number(req.file.size || 0),
          uploadedAt: new Date(), submittedBy: userId
        },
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
  );
  const deleteFile = (key) => uploadService.deleteObjects([key]).catch((cleanupError) => {
    logger.error('Merch receipt cleanup failed:', { upgradeId, error: cleanupError.message });
  });
  if (!updated) {
    // A second submit won. Its receipt is the one being checked.
    await deleteFile(uploaded.key);
    return listWith(res, 'error', 'A receipt for this order was already submitted.');
  }

  const event = await Event.findById(updated.eventId).lean();
  // The receipt is saved. A review creates the record if this write fails.
  await merchService.merchPayments.recordReceipt({
    registration: updated, event, stated, receiptHash: crypto.createHash('sha256').update(req.file.buffer).digest('hex')
  }).catch((recordError) => logger.error('Merch payment record failed:', { upgradeId, error: recordError.message }));
  const oldKey = upgrade.paymentProof?.key;
  if (oldKey && !await isProofReferencedByReviewDecision(oldKey)) await deleteFile(oldKey);

  recordCriticalAuditEventInBackground({
    actorMongoUserId: userId,
    action: 'payment.receipt_submitted',
    targetType: 'registration',
    targetId: String(updated.registrationId),
    statusFrom: upgrade.paymentStatus,
    statusTo: 'proof_submitted',
    notes: `Merch order. Payment receipt submitted for ${updated.confirmationCode}.`,
    occurredAt: new Date()
  });
  const organizer = await User.findById(event?.organizerId).select('firstName email').lean();
  if (organizer?.email) {
    const metadata = { registrationId: String(updated.registrationId), upgradeId: String(updated._id), eventId: String(event._id) };
    notifyWithRetryInBackground('payment.receipt_submitted', {
      email: {
        to: organizer.email,
        organizerFirstName: organizer.firstName || 'Organizer',
        runnerName: [updated.participant?.firstName, updated.participant?.lastName].filter(Boolean).join(' '),
        eventTitle: event.title,
        confirmationCode: updated.confirmationCode,
        recipientUserId: organizer._id,
        metadata
      }
    }, { source: 'merch.receipt_submitted', idempotencyKey: `merch-receipt:${updated._id}:${updated.paymentSubmissionCount}` });
  }
  return listWith(res, 'success', 'Payment receipt submitted. The organizer will check it.');
}));

module.exports = router;
