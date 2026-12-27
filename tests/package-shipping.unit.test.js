'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');
const {
  readShippingForm,
  validatePackageShipping,
  getShirtSizeChart,
  getPackageShippingState,
  keepPackageShippingSettings
} = require('../src/utils/package-shipping');
const { resolveRegistrationPrice, getRegistrationPackageOptions } = require('../src/services/registration-price.service');
const Event = require('../src/models/Event');

const bundle = { shippingRule: 'after_finish_or_deadline', shirtSizes: ['S', 'M'] };
const body = {
  packageShirtSize: 'm',
  shippingName: ' Juan  Dela Cruz ',
  shippingMobile: '0917 123 4567',
  shippingStreet: '1 Sample St',
  shippingBarangay: 'Poblacion',
  shippingCity: 'Baguio',
  shippingProvince: 'Benguet',
  shippingPostalCode: '2600'
};

test('a shipped package needs an offered size and a complete Philippine address', () => {
  const valid = validatePackageShipping(bundle, readShippingForm(body));
  assert.deepEqual(valid.errors, {});
  assert.deepEqual(valid.details, {
    rule: 'after_finish_or_deadline', shirtSize: 'M', recipientName: 'Juan Dela Cruz', mobile: '+639171234567',
    street: '1 Sample St', barangay: 'Poblacion', city: 'Baguio', province: 'Benguet', postalCode: '2600', country: 'PH'
  });

  const empty = validatePackageShipping(bundle, readShippingForm({}));
  assert.deepEqual(Object.keys(empty.errors).sort(), Object.keys(body).sort());

  const invalid = (change) => Object.keys(validatePackageShipping(bundle, readShippingForm({ ...body, ...change })).errors);
  assert.deepEqual(invalid({ packageShirtSize: 'XL' }), ['packageShirtSize']);
  assert.deepEqual(invalid({ shippingMobile: '+1 202 555 0100' }), ['shippingMobile']);
  assert.deepEqual(invalid({ shippingPostalCode: '94107' }), ['shippingPostalCode']);
});

test('a package without physical items stores no size or address', () => {
  assert.deepEqual(validatePackageShipping({ shirtSizes: [] }, readShippingForm(body)), { errors: {}, details: null });
  assert.deepEqual(validatePackageShipping(null, readShippingForm(body)), { errors: {}, details: null });
});

test('shipping waits for payment, then for a finish or the final deadline', () => {
  const deadline = new Date('2028-01-14T15:59:59.000Z');
  const event = { finalSubmissionDeadlineAt: deadline };
  const registration = { status: 'confirmed', paymentStatus: 'paid', packageShipping: { rule: 'after_finish_or_deadline' } };
  const state = (change = {}, options = {}) => getPackageShippingState({
    registration: { ...registration, ...change }, event, now: new Date('2027-06-01T00:00:00Z'), ...options
  });

  assert.equal(state(), 'awaiting_finish');
  assert.equal(state({}, { isFinished: true }), 'ready');
  assert.equal(state({}, { now: deadline }), 'awaiting_finish');
  assert.equal(state({}, { now: new Date(deadline.getTime() + 1) }), 'ready');
  assert.equal(state({}, { event: {}, now: new Date('2030-01-01') }), 'awaiting_finish');
  assert.equal(state({ paymentStatus: 'proof_submitted' }, { isFinished: true }), 'awaiting_payment');
  assert.equal(state({ status: 'cancelled' }, { isFinished: true }), 'stopped');
  assert.equal(state({ packageShipping: { rule: 'when_ready' } }), 'ready');
  assert.equal(state({ packageShipping: { rule: 'when_ready', shippedAt: new Date() } }), 'shipped');
  assert.equal(state({ packageShipping: undefined }), 'none');
});

const period = (startAt, endAt, amount) => ({ label: 'Entry', code: 'custom', startAt: new Date(startAt), endAt: new Date(endAt), amount });
const event2027 = {
  merchOffersEnabled: true, feeMode: 'paid', pricingMode: 'package_period', feeCurrency: 'PHP',
  registrationPackages: [
    { packageId: 'entry', name: 'Participation', pricingPeriods: [
      period('2026-12-01T00:00:00+08:00', '2027-01-31T23:59:59.999+08:00', 0),
      period('2027-02-01T00:00:00+08:00', '2027-12-31T23:59:59.999+08:00', 250)
    ] },
    { packageId: 'bundle', name: 'Medal + shirt', ...bundle, pricingPeriods: [period('2026-12-01T00:00:00+08:00', '2027-12-31T23:59:59.999+08:00', 1099)] },
    { packageId: 'off', name: 'Not ready', isEnabled: false, pricingPeriods: [period('2026-12-01', '2027-12-31', 599)] }
  ]
};

test('the server sets every package price and refuses a disabled or unknown package', () => {
  const price = (registrationPackageId, now, extra = {}) => resolveRegistrationPrice(event2027, { registrationPackageId, ...extra }, { now: new Date(now) });
  assert.equal(price('entry', '2027-01-31T23:59:59+08:00').amount, 0);
  assert.equal(price('entry', '2027-02-01T00:00:00+08:00').amount, 250);
  assert.equal(price('bundle', '2027-02-01T00:00:00+08:00', { amount: 1, total: 1 }).amount, 1099);
  assert.equal(price('off', '2027-01-10').ok, false);
  assert.equal(price('missing', '2027-01-10').ok, false);
  assert.deepEqual(getRegistrationPackageOptions(event2027).map((item) => item.id), ['entry', 'bundle']);
});

test('saving in the event editor keeps settings the editor does not show', () => {
  const previous = [{ packageId: 'bundle', isEnabled: false, shirtSizes: ['S'], shippingRule: 'when_ready' }];
  const [kept, added] = keepPackageShippingSettings([{ packageId: 'bundle', name: 'New name' }, { packageId: 'new', name: 'New' }], previous);
  assert.deepEqual(kept, { packageId: 'bundle', name: 'New name', isEnabled: false, shirtSizes: ['S'], shippingRule: 'when_ready' });
  assert.deepEqual(added, { packageId: 'new', name: 'New' });
});

test('packages stay off for shipping by default, and payment methods are never loaded by default', () => {
  const event = new Event({ registrationPackages: [{ packageId: 'a', name: 'A' }] });
  assert.equal(event.registrationPackages[0].shippingRule, '');
  assert.equal(event.registrationPackages[0].isEnabled, true);
  assert.equal(event.paymentMethods, undefined);
  assert.equal(Event.schema.path('paymentMethods').options.select, false);
});

test('the browser address checks list the same fields as the server', () => {
  const source = readFileSync(path.join(__dirname, '../src/public/js/event-register.js'), 'utf8');
  const fields = vm.runInNewContext(`${/const SHIPPING_FIELDS = (\[[\s\S]*?\n {2}\]);/.exec(source)[1]}`);
  const names = Array.from(fields, ([name]) => name);
  assert.deepEqual(['packageShirtSize', ...names].sort(), Object.keys(body).sort());
});

test('the size chart follows the offered sizes and is empty unless every size is measured', () => {
  const packages = [{ shirtSizes: [] }, { shirtSizes: ['S', 'M'] }, { shirtSizes: ['S', 'M'] }];
  const small = { size: 'S', chestInches: 1, lengthInches: 2 };
  const medium = { size: 'M', chestInches: 3, lengthInches: 4.5 };
  const chart = (shirtSizeChart, options = packages) => getShirtSizeChart(new Event({ shirtSizeChart }), options);
  assert.deepEqual(chart([medium, small, { ...medium, size: 'XL' }]), [small, medium]);
  for (const rows of [[], [small], [small, { ...medium, chestInches: 0 }], [small, { size: 'M', chestInches: 3 }]]) {
    assert.deepEqual(chart(rows), []);
  }
  assert.deepEqual(chart([small, medium], [{ shirtSizes: [] }]), []);
  assert.deepEqual(getShirtSizeChart({}, packages), [], 'events saved before the field existed');
});

test('the form shows the size chart only when it has rows', async () => {
  const render = (shirtSizeChart) => ejs.renderFile(path.join(__dirname, '../src/views/partials/event-register-packages.ejs'), {
    packages: [{ id: 'shirt', name: 'Shirt', isShipped: true, isAvailableNow: true, shirtSizes: ['S'] }],
    formData: { registrationPackageId: 'shirt' }, errors: {}, isClosed: false, shirtSizeChart
  });
  const shown = await render([{ size: 'S', chestInches: 1, lengthInches: 2.5 }]);
  assert.match(shown, /<summary>Size chart<\/summary>/);
  assert.match(shown, /<th scope="row">S<\/th><td>1 in \(2\.54 cm\)<\/td><td>2\.5 in \(6\.35 cm\)<\/td>/);
  for (const rows of [[], undefined]) assert.doesNotMatch(await render(rows), /Size chart/);
});
