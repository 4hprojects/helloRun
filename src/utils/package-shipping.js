'use strict';

/*
 * Packages with physical items. The package price already includes shipping within the
 * Philippines, so nothing here adds a fee.
 */
const SHIPPING_RULES = Object.freeze({
  WHEN_READY: 'when_ready',
  AFTER_FINISH: 'after_finish_or_deadline'
});

const SHIPPING_LABELS = Object.freeze({
  [SHIPPING_RULES.WHEN_READY]: 'Ships when its batch is ready',
  [SHIPPING_RULES.AFTER_FINISH]: 'Ships after your verified finish, or after the final submission deadline'
});

function isShippedPackage(option) {
  return Object.hasOwn(SHIPPING_LABELS, String(option?.shippingRule || ''));
}

/**
 * The packages runners can choose now. The owner's "Start merch sales" switch covers every
 * package with physical items, both during registration and after it.
 */
function getSellablePackages(event) {
  return (Array.isArray(event?.registrationPackages) ? event.registrationPackages : [])
    .filter((item) => item?.isEnabled !== false && (event.merchOffersEnabled === true || !isShippedPackage(item)));
}

function isMerchOrdered(body = {}) {
  return String(body.orderMerch || '') === '1';
}

/**
 * The package a posted registration form asks for. A ticked merch box with no item returns
 * nothing, so the form is refused instead of registering the runner without the merch.
 */
function getChosenPackageId(body = {}, defaultId = '') {
  if (isMerchOrdered(body)) return String(body.merchPackageId || '').trim();
  return String(body.registrationPackageId || defaultId || '').trim();
}

const clean = (value, max) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, max);

function normalizePhilippineMobile(value) {
  const digits = String(value || '').replace(/[\s\-().]/g, '');
  const match = /^(?:\+?63|0)(9\d{9})$/.exec(digits);
  return match ? `+63${match[1]}` : '';
}

function readShippingForm(body = {}) {
  return {
    shirtSize: clean(body.packageShirtSize, 12).toUpperCase(),
    shippingName: clean(body.shippingName, 120),
    shippingMobile: clean(body.shippingMobile, 25),
    shippingStreet: clean(body.shippingStreet, 200),
    shippingBarangay: clean(body.shippingBarangay, 100),
    shippingCity: clean(body.shippingCity, 100),
    shippingProvince: clean(body.shippingProvince, 100),
    shippingPostalCode: clean(body.shippingPostalCode, 10)
  };
}

/** Details are kept only when the package needs them, so an unused address is never stored. */
function validatePackageShipping(option, form = {}) {
  const errors = {};
  const sizes = Array.isArray(option?.shirtSizes) ? option.shirtSizes : [];
  if (sizes.length && !sizes.includes(form.shirtSize)) errors.packageShirtSize = 'Choose a shirt size.';
  if (!isShippedPackage(option)) return { errors, details: null };

  if (!form.shippingName) errors.shippingName = 'Enter the name of the person receiving the package.';
  const mobile = normalizePhilippineMobile(form.shippingMobile);
  if (!mobile) errors.shippingMobile = 'Enter a Philippine mobile number, such as 0917 123 4567.';
  if (!form.shippingStreet) errors.shippingStreet = 'Enter the house number and street.';
  if (!form.shippingBarangay) errors.shippingBarangay = 'Enter the barangay.';
  if (!form.shippingCity) errors.shippingCity = 'Enter the city or municipality.';
  if (!form.shippingProvince) errors.shippingProvince = 'Enter the province, or Metro Manila.';
  if (!/^\d{4}$/.test(form.shippingPostalCode || '')) errors.shippingPostalCode = 'Enter a 4-digit Philippine postal code.';

  return {
    errors,
    details: {
      rule: option.shippingRule,
      shirtSize: sizes.length ? form.shirtSize : '',
      recipientName: form.shippingName,
      mobile,
      street: form.shippingStreet,
      barangay: form.shippingBarangay,
      city: form.shippingCity,
      province: form.shippingProvince,
      postalCode: form.shippingPostalCode,
      country: 'PH'
    }
  };
}

/**
 * Measurements for the sizes these packages offer, in the order offered. Empty unless every
 * size has both numbers, so runners never choose from a partial chart.
 */
function getShirtSizeChart(event, packages = []) {
  const sizes = Array.from(new Set((packages || []).flatMap((item) => Array.from(item.shirtSizes || []))));
  const rowsBySize = new Map((event?.shirtSizeChart || []).map((row) => [row.size, row]));
  const rows = sizes.map((size) => ({
    size,
    chestInches: Number(rowsBySize.get(size)?.chestInches),
    lengthInches: Number(rowsBySize.get(size)?.lengthInches)
  }));
  return rows.every((row) => row.chestInches > 0 && row.lengthInches > 0) ? rows : [];
}

/**
 * Whether a paid package can be sent. Payment and shipping stay separate: this reads the
 * payment status and never changes it. A runner who does not finish still receives a
 * package once the final deadline has passed. The event decides what it holds: for 2027k it
 * is the participant shirt, never the finisher items.
 */
function getPackageShippingState({ registration, event, isFinished = false, now = new Date() }) {
  const shipping = registration?.packageShipping || {};
  if (!isShippedPackage({ shippingRule: shipping.rule })) return 'none';
  if (shipping.shippedAt) return 'shipped';
  if (['cancelled', 'refunded'].includes(String(registration.status || ''))) return 'stopped';
  if (registration.paymentStatus !== 'paid') return 'awaiting_payment';
  if (shipping.rule === SHIPPING_RULES.WHEN_READY || isFinished) return 'ready';
  const deadline = new Date(event?.finalSubmissionDeadlineAt || event?.eventEndAt || NaN);
  return now.getTime() > deadline.getTime() ? 'ready' : 'awaiting_finish';
}

/** The event editor does not show these settings, so saving there must not erase them. */
function keepPackageShippingSettings(nextPackages = [], previousPackages = []) {
  const previousById = new Map((previousPackages || []).map((item) => [String(item.packageId || ''), item]));
  return nextPackages.map((item) => {
    const previous = previousById.get(String(item.packageId || ''));
    if (!previous || !item.packageId) return item;
    return {
      ...item,
      isEnabled: previous.isEnabled !== false,
      shirtSizes: Array.from(previous.shirtSizes || []),
      shippingRule: previous.shippingRule || ''
    };
  });
}

module.exports = {
  SHIPPING_RULES,
  SHIPPING_LABELS,
  isShippedPackage,
  getSellablePackages,
  isMerchOrdered,
  getChosenPackageId,
  readShippingForm,
  validatePackageShipping,
  getShirtSizeChart,
  getPackageShippingState,
  keepPackageShippingSettings
};
