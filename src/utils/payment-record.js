'use strict';

/* Rules for payment details. No database access, so forms, routes, and tests share them. */

const PAYMENT_METHODS = Object.freeze([
  { code: 'maya', label: 'Maya' },
  { code: 'bpi', label: 'BPI' },
  { code: 'gcash', label: 'GCash' },
  { code: 'cimb', label: 'CIMB' },
  { code: 'bank_transfer', label: 'Other bank transfer' },
  { code: 'other', label: 'Other' }
]);

const PAYMENT_REVERSAL_REASONS = Object.freeze([
  { code: 'money_not_received', label: 'The money did not arrive' },
  { code: 'wrong_payment_matched', label: 'Matched to the wrong payment' },
  { code: 'wrong_details_entered', label: 'Wrong amount or reference entered' },
  { code: 'approved_by_mistake', label: 'Approved by mistake' }
]);

const MAX_AMOUNT = 1000000;

const toCentavos = (value) => Math.round(Number(value || 0) * 100);

function getPaymentMethodLabel(code) {
  return PAYMENT_METHODS.find((method) => method.code === code)?.label || '';
}

/** Receipts print one reference with varying spaces, dashes, and letter case. */
function normalizeReference(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 80);
}

/** @returns {number|null} null when the text is not an exact peso amount */
function parseAmount(value) {
  const text = String(value ?? '').trim().replace(/^(PHP|₱)\s*/i, '');
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(text)) return null;
  const amount = Number(text.replace(/,/g, ''));
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null;
}

function getManilaDate(now = new Date()) {
  return new Date(now.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * What the runner typed beside the receipt. Missing details are allowed and flagged for the
 * reviewer; details that cannot be right are returned as an error.
 */
function parseStatedPayment(body = {}, now = new Date()) {
  const methodInput = String(body.paidMethod || '').trim().toLowerCase();
  const amountInput = String(body.paidAmount || '').trim();
  const paidOn = String(body.paidOn || '').trim();
  const reference = String(body.paidReference || '').trim().slice(0, 80);

  const amount = amountInput ? parseAmount(amountInput) : null;
  if (amountInput && amount === null) return { error: 'Enter the amount you paid as a number, such as 599.00.' };
  if (methodInput && !getPaymentMethodLabel(methodInput)) return { error: 'Choose how you paid from the list.' };
  if (paidOn) {
    const parsed = new Date(`${paidOn}T00:00:00Z`);
    const isRealDate = /^\d{4}-\d{2}-\d{2}$/.test(paidOn)
      && !Number.isNaN(parsed.getTime())
      && parsed.toISOString().slice(0, 10) === paidOn;
    if (!isRealDate) return { error: 'Enter the payment date shown on your receipt.' };
    if (paidOn > getManilaDate(now)) return { error: 'The payment date cannot be in the future.' };
  }
  return { stated: { method: methodInput, amount, paidOn, reference, referenceKey: normalizeReference(reference) } };
}

/** What the approver saw in the payment account. Every part is required. */
function parseConfirmation(body = {}) {
  const method = String(body.receivedMethod || '').trim().toLowerCase();
  const amount = parseAmount(body.receivedAmount);
  const reference = String(body.receivedReference || '').trim().slice(0, 80);
  const referenceKey = normalizeReference(reference);
  const noReferenceReason = String(body.noReferenceReason || '').trim().slice(0, 300);

  if (String(body.moneySeen || '') !== '1') {
    return { error: 'Check the payment account first, then tick "I saw this money arrive".' };
  }
  if (!getPaymentMethodLabel(method)) return { error: 'Choose the account that received the money.' };
  if (amount === null) return { error: 'Enter the amount that arrived, such as 599.00.' };
  if (reference && referenceKey.length < 4) return { error: 'Enter the full reference number.' };
  if (!reference && noReferenceReason.length < 5) {
    return { error: 'Enter the reference number, or explain why the payment has none.' };
  }
  return {
    confirmation: {
      method,
      amount,
      reference,
      referenceKey,
      noReferenceReason: reference ? '' : noReferenceReason,
      amountDiffers: String(body.amountDiffers || '') === '1'
    }
  };
}

function resolvePaymentReversalReason(code, note) {
  const reason = PAYMENT_REVERSAL_REASONS.find((item) => item.code === String(code || '').trim());
  if (!reason) throw new Error('Select a valid reason for reversing this approval.');
  const safeNote = String(note || '').trim().slice(0, 400);
  return { code: reason.code, message: safeNote ? `${reason.label}: ${safeNote}` : reason.label };
}

/** The price saved on the registration, or the event fee for registrations without one. */
function getExpectedAmount(registration = {}, event = {}) {
  const fee = [registration.paymentAmountDue, registration.pricingSnapshot?.amount, event.feeAmount]
    .map(Number)
    .find((value) => Number.isFinite(value) && value > 0) || 0;
  return (toCentavos(fee) + Math.max(0, toCentavos(registration.addOnsSubtotal))) / 100;
}

/**
 * Things a reviewer should look at. A flag never approves or rejects anything.
 * `others` are records of any registration or merch order that share this file or reference.
 */
function getReceiptFlags(record, others = []) {
  const stated = record?.stated || {};
  const flags = [];
  if (stated.amount === null || stated.amount === undefined || !stated.referenceKey || !stated.method) {
    flags.push('The runner did not fill in all payment details.');
  }
  if (Number(stated.amount) > 0 && Number(record.amountDue) > 0
    && toCentavos(stated.amount) !== toCentavos(record.amountDue)) {
    flags.push(`The runner says they paid ${Number(stated.amount).toFixed(2)}, but ${Number(record.amountDue).toFixed(2)} is due.`);
  }
  const orderKey = (item) => `${item?.registrationId}:${item?.upgradeId || ''}`;
  const different = others.filter((other) => orderKey(other) !== orderKey(record));
  if (record?.receiptHash && different.some((other) => other.receiptHash === record.receiptHash)) {
    flags.push('The same receipt file was sent for another registration or order.');
  }
  if (stated.referenceKey && different.some((other) =>
    other.stated?.referenceKey === stated.referenceKey || other.confirmed?.referenceKey === stated.referenceKey)) {
    flags.push('The same reference number was used for another registration or order.');
  }
  return flags;
}

module.exports = {
  PAYMENT_METHODS,
  PAYMENT_REVERSAL_REASONS,
  toCentavos,
  getPaymentMethodLabel,
  normalizeReference,
  parseAmount,
  getManilaDate,
  parseStatedPayment,
  parseConfirmation,
  resolvePaymentReversalReason,
  getExpectedAmount,
  getReceiptFlags
};
