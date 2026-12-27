'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { getMerchSalesSetup } = require('../src/utils/merch-options');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const NOW = new Date('2027-01-05T00:00:00Z');
const period = (amount) => [{ code: 'regular', label: 'Regular', startAt: new Date('2026-01-01'), endAt: new Date('2028-01-01'), amount }];

function buildEvent(overrides = {}) {
  return {
    _id: 'event-1', title: '2027k', status: 'published', eventEndAt: new Date('2027-12-31'),
    feeMode: 'paid', feeCurrency: 'PHP', pricingMode: 'package_period', merchOffersEnabled: false,
    paymentMethods: [{ code: 'gcash', isEnabled: true }],
    registrationPackages: [
      { packageId: 'entry', name: 'Participation', pricingPeriods: period(0) },
      { packageId: 'shirt', name: 'Participant shirt', shippingRule: 'when_ready', pricingPeriods: period(599) }
    ],
    ...overrides
  };
}

function renderCard(event, { canSwitch = true } = {}) {
  return ejs.render(read('src/views/organizer/partials/merch-sales-card.ejs'), {
    merchSales: getMerchSalesSetup(event, NOW), event, canSwitch, canEdit: true, csrfToken: 'csrf'
  });
}

test('merch setup lists only packages with physical items, with the price in effect', () => {
  const setup = getMerchSalesSetup(buildEvent(), NOW);
  assert.deepEqual(setup.items, [{ name: 'Participant shirt', priceLabel: 'PHP 599.00' }]);
  assert.deepEqual([setup.statusLabel, setup.missing], ['Not on sale', []]);
});

test('an event without merch packages has no merch sales card', () => {
  assert.equal(getMerchSalesSetup(buildEvent({ feeMode: 'free' }), NOW), null);
  assert.equal(getMerchSalesSetup(buildEvent({ registrationPackages: [{ name: 'Entry', pricingPeriods: period(0) }] }), NOW), null);
});

test('the status says whether runners can really order', () => {
  const label = (overrides) => getMerchSalesSetup(buildEvent({ merchOffersEnabled: true, ...overrides }), NOW).statusLabel;
  assert.equal(label({}), 'On sale');
  assert.equal(label({ status: 'draft' }), 'Waiting');
  assert.equal(label({ eventEndAt: new Date('2027-01-01') }), 'Ended');
});

test('starting asks for confirmation and stopping does not', () => {
  const start = renderCard(buildEvent());
  assert.match(start, /data-high-risk-confirm/);
  assert.match(start, /name="mode" value="on"/);
  assert.match(start, /name="returnTo" value="event-detail"/);
  const stop = renderCard(buildEvent({ merchOffersEnabled: true }));
  assert.doesNotMatch(stop, /data-high-risk-confirm/);
  assert.match(stop, /name="mode" value="off"/);
});

test('missing payment details are explained and hide the start button', () => {
  const html = renderCard(buildEvent({ paymentMethods: [] }));
  assert.match(html, /Add the payment details first/);
  assert.match(html, /edit#payment-setup-step/);
  assert.doesNotMatch(html, /<form/);
  assert.equal(getMerchSalesSetup(buildEvent({ paymentMethods: [], paymentQrImageUrl: 'https://example.com/qr.png' }), NOW).missing.length, 0);
});

test('a co-organizer sees the status without the switch', () => {
  const html = renderCard(buildEvent(), { canSwitch: false });
  assert.match(html, /Only the primary organizer/);
  assert.doesNotMatch(html, /<form/);
});

test('payment review links to the switch instead of holding it', () => {
  const view = read('src/views/organizer/payment-proof-review.ejs');
  assert.doesNotMatch(view, /\/merch-offers"/);
  assert.match(view, /#merch-sales">Manage merch sales/);
});
