'use strict';

const { getCountryName, isValidCountryCode, normalizeCountryCode } = require('./country');

const DEFAULT_COUNTRY = 'PH';
// Matches the order snapshot limit in services/shop/order.service.js, which truncates
// anything longer. Validation refuses the address instead of losing part of it.
const MAX_FORMATTED_LENGTH = 500;
const PHONE_PATTERN = /^[\d\s\-()+]{7,25}$/;
const PH_POSTAL_CODE_PATTERN = /^\d{4}$/;

// Single source for field names and limits: the schema, validation and form partial use it.
const SHIPPING_ADDRESS_LIMITS = Object.freeze({
  recipientName: 100,
  phone: 25,
  addressLine: 120,
  barangay: 60,
  city: 60,
  province: 60,
  postalCode: 12,
  country: 2
});
const SHIPPING_ADDRESS_FIELDS = Object.freeze(Object.keys(SHIPPING_ADDRESS_LIMITS));

const FIELD_LABELS = Object.freeze({
  recipientName: 'Recipient name',
  phone: 'Phone number',
  addressLine: 'Address',
  barangay: 'Barangay',
  city: 'City or municipality',
  province: 'Province or state',
  postalCode: 'Postal code',
  country: 'Country'
});

const REQUIRED_MESSAGES = Object.freeze({
  recipientName: 'Enter the recipient name.',
  phone: 'Enter a phone number for the courier.',
  addressLine: 'Enter the house or unit number and street.',
  barangay: 'Enter the barangay.',
  city: 'Enter the city or municipality.',
  province: 'Enter the province.',
  postalCode: 'Enter the postal code.',
  country: 'Select a country.'
});
const ALWAYS_REQUIRED = Object.freeze(['recipientName', 'phone', 'addressLine', 'city', 'country']);
const PH_REQUIRED = Object.freeze(['barangay', 'province', 'postalCode']);

function cleanText(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function normalizeShippingAddress(input) {
  const source = input && typeof input === 'object' ? input : {};
  const address = {};
  for (const field of SHIPPING_ADDRESS_FIELDS) address[field] = cleanText(source[field]);
  address.country = normalizeCountryCode(address.country);
  return address;
}

function validateShippingAddress(input) {
  const address = normalizeShippingAddress(input);
  const errors = {};
  const required = address.country === 'PH' ? [...ALWAYS_REQUIRED, ...PH_REQUIRED] : ALWAYS_REQUIRED;

  for (const field of SHIPPING_ADDRESS_FIELDS) {
    if (!address[field]) {
      if (required.includes(field)) errors[field] = REQUIRED_MESSAGES[field];
    } else if (field !== 'country' && address[field].length > SHIPPING_ADDRESS_LIMITS[field]) {
      errors[field] = `${FIELD_LABELS[field]} must be ${SHIPPING_ADDRESS_LIMITS[field]} characters or fewer.`;
    }
  }

  if (address.country && !isValidCountryCode(address.country)) errors.country = 'Select a valid country.';
  if (address.phone && !errors.phone && !PHONE_PATTERN.test(address.phone)) errors.phone = 'Enter a valid phone number.';
  if (address.country === 'PH' && address.postalCode && !PH_POSTAL_CODE_PATTERN.test(address.postalCode)) {
    errors.postalCode = 'Enter a 4-digit Philippine postal code.';
  }
  if (!Object.keys(errors).length && formatShippingAddress(address).length > MAX_FORMATTED_LENGTH) {
    errors.addressLine = `The full address must be ${MAX_FORMATTED_LENGTH} characters or fewer. Shorten it and try again.`;
  }

  return errors;
}

// Postal lines only, without recipient or phone, for displays that show those separately.
function getPostalLines(input) {
  const address = normalizeShippingAddress(input);
  return [
    address.addressLine,
    [address.barangay, address.city].filter(Boolean).join(', '),
    [address.province, address.postalCode].filter(Boolean).join(' '),
    address.country ? getCountryName(address.country) : ''
  ].filter(Boolean);
}

function formatShippingAddress(input) {
  const address = normalizeShippingAddress(input);
  return [address.recipientName, address.phone, ...getPostalLines(address)].filter(Boolean).join('\n');
}

function hasShippingAddress(user) {
  return Boolean(user?.shippingAddress?.addressLine);
}

// Suggestions for an empty form. They never count as a saved address.
function getShippingAddressFormDefaults(user) {
  if (hasShippingAddress(user)) return normalizeShippingAddress(user.shippingAddress);
  const country = normalizeCountryCode(user?.country);
  return normalizeShippingAddress({
    recipientName: [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    phone: user?.mobile,
    country: isValidCountryCode(country) ? country : DEFAULT_COUNTRY
  });
}

module.exports = {
  MAX_FORMATTED_LENGTH,
  SHIPPING_ADDRESS_FIELDS,
  SHIPPING_ADDRESS_LIMITS,
  normalizeShippingAddress,
  validateShippingAddress,
  getPostalLines,
  formatShippingAddress,
  hasShippingAddress,
  getShippingAddressFormDefaults
};
