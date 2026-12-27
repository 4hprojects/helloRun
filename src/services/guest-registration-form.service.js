'use strict';

/*
 * What the guest form and the waitlist offer form let a person choose, and the check that a
 * posted choice was one of them. Kept apart from validateGuestForm, which the walk-in desk
 * and the importer also use: neither has a price choice on its form.
 */

const {
  getCustomizedRegistrationOptions,
  getRaceCategoryOptions,
  getRegistrationPackageOptions,
  normalizePricingMode,
  resolveRegistrationPrice
} = require('./registration-price.service');
const { eventOffersMode } = require('./guest-registration.service');
const { isShippedPackage } = require('../utils/package-shipping');
const { formatMoney } = require('../utils/registration-order');
const { hasSlotLimit } = require('./category-capacity.service');

const MODES = [
  { value: 'onsite', label: 'Onsite' },
  { value: 'virtual', label: 'Virtual' }
];

function describePrice(event, choice, now) {
  const price = resolveRegistrationPrice(event, choice, { now });
  if (!price.ok) return { isAvailable: false, priceLabel: 'not available now' };
  return { isAvailable: true, priceLabel: price.amount > 0 ? formatMoney(price.amount, price.currency) : 'Free' };
}

function getCategoryChoices(event, now) {
  const categories = getRaceCategoryOptions(event);
  const items = categories.length
    ? categories.map((category) => ({
      value: String(category.distanceLabel || category.name).trim().toUpperCase(),
      isFull: hasSlotLimit(category) && category.reserved >= category.slots
    }))
    : (event.raceDistances || []).map((distance) => ({ value: String(distance || '').trim().toUpperCase(), isFull: false }));
  const isPricedByCategory = ['distance_based', 'distance_based_period'].includes(normalizePricingMode(event.pricingMode, event.feeMode));
  const seen = new Set();
  return items
    .filter((item) => item.value && !seen.has(item.value) && seen.add(item.value))
    .map((item) => {
      const price = isPricedByCategory ? describePrice(event, { raceDistance: item.value }, now) : { isAvailable: true, priceLabel: '' };
      return {
        ...item,
        priceLabel: price.priceLabel,
        isAvailable: price.isAvailable && !item.isFull,
        label: [item.value, price.priceLabel, item.isFull ? 'full' : ''].filter(Boolean).join(' — ')
      };
    });
}

/**
 * The package or signup option to choose, or null when the price does not depend on one.
 * Packages that are shipped need an address and later updates, so they stay with accounts.
 */
function getPriceChoice(event, now) {
  const mode = normalizePricingMode(event.pricingMode, event.feeMode);
  let field = '';
  let options = [];
  if (mode === 'package_period') {
    field = 'registrationPackageId';
    options = getRegistrationPackageOptions(event)
      .filter((option) => !isShippedPackage(option))
      .map((option) => ({ id: option.id, name: option.name, details: option.includedItems.join(', ') }));
  } else if (mode === 'customized_options' || mode === 'customized_options_period') {
    field = 'customizedOptionId';
    options = getCustomizedRegistrationOptions(event).map((option) => ({ id: option.id, name: option.shortDescription, details: '' }));
  }
  if (!field) return null;
  return {
    field,
    label: field === 'registrationPackageId' ? 'Registration package' : 'Signup option',
    options: options.map((option) => {
      const price = describePrice(event, { [field]: option.id }, now);
      return {
        id: option.id,
        isAvailable: price.isAvailable,
        label: [option.name, option.details && `(${option.details})`, `— ${price.priceLabel}`].filter(Boolean).join(' ')
      };
    })
  };
}

function getGuestFormChoices(event, now = new Date()) {
  return {
    modes: MODES.filter((mode) => eventOffersMode(event, mode.value)),
    categories: getCategoryChoices(event, now),
    price: getPriceChoice(event, now)
  };
}

/** Why no guest entry can be made for this event at all, whatever the person fills in. */
function getGuestPricingBlock(event) {
  const price = getPriceChoice(event, new Date());
  if (!price || price.options.length) return null;
  return 'This event can only be entered with a HelloRun account. Sign in or create an account to register.';
}

/**
 * Errors for choices the form did not offer. A full category is left to the reservation,
 * which is the only check that cannot be raced, and which an offer's held slot skips.
 */
function validateGuestChoices(event, form) {
  const { categories, price } = getGuestFormChoices(event);
  const errors = {};
  const distance = String(form.raceDistance || '').trim().toUpperCase();
  if (distance && categories.length && !categories.some((item) => item.value === distance)) {
    errors.raceDistance = 'Choose one of the categories this event offers.';
  }
  if (price) {
    const chosen = price.options.find((option) => option.id === form[price.field]);
    if (!chosen) errors[price.field] = `Choose a ${price.label.toLowerCase()}.`;
    else if (!chosen.isAvailable) errors[price.field] = 'That choice is not available now. Choose another, or try again later.';
  }
  return errors;
}

module.exports = { getGuestFormChoices, getGuestPricingBlock, validateGuestChoices };
