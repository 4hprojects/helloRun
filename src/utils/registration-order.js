'use strict';

/* What a runner owes for one registration, in words, and how long an unpaid order stays open. */

const { getExpectedAmount } = require('./payment-record');
const { SHIPPING_LABELS } = require('./package-shipping');

const HOUR_MS = 60 * 60 * 1000;
const PAYMENT_WINDOW_MS = 72 * HOUR_MS;
const REMINDER_BEFORE_DEADLINE_MS = 48 * HOUR_MS;
// A runner always has this long between the reminder and the closing, even after downtime.
const MIN_NOTICE_MS = 24 * HOUR_MS;
const PAYABLE_STATUSES = Object.freeze(['unpaid', 'proof_rejected']);

function getPaymentDeadline(event, now = new Date()) {
  return event?.closeUnpaidOrders ? new Date(now.getTime() + PAYMENT_WINDOW_MS) : null;
}

function formatMoney(amount, currency = 'PHP') {
  return `${currency} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Reads only the saved registration, so a later price change on the event cannot alter it. */
function describeOrder(registration = {}) {
  const snapshot = registration.pricingSnapshot || {};
  const shipping = registration.packageShipping || {};
  const names = [snapshot.packageName || snapshot.optionDescription || 'Registration'];
  (registration.addOns || []).forEach((item) => {
    names.push(Number(item.quantity) > 1 ? `${item.name} x ${item.quantity}` : item.name);
  });
  const amount = getExpectedAmount(registration);
  return {
    itemLabel: names.filter(Boolean).join(', '),
    shirtSize: shipping.shirtSize || '',
    amount,
    amountText: formatMoney(amount, registration.paymentCurrency || 'PHP'),
    shippingText: SHIPPING_LABELS[shipping.rule] || ''
  };
}

/** The order was closed for non-payment, and the runner says they paid after all. */
function canSubmitLateReceipt(registration = {}) {
  return registration.status === 'cancelled'
    && Boolean(registration.unpaidClosedAt)
    && PAYABLE_STATUSES.includes(registration.paymentStatus);
}

module.exports = {
  PAYMENT_WINDOW_MS,
  REMINDER_BEFORE_DEADLINE_MS,
  MIN_NOTICE_MS,
  PAYABLE_STATUSES,
  getPaymentDeadline,
  formatMoney,
  describeOrder,
  canSubmitLateReceipt
};
