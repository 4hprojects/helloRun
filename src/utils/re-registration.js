'use strict';

/*
 * Registering again after a cancellation. An account has one registration per event, so the
 * cancelled record is reused; its earlier code and reason are kept in the audit log.
 *
 * A cancelled registration that involved money is not reused: its payment, order, or refund
 * is still tied to that record, so the organizer has to settle it first.
 */
function canRegisterAgain(registration) {
  return Boolean(registration)
    && registration.status === 'cancelled'
    && !(Number(registration.paymentAmountDue) > 0)
    && !(Number(registration.addOnsSubtotal) > 0)
    && !String(registration.paymentProof?.url || '').trim();
}

function reopenCancelledRegistration(registration, values) {
  registration.set({
    ...values,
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
