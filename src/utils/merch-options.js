'use strict';

/* Which merch a registered runner can add, and at what price. No database access. */

const { getRegistrationPackageOptions, resolveRegistrationPrice } = require('../services/registration-price.service');
const { SHIPPING_LABELS, isShippedPackage } = require('./package-shipping');
const { toCentavos } = require('./payment-record');
const { formatMoney } = require('./registration-order');
const { getActivePricingPeriod } = require('./pricing-period');

function isMerchOnSale(event, now = new Date()) {
  return event?.merchOffersEnabled === true
    && event.status === 'published'
    && event.isDeleted !== true
    && now < new Date(event.eventEndAt || NaN);
}

/**
 * What the organizer sees about merch sales, and what stops them from starting.
 * @param {Object} event with `paymentMethods`, which queries leave out by default
 * @returns {Object|null} null when the event has no packages with physical items
 */
function getMerchSalesSetup(event, now = new Date()) {
  if (event?.feeMode !== 'paid' || event.pricingMode !== 'package_period') return null;
  const packages = (event.registrationPackages || []).filter((item) => item.isEnabled !== false && isShippedPackage(item));
  if (!packages.length) return null;

  const hasPaymentDetails = (event.paymentMethods || []).some((method) => method.isEnabled !== false)
    || Boolean(event.paymentQrImageUrl);
  const isOn = event.merchOffersEnabled === true;
  const isOnSale = isMerchOnSale(event, now);
  const hasEnded = now >= new Date(event.eventEndAt || NaN);
  let statusLabel = 'Not on sale';
  let detail = 'Runners cannot order merch yet. Start sales to offer these items during registration and to registered runners.';
  if (isOnSale) {
    statusLabel = 'On sale';
    detail = 'Runners can choose merch during registration or add it later. New runners who join without it get one email after 3 days.';
  } else if (isOn) {
    statusLabel = hasEnded ? 'Ended' : 'Waiting';
    detail = hasEnded
      ? 'The event has ended, so registered runners can no longer add merch.'
      : 'Sales are switched on. Runners can order once the event is published.';
  }
  return {
    isOn,
    isOnSale,
    statusLabel,
    detail,
    items: packages.map((item) => {
      const amount = getActivePricingPeriod(item.pricingPeriods, now)?.amount ?? null;
      return { name: String(item.name || '').trim(), priceLabel: amount === null ? '' : formatMoney(amount, event.feeCurrency || 'PHP') };
    }),
    missing: hasPaymentDetails ? [] : ['Add the payment details first, so runners can pay.']
  };
}

/** An active, settled registration that has no package with physical items yet. */
function canAddMerch(registration) {
  return Boolean(registration?.userId)
    && ['confirmed', 'paid'].includes(registration.status)
    && registration.paymentStatus === 'paid'
    && !registration.packageShipping?.rule;
}

/** The entry fee this runner already paid counts toward the package price. */
function getMerchOptions(event, registration, now = new Date()) {
  const credit = toCentavos(registration?.paymentAmountDue);
  return getRegistrationPackageOptions(event)
    .filter(isShippedPackage)
    .map((option) => {
      const price = resolveRegistrationPrice(event, { registrationPackageId: option.id, raceDistance: registration?.raceDistance }, { now });
      if (!price.ok) return null;
      const amount = (toCentavos(price.amount) - credit) / 100;
      const saved = (event.registrationPackages || []).find((item) => String(item.packageId || item._id || '') === option.id);
      return {
        ...option,
        price,
        amount,
        credit: credit / 100,
        amountText: formatMoney(amount, price.currency),
        shippingLabel: SHIPPING_LABELS[option.shippingRule],
        imageUrl: String(saved?.imageUrl || '')
      };
    })
    .filter((option) => option && option.amount > 0);
}

module.exports = { isMerchOnSale, getMerchSalesSetup, canAddMerch, getMerchOptions };
