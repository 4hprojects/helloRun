const { canSubmitLateReceipt } = require('./registration-order');

const RUNNER_SUBMITTABLE_PAYMENT_STATUSES = new Set(['unpaid', 'proof_rejected']);
// Payment is still expected. Refunded and failed payments are not in this list.
const PENDING_PAYMENT_STATUSES = Object.freeze(['unpaid', 'proof_submitted', 'proof_rejected']);
const ORGANIZER_REVIEWABLE_PAYMENT_STATUSES = new Set(['proof_submitted']);

function canRunnerSubmitPaymentProof(registration = {}) {
  const paymentStatus = String(registration.paymentStatus || '').trim();
  const registrationStatus = String(registration.status || '').trim();

  if (!RUNNER_SUBMITTABLE_PAYMENT_STATUSES.has(paymentStatus)) {
    return false;
  }
  if (registrationStatus === 'cancelled' || registrationStatus === 'refunded') {
    return canSubmitLateReceipt(registration);
  }
  return true;
}

function canOrganizerReviewPaymentProof(registration = {}) {
  const paymentStatus = String(registration.paymentStatus || '').trim();
  const proofUrl = String(registration.paymentProof?.url || '').trim();

  if (!ORGANIZER_REVIEWABLE_PAYMENT_STATUSES.has(paymentStatus)) {
    return false;
  }
  if (!proofUrl) {
    return false;
  }
  return true;
}

function getReviewablePaymentStatuses() {
  return Array.from(ORGANIZER_REVIEWABLE_PAYMENT_STATUSES);
}

/**
 * A paid event can still have a free choice, such as entry before a cutoff. That needs no
 * receipt, but only when the organizer entered zero: a missing price stays unpaid, and so
 * does a free entry with paid add-ons, which are priced separately.
 */
function getInitialRegistrationPaymentStatus(event = {}, resolvedPrice = null, addOnsSubtotal = 0) {
  if (String(event.feeMode || '').trim().toLowerCase() !== 'paid') return 'paid';
  const isFreeChoice = resolvedPrice?.isAmountEntered === true && Number(resolvedPrice.amount) === 0;
  return isFreeChoice && !(Number(addOnsSubtotal) > 0) ? 'paid' : 'unpaid';
}

/** Activities are saved but cannot be approved or shown publicly until payment is approved. */
function isHeldForPayment(registration) {
  return PENDING_PAYMENT_STATUSES.includes(String(registration?.paymentStatus || ''));
}

/** A runner may add activities once registered, before the payment is approved. */
function canRunnerSubmitActivity(registration) {
  return registration?.status === 'confirmed'
    && (registration.paymentStatus === 'paid' || isHeldForPayment(registration));
}

module.exports = {
  PENDING_PAYMENT_STATUSES,
  isHeldForPayment,
  canRunnerSubmitActivity,
  canRunnerSubmitPaymentProof,
  canOrganizerReviewPaymentProof,
  getReviewablePaymentStatuses,
  getInitialRegistrationPaymentStatus
};
