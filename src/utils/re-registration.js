'use strict';

/*
 * Registering again after a cancellation. An account has one registration per event, so the
 * cancelled record is reused; its earlier code and reason are kept in the audit log.
 *
 * A cancelled registration that involved money is not reused: its payment, order, or refund
 * is still tied to that record, so the organizer has to settle it first. The exception is an
 * order closed for non-payment: no money was confirmed for it.
 */
function isClosedWithoutPayment(registration) {
  if (!registration.unpaidClosedAt || !['unpaid', 'proof_rejected'].includes(registration.paymentStatus)) return false;
  // A receipt sent after the closing may have been accepted in part.
  const receiptAt = registration.paymentProof?.uploadedAt;
  return !receiptAt || new Date(receiptAt) <= new Date(registration.unpaidClosedAt);
}

function canRegisterAgain(registration) {
  if (!registration || registration.status !== 'cancelled') return false;
  if (isClosedWithoutPayment(registration)) return true;
  return !(Number(registration.paymentAmountDue) > 0)
    && !(Number(registration.addOnsSubtotal) > 0)
    && !String(registration.paymentProof?.url || '').trim();
}

const NO_SHIPPING = Object.freeze({
  rule: '', shirtSize: '', recipientName: '', mobile: '', street: '', barangay: '',
  city: '', province: '', postalCode: '', country: '', shippedAt: null
});

function reopenCancelledRegistration(registration, values) {
  registration.set({
    ...values,
    packageShipping: { ...NO_SHIPPING, ...values.packageShipping },
    paymentProof: { url: '', key: '', mimeType: '', size: 0, uploadedAt: null, submittedBy: null },
    paymentReviewedAt: null,
    paymentReviewedBy: null,
    paymentReviewNotes: '',
    paymentRejectionReason: '',
    paymentRejectionCode: '',
    paymentDeadlineAt: values.paymentDeadlineAt || null,
    paymentReminderAt: null,
    unpaidClosedAt: null,
    registrationSource: 'self_serve',
    createdByUserId: null,
    kitSizeReleased: '',
    cancelledAt: null,
    cancelledBy: null,
    cancellationReason: '',
    cancellationRequestedAt: null,
    cancellationRequestReason: ''
  });
  // Save only while the record is still cancelled, so a double submit cannot register twice.
  registration.$where = { status: 'cancelled' };
  return registration;
}

module.exports = { canRegisterAgain, reopenCancelledRegistration };
