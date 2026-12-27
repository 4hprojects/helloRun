'use strict';

/*
 * Merch for runners who are already registered. The order is a PackageUpgrade. The
 * registration changes only when the owner confirms the money, and changes back if that
 * approval is reversed.
 */

const mongoose = require('mongoose');
const Event = require('../models/Event');
const PackageUpgrade = require('../models/PackageUpgrade');
const PaymentRecord = require('../models/PaymentRecord');
const Registration = require('../models/Registration');
const { isMerchOnSale, canAddMerch, getMerchOptions } = require('../utils/merch-options');
const { readShippingForm, validatePackageShipping } = require('../utils/package-shipping');
const { getPaymentDeadline } = require('../utils/registration-order');
const {
  createPaymentDecisionService, syncRegistrationShadow, PaymentDecisionError, REOPENED_ORDER
} = require('./payment-decision.service');
const { getRegistrationPaymentPage, getPaymentQrKey } = require('./registration-payment.service');
const { processUnpaidOrders } = require('./unpaid-order.service');

const NO_SHIPPING = { rule: '', shirtSize: '', recipientName: '', mobile: '', street: '', barangay: '', city: '', province: '', postalCode: '', country: '', shippedAt: null };
const ACTIVE_REGISTRATION = { status: { $in: ['confirmed', 'paid'] }, paymentStatus: 'paid' };
const isId = (value) => mongoose.Types.ObjectId.isValid(String(value || ''));
const conflict = (message) => new PaymentDecisionError('merch_conflict', message, 409);

/**
 * What the runner can do about merch now.
 * @returns {{state: 'none'|'available'|'open'|'bought', href: string, label: string}}
 */
function getMerchStatus({ registration, event, upgrade = null, now = new Date() }) {
  const base = `/my-registrations/${registration?._id}/merch`;
  if (registration?.packageUpgradeId) return { state: 'bought', href: '', label: '' };
  if (!registration || !canAddMerch(registration)) return { state: 'none', href: '', label: '' };
  if (upgrade?.status === 'confirmed') {
    const isDue = ['unpaid', 'proof_rejected'].includes(upgrade.paymentStatus);
    return {
      state: 'open',
      href: isDue ? `${base}/${upgrade._id}/payment` : '',
      label: isDue ? 'Pay for your merch' : 'Merch payment is being checked'
    };
  }
  return isMerchOnSale(event, now) && getMerchOptions(event, registration, now).length
    ? { state: 'available', href: base, label: 'Add merch' }
    : { state: 'none', href: '', label: '' };
}

const findActiveUpgrade = (registrationId) => PackageUpgrade.findOne({ registrationId, status: 'confirmed' }).lean();

async function getRunnerMerchStatus({ event, userId }) {
  if (!event?.merchOffersEnabled || !userId) return null;
  const registration = await Registration.findOne({ eventId: event._id, userId }).lean();
  if (!registration) return null;
  return getMerchStatus({ registration, event, upgrade: await findActiveUpgrade(registration._id) });
}

/** Adds `merchStatus` to the registrations on My Registrations. */
async function attachMerchStatuses(registrations = []) {
  const active = registrations.filter((item) => item?.eventId?._id && canAddMerch(item));
  if (!active.length) return registrations;
  const upgrades = await PackageUpgrade.find({ registrationId: { $in: active.map((item) => item._id) }, status: 'confirmed' }).lean();
  const events = await Event.find({
    _id: { $in: active.map((item) => item.eventId._id) },
    $or: [{ merchOffersEnabled: true }, { _id: { $in: upgrades.map((item) => item.eventId) } }]
  }).select('status isDeleted eventEndAt feeMode feeCurrency pricingMode raceCategories registrationPackages merchOffersEnabled').lean();
  active.forEach((registration) => {
    const event = events.find((item) => String(item._id) === String(registration.eventId._id));
    if (!event) return;
    registration.merchStatus = getMerchStatus({
      registration, event, upgrade: upgrades.find((item) => String(item.registrationId) === String(registration._id))
    });
  });
  return registrations;
}

/** The choose-merch page for the registration's owner, or null when it is not theirs. */
async function loadMerchPage({ registrationId, userId, now = new Date() }) {
  if (!isId(registrationId) || !userId) return null;
  const registration = await Registration.findOne({ _id: registrationId, userId }).lean();
  const event = registration && await Event.findById(registration.eventId).lean();
  if (!event) return null;
  const status = getMerchStatus({ registration, event, upgrade: await findActiveUpgrade(registration._id), now });
  return { registration, event, status, options: status.state === 'available' ? getMerchOptions(event, registration, now) : [] };
}

/** @returns {Promise<{errors: Object, upgrade: Object|null}>} */
async function createUpgrade({ page, body, now = new Date() }) {
  const { registration, event, options } = page;
  const option = options.find((item) => item.id === String(body.registrationPackageId || ''));
  if (!option) return { errors: { registrationPackageId: 'Choose an item.' }, upgrade: null };
  const { errors, details } = validatePackageShipping(option, readShippingForm(body));
  if (Object.keys(errors).length) return { errors, upgrade: null };

  const { price } = option;
  try {
    const upgrade = await PackageUpgrade.create({
      registrationId: registration._id,
      eventId: event._id,
      userId: registration.userId,
      confirmationCode: registration.confirmationCode,
      participant: {
        firstName: registration.participant?.firstName,
        lastName: registration.participant?.lastName,
        email: registration.participant?.email,
        mobile: registration.participant?.mobile
      },
      pricingSnapshot: {
        ...registration.pricingSnapshot,
        pricingMode: price.pricingMode,
        source: price.source,
        optionDescription: '',
        packageId: price.packageId,
        packageName: price.packageName,
        packagePeriodCode: price.pricingPeriodCode,
        packagePeriodLabel: price.pricingPeriodLabel,
        packageIncludedItems: price.packageIncludedItems,
        pricingPeriodCode: price.pricingPeriodCode,
        pricingPeriodLabel: price.pricingPeriodLabel,
        amount: price.amount,
        currency: price.currency
      },
      packageShipping: details,
      paymentAmountDue: option.amount,
      paymentCurrency: price.currency,
      status: 'confirmed',
      paymentStatus: 'unpaid',
      paymentDeadlineAt: getPaymentDeadline(event, now)
    });
    return { errors: {}, upgrade: upgrade.toObject(), isNew: true };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    // A double click, or an order opened in another tab.
    return { errors: {}, upgrade: await findActiveUpgrade(registration._id), isNew: false };
  }
}

/** The runner changes their mind before sending a receipt. A late receipt is still accepted. */
function cancelUnpaidUpgrade({ upgradeId, userId, now = new Date() }) {
  if (!isId(upgradeId)) return null;
  return PackageUpgrade.findOneAndUpdate(
    { _id: upgradeId, userId, status: 'confirmed', paymentStatus: 'unpaid' },
    { $set: { status: 'cancelled', cancelledAt: now, cancelledBy: userId, cancellationReason: 'Cancelled by the runner.', unpaidClosedAt: now, paymentDeadlineAt: null } },
    { new: true }
  ).lean();
}

/** Hidden once the registration has merch or is no longer active, so nobody pays for nothing. */
async function findPayableUpgrade(id, userId) {
  const upgrade = await PackageUpgrade.findOne({ _id: id, userId }).lean();
  if (!upgrade) return null;
  const registration = await Registration.findOne({ _id: upgrade.registrationId, userId }).lean();
  return canAddMerch(registration) ? upgrade : null;
}

const upgradeRecordFilter = (upgradeId) => ({ upgradeId });

/** Puts the paid package on the registration. Repeating it after a crash changes nothing. */
async function applyToRegistration(upgrade) {
  const registration = await Registration.findById(upgrade.registrationId).lean();
  const isApplied = String(registration?.packageUpgradeId || '') === String(upgrade._id);
  if (isApplied) return;
  if (!registration || String(registration.userId) !== String(upgrade.userId) || !canAddMerch(registration)) {
    throw conflict('This registration was cancelled, transferred, or already has merch. Return the money instead of approving.');
  }
  const others = await PackageUpgrade.find({ registrationId: registration._id, status: 'confirmed', _id: { $ne: upgrade._id } }).lean();
  if (others.some((other) => other.paymentStatus !== 'unpaid')) {
    throw conflict('This runner has a newer merch order with a receipt. Decide that one first.');
  }
  if (others.length) {
    const now = new Date();
    await PackageUpgrade.updateMany(
      { _id: { $in: others.map((other) => other._id) }, paymentStatus: 'unpaid' },
      { $set: { status: 'cancelled', cancelledAt: now, cancellationReason: 'An earlier merch order was paid.', unpaidClosedAt: now, paymentDeadlineAt: null } }
    );
  }
  await PackageUpgrade.updateOne({ _id: upgrade._id }, {
    $set: { previous: { pricingSnapshot: registration.pricingSnapshot, paymentAmountDue: registration.paymentAmountDue } }
  });
  const updated = await Registration.findOneAndUpdate(
    { _id: registration._id, ...ACTIVE_REGISTRATION, packageUpgradeId: null, 'packageShipping.rule': { $in: ['', null] } },
    { $set: {
      packageUpgradeId: upgrade._id,
      pricingSnapshot: upgrade.pricingSnapshot,
      paymentAmountDue: upgrade.pricingSnapshot.amount,
      packageShipping: upgrade.packageShipping
    } },
    { new: true, runValidators: true }
  );
  if (!updated) throw conflict('This registration just changed. Refresh the page.');
  syncRegistrationShadow(updated);
}

/** @returns {Promise<boolean>} false when the package has shipped */
async function removeFromRegistration(upgradeId) {
  const upgrade = await PackageUpgrade.findById(upgradeId).lean();
  const updated = await Registration.findOneAndUpdate(
    { _id: upgrade.registrationId, packageUpgradeId: upgrade._id, 'packageShipping.shippedAt': null },
    { $set: {
      packageUpgradeId: null,
      pricingSnapshot: upgrade.previous?.pricingSnapshot || {},
      paymentAmountDue: Number(upgrade.previous?.paymentAmountDue || 0),
      packageShipping: NO_SHIPPING
    } },
    { new: true, runValidators: true }
  );
  if (updated) syncRegistrationShadow(updated);
  return Boolean(updated);
}

const merchPayments = createPaymentDecisionService({
  Registration: PackageUpgrade,
  RegistrationLookup: Registration,
  recordFilter: upgradeRecordFilter,
  recordLinks: (upgrade) => ({ registrationId: upgrade.registrationId, purpose: 'upgrade' }),
  registrationIdOf: (upgrade) => upgrade.registrationId,
  auditLabel: 'Merch order. ',
  emailDetails: { isMerch: true },
  async settle(upgrade) {
    await applyToRegistration(upgrade);
    return {
      values: upgrade.status === 'cancelled' ? REOPENED_ORDER : {},
      undo: () => removeFromRegistration(upgrade._id)
    };
  },
  async unsettle(upgrade) {
    if (!await removeFromRegistration(upgrade._id)) {
      throw conflict('The package has shipped, so this approval can no longer be reversed.');
    }
    return () => applyToRegistration(upgrade);
  },
  // The registration keeps its own shop order, bib, and participant badge.
  updateOrder: async () => {},
  syncShadow: () => {},
  issueBib: async () => {},
  evaluateAchievements: () => {},
  // The registration itself was already paid, so none of its activities are held.
  releaseActivities: () => {}
});

const merchPaymentPage = {
  findRegistration: findPayableUpgrade,
  findReceivedTotal: merchPayments.getReceivedTotal,
  getBasePath: (upgrade) => `/my-registrations/${upgrade.registrationId}/merch/${upgrade._id}`
};

const getUpgradePaymentPage = async (input) => {
  const page = await getRegistrationPaymentPage(input, merchPaymentPage);
  return page && { ...page, isMerch: true };
};
const getUpgradeQrKey = (input) => getPaymentQrKey(input, merchPaymentPage);

const processUnpaidUpgrades = (options = {}) => processUnpaidOrders(options, {
  Order: PackageUpgrade,
  hasConfirmedPayment: (upgradeId) => PaymentRecord.exists({ upgradeId, state: 'confirmed' }),
  cancel: async ({ registrationId: upgradeId, guard, values, reason }) => {
    const closed = await PackageUpgrade.findOneAndUpdate(
      { _id: upgradeId, ...guard },
      { $set: { ...values, status: 'cancelled', cancelledAt: values.unpaidClosedAt, cancellationReason: reason } }
    );
    if (!closed) throw Object.assign(new Error('The order changed.'), { name: 'DocumentNotFoundError' });
  },
  cancelOrder: async () => {}
});

module.exports = {
  merchPayments,
  getMerchStatus,
  getRunnerMerchStatus,
  attachMerchStatuses,
  loadMerchPage,
  createUpgrade,
  cancelUnpaidUpgrade,
  findPayableUpgrade,
  getUpgradePaymentPage,
  getUpgradeQrKey,
  processUnpaidUpgrades
};
