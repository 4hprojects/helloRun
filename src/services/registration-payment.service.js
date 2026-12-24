'use strict';

/*
 * What a runner needs to pay for one registration. Account numbers live in
 * `Event.paymentMethods`, which is never selected by default: this service is the only
 * reader, and it answers only for the registration's owner while a payment is due.
 */

const mongoose = require('mongoose');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { getReceivedTotal } = require('./payment-decision.service');
const { canSubmitLateReceipt } = require('../utils/registration-order');
const { canRunnerSubmitPaymentProof } = require('../utils/payment-workflow');

const defaults = {
  findRegistration: (id, userId) => Registration.findOne({ _id: id, userId }).lean(),
  findEvent: (id) => Event.findById(id)
    .select('title slug feeMode feeCurrency paymentQrImageUrl paymentAccountName paymentInstructions +paymentMethods')
    .lean(),
  findReceivedTotal: getReceivedTotal,
  getBasePath: (registration) => `/my-registrations/${registration._id}`
};

function getAmountDue(registration = {}) {
  // Whole centavos, so a fee plus add-ons cannot pick up a floating-point tail.
  const centavos = Math.round(Number(registration.paymentAmountDue || 0) * 100)
    + Math.round(Number(registration.addOnsSubtotal || 0) * 100);
  return centavos / 100;
}

function getEnabledMethods(event) {
  return (Array.isArray(event?.paymentMethods) ? event.paymentMethods : [])
    .filter((method) => method.isEnabled !== false && method.code && (method.qrImageKey || method.accountNumber))
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}

async function loadPayableRegistration({ registrationId, userId }, overrides = {}) {
  const deps = { ...defaults, ...overrides };
  if (!mongoose.Types.ObjectId.isValid(String(registrationId || '')) || !userId) return null;
  const registration = await deps.findRegistration(registrationId, userId);
  if (!registration) return null;
  const event = await deps.findEvent(registration.eventId);
  if (!event) return null;
  const total = getAmountDue(registration);
  // Part of the total can only be in after a reviewer asked for the difference.
  const received = registration.paymentStatus === 'proof_rejected'
    ? await deps.findReceivedTotal(registration._id)
    : 0;
  const amount = Math.max(0, Math.round((total - received) * 100)) / 100;
  return {
    basePath: deps.getBasePath(registration),
    registration, event, total, received, amount,
    isClosed: canSubmitLateReceipt(registration),
    isDue: amount > 0 && canRunnerSubmitPaymentProof(registration)
  };
}

async function getRegistrationPaymentPage(input, overrides) {
  const loaded = await loadPayableRegistration(input, overrides);
  if (!loaded?.isDue) return loaded;
  // A closed order takes a late receipt, but nobody should send new money to it.
  if (loaded.isClosed) return { ...loaded, methods: [], instructions: '' };
  const { event, basePath } = loaded;
  const methods = getEnabledMethods(event).map((method) => ({
    code: method.code,
    label: method.label,
    payeeName: method.payeeName || '',
    accountNumber: method.accountNumber || '',
    qrUrl: method.qrImageKey ? `${basePath}/payment-qr/${method.code}` : '',
    downloadUrl: method.qrImageKey ? `${basePath}/payment-qr/${method.code}?download=1` : ''
  }));
  // Events set up in the event builder have one QR image and no account number.
  if (!methods.length && event.paymentQrImageUrl) {
    methods.push({
      code: 'event',
      label: 'QR code',
      payeeName: event.paymentAccountName || '',
      accountNumber: '',
      qrUrl: event.paymentQrImageUrl,
      downloadUrl: ''
    });
  }
  return { ...loaded, methods, instructions: event.paymentInstructions || '' };
}

async function getPaymentQrKey({ registrationId, userId, code }, overrides) {
  const loaded = await loadPayableRegistration({ registrationId, userId }, overrides);
  if (!loaded?.isDue || loaded.isClosed) return '';
  return getEnabledMethods(loaded.event).find((method) => method.code === code)?.qrImageKey || '';
}

module.exports = { getAmountDue, getRegistrationPaymentPage, getPaymentQrKey };
