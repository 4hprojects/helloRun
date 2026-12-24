'use strict';

/* Which merch a registered runner can add, and at what price. No database access. */

const { getRegistrationPackageOptions, resolveRegistrationPrice } = require('../services/registration-price.service');
const { SHIPPING_LABELS, isShippedPackage } = require('./package-shipping');
const { toCentavos } = require('./payment-record');
const { formatMoney } = require('./registration-order');

function isMerchOnSale(event, now = new Date()) {
  return event?.merchOffersEnabled === true
    && event.status === 'published'
    && event.isDeleted !== true
    && now < new Date(event.eventEndAt || NaN);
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

module.exports = { isMerchOnSale, canAddMerch, getMerchOptions };
