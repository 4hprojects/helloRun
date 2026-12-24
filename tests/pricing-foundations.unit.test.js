'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { resolveRegistrationPrice } = require('../src/services/registration-price.service');
const { getActivePricingPeriod } = require('../src/utils/pricing-period');
const { getInitialRegistrationPaymentStatus } = require('../src/utils/payment-workflow');

const FREE_UNTIL = '2027-01-31T15:59:00.000Z'; // 23:59 Manila, as the event builder stores it
const PAID_FROM = '2027-01-31T16:00:00.000Z'; // February 1, 00:00 Manila

function buildEvent(overrides = {}) {
  return {
    feeMode: 'paid',
    feeCurrency: 'PHP',
    pricingMode: 'package_period',
    registrationPackages: [{
      packageId: 'participation',
      name: 'Participation',
      pricingPeriods: [
        { label: 'Free entry', startAt: '2026-12-01T00:00:00.000Z', endAt: FREE_UNTIL, amount: 0 },
        { label: 'Regular', startAt: PAID_FROM, endAt: '2027-12-31T15:59:00.000Z', amount: 250 }
      ]
    }],
    ...overrides
  };
}
const choose = { registrationPackageId: 'participation' };
const priceAt = (iso, event = buildEvent()) => resolveRegistrationPrice(event, choose, { now: new Date(iso) });

test('entry is free through January 31 23:59:59 Manila and 250 from February 1 00:00:00', () => {
  assert.equal(priceAt('2027-01-31T23:58:59+08:00').amount, 0);
  assert.equal(priceAt('2027-01-31T23:59:59+08:00').amount, 0);
  assert.equal(priceAt('2027-01-31T23:59:59.999+08:00').amount, 0);
  assert.equal(priceAt('2027-02-01T00:00:00+08:00').amount, 250);
});

test('the cutoff does not depend on the server timezone', () => {
  const script = `
    const { getActivePricingPeriod } = require('./src/utils/pricing-period');
    const periods = ${JSON.stringify(buildEvent().registrationPackages[0].pricingPeriods)};
    console.log(['2027-01-31T15:59:59Z', '2027-01-31T16:00:00Z'].map((at) => getActivePricingPeriod(periods, new Date(at)).amount).join(','));
  `;
  for (const TZ of ['UTC', 'Asia/Manila', 'America/Los_Angeles', 'Pacific/Auckland']) {
    const output = execFileSync(process.execPath, ['-e', script], {
      cwd: path.resolve(__dirname, '..'), env: { ...process.env, TZ }, encoding: 'utf8'
    });
    assert.equal(output.trim(), '0,250', TZ);
  }
});

test('a period starting exactly when another ends takes over at that instant', () => {
  const periods = [
    { startAt: '2026-12-01T00:00:00Z', endAt: PAID_FROM, amount: 0 },
    { startAt: PAID_FROM, endAt: '2027-12-31T00:00:00Z', amount: 250 }
  ];
  assert.equal(getActivePricingPeriod(periods, new Date(PAID_FROM)).amount, 250);
});

test('only a rounding-sized gap is covered, never a real break or the final end', () => {
  const periods = [
    { startAt: '2027-01-01T00:00:00Z', endAt: '2027-01-10T00:00:00Z', amount: 1 },
    { startAt: '2027-01-12T00:00:00Z', endAt: '2027-01-20T00:00:00Z', amount: 2 }
  ];
  assert.equal(getActivePricingPeriod(periods, new Date('2027-01-10T00:00:30Z')), null);
  assert.equal(getActivePricingPeriod(periods, new Date('2027-01-20T00:00:30Z')), null);
});

test('an entered zero needs no receipt; a missing price never becomes free', () => {
  const event = buildEvent();
  assert.equal(getInitialRegistrationPaymentStatus(event, priceAt('2027-01-15T00:00:00Z')), 'paid');
  assert.equal(getInitialRegistrationPaymentStatus(event, priceAt('2027-02-15T00:00:00Z')), 'unpaid');
  assert.equal(getInitialRegistrationPaymentStatus(event, priceAt('2027-01-15T00:00:00Z'), 380), 'unpaid');

  const blank = buildEvent();
  blank.registrationPackages[0].pricingPeriods[0].amount = null;
  assert.equal(priceAt('2027-01-15T00:00:00Z', blank).ok, false);

  const unpriced = buildEvent({ pricingMode: 'distance_based', registrationPackages: [], distancePricing: [] });
  const fallback = resolveRegistrationPrice(unpriced, { raceDistance: '5K' });
  assert.equal(fallback.amount, 0);
  assert.equal(getInitialRegistrationPaymentStatus(unpriced, fallback), 'unpaid');
  assert.equal(getInitialRegistrationPaymentStatus({ feeMode: 'paid' }), 'unpaid');
  assert.equal(getInitialRegistrationPaymentStatus({ feeMode: 'free' }), 'paid');
});

test('a form opened before a price rise asks the runner to confirm the new price', () => {
  const { __testGetPriceChangeSinceFormOpened: getPriceChangeSinceFormOpened } = require('../src/controllers/page/registration.controller');
  const event = buildEvent();
  const before = String(Date.parse('2027-01-31T23:50:00+08:00'));
  const after = priceAt('2027-02-01T00:05:00+08:00');
  assert.match(getPriceChangeSinceFormOpened(event, choose, after, before), /It is now .*250/);
  assert.equal(getPriceChangeSinceFormOpened(event, choose, after, String(Date.parse('2027-02-01T00:01:00+08:00'))), '');
  assert.equal(getPriceChangeSinceFormOpened(event, choose, priceAt('2027-01-31T23:55:00+08:00'), before), '');
  assert.equal(getPriceChangeSinceFormOpened(event, choose, after, 'tampered'), '');

  const view = fs.readFileSync(path.resolve(__dirname, '../src/views/pages/event-register.ejs'), 'utf8');
  assert.match(view, /name="priceShownAt" value="<%= Date\.now\(\) %>"/);
});
