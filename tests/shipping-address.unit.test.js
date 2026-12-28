'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');
const fs = require('node:fs');
const { shippingAddressSchema } = require('../src/models/shipping-address.schema');
const { getCountries } = require('../src/utils/country');
const {
  SHIPPING_ADDRESS_FIELDS, SHIPPING_ADDRESS_LIMITS, MAX_FORMATTED_LENGTH,
  normalizeShippingAddress, validateShippingAddress, formatShippingAddress,
  hasShippingAddress, getShippingAddressFormDefaults
} = require('../src/utils/shipping-address');

const root = path.join(__dirname, '..');
const partial = path.join(root, 'src/views/partials/shipping-address-fields.ejs');
const PH = {
  recipientName: 'Ana Cruz', phone: '0917 123 4567', addressLine: '12 Mabini St', barangay: 'San Roque',
  city: 'Baguio', province: 'Benguet', postalCode: '2600', country: 'PH'
};

test('normalization keeps known text fields only and collapses whitespace', () => {
  const result = normalizeShippingAddress({ ...PH, recipientName: '  Ana\n Cruz ', city: { $ne: '' }, postalCode: 2600, country: 'philippines', role: 'admin' });
  assert.deepEqual(Object.keys(result), [...SHIPPING_ADDRESS_FIELDS]);
  assert.equal(result.recipientName, 'Ana Cruz');
  assert.equal(result.city, '');
  assert.equal(result.postalCode, '2600');
  assert.equal(result.country, 'PH');
  for (const input of [undefined, null, 'text', []]) assert.equal(normalizeShippingAddress(input).addressLine, '');
});

test('Philippine addresses need barangay, province and a 4-digit postal code', () => {
  assert.deepEqual(validateShippingAddress(PH), {});
  assert.deepEqual(Object.keys(validateShippingAddress({ ...PH, barangay: '', province: '', postalCode: '' })), ['barangay', 'province', 'postalCode']);
  assert.match(validateShippingAddress({ ...PH, postalCode: '26000' }).postalCode, /4-digit/);
});

test('other countries relax the Philippine-only fields but keep the core ones', () => {
  assert.deepEqual(validateShippingAddress({ ...PH, country: 'SG', barangay: '', province: '', postalCode: '' }), {});
  assert.deepEqual(Object.keys(validateShippingAddress({ country: 'SG' })), ['recipientName', 'phone', 'addressLine', 'city']);
  assert.ok(validateShippingAddress({ ...PH, country: 'Nowhere' }).country);
  assert.ok(validateShippingAddress({}).country);
});

test('phone format and field lengths are enforced', () => {
  assert.ok(validateShippingAddress({ ...PH, phone: 'call me' }).phone);
  assert.match(validateShippingAddress({ ...PH, addressLine: 'x'.repeat(121) }).addressLine, /120 characters/);
});

test('any valid address fits the order snapshot without truncation', () => {
  const longest = Object.fromEntries(SHIPPING_ADDRESS_FIELDS.map((field) => [field, 'x'.repeat(SHIPPING_ADDRESS_LIMITS[field])]));
  for (const { code } of getCountries()) {
    const address = { ...longest, phone: '1'.repeat(25), postalCode: code === 'PH' ? '2600' : '1'.repeat(12), country: code };
    const tooLong = formatShippingAddress(address).length > MAX_FORMATTED_LENGTH;
    assert.equal(Object.keys(validateShippingAddress(address)).length > 0, tooLong, code);
  }
});

test('formatting skips blank parts', () => {
  assert.equal(formatShippingAddress(PH), 'Ana Cruz\n0917 123 4567\n12 Mabini St\nSan Roque, Baguio\nBenguet 2600\nPhilippines');
  assert.equal(formatShippingAddress({ ...PH, country: 'SG', barangay: '', province: '', postalCode: '' }), 'Ana Cruz\n0917 123 4567\n12 Mabini St\nBaguio\nSingapore');
});

test('form defaults are suggestions, not a saved address', () => {
  const user = { firstName: 'Ana', lastName: 'Cruz', mobile: '09171234567', country: '', shippingAddress: null };
  assert.equal(hasShippingAddress(user), false);
  const defaults = getShippingAddressFormDefaults(user);
  assert.equal(defaults.recipientName, 'Ana Cruz');
  assert.equal(defaults.phone, '09171234567');
  assert.equal(defaults.country, 'PH');
  assert.equal(defaults.addressLine, '');
  assert.equal(getShippingAddressFormDefaults({ ...user, shippingAddress: { ...PH, city: 'Manila' } }).city, 'Manila');
  assert.equal(getShippingAddressFormDefaults(null).country, 'PH');
});

test('schema and form partial use the shared limits, and values are escaped', async () => {
  const html = await ejs.renderFile(partial, {
    address: { ...PH, recipientName: '"><img src=x onerror=alert(1)>' },
    errors: { city: '<b>bad</b>' }, countries: getCountries(), idPrefix: 't'
  });
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('<b>bad'));
  const document = new Window().document;
  document.body.innerHTML = html;
  for (const field of SHIPPING_ADDRESS_FIELDS) {
    assert.equal(shippingAddressSchema.path(field).options.maxlength, SHIPPING_ADDRESS_LIMITS[field]);
    const input = document.querySelector(`[name="${field}"]`);
    assert.ok(input, field);
    if (field !== 'country') assert.equal(Number(input.getAttribute('maxlength')), SHIPPING_ADDRESS_LIMITS[field], field);
  }
  assert.equal(document.querySelector('[name="city"]').getAttribute('aria-describedby'), 't-city-error');
  assert.deepEqual([...document.querySelectorAll('option[selected]')].map((option) => option.value), ['PH']);
});

test('changing the country switches the Philippine-only requirements', async () => {
  const window = new Window({ settings: { enableJavaScriptEvaluation: true, suppressInsecureJavaScriptEnvironmentWarning: true } });
  const { document } = window;
  document.body.innerHTML = `<form>${await ejs.renderFile(partial, { address: PH, countries: getCountries() })}</form>`;
  new Function('window', 'document', fs.readFileSync(path.join(root, 'src/public/js/shipping-address-fields.js'), 'utf8'))(window, document);
  if (document.readyState === 'loading') document.dispatchEvent(new window.Event('DOMContentLoaded'));
  const country = document.querySelector('[name="country"]');
  // happy-dom ignores the selected attribute in parsed markup, so choose the value directly.
  country.value = 'PH';
  country.dispatchEvent(new window.Event('change'));
  const barangay = document.querySelector('[name="barangay"]');
  assert.equal(barangay.required, true);
  country.value = 'SG';
  country.dispatchEvent(new window.Event('change'));
  assert.equal(barangay.required, false);
  assert.equal(document.querySelector('[data-shipping-optional]').hidden, false);
});
