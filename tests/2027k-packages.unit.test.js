'use strict';

const path = require('node:path');
const ejs = require('ejs');
const test = require('node:test');
const assert = require('node:assert/strict');
const Event = require('../src/models/Event');
const { MERCHANDISE_PHOTOS, build2027kChallengeEventPayload, build2027kPackages } = require('../src/content/events/2027k-hellorun-challenge');
const { SHIRT_SIZES, SHIRT_SIZE_CHART } = require('../src/content/shirt-sizes');
const { planPackages, assertExpected } = require('../src/scripts/set-2027k-packages');
const { getRegistrationPackageOptions, resolveRegistrationPrice } = require('../src/services/registration-price.service');
const { buildPublicEventView } = require('../src/utils/event-public-view');

const DECEMBER = new Date('2026-12-26T00:00:00Z');
const LAST_FREE = new Date('2027-01-31T23:59:59.999+08:00');
const FEE_START = new Date('2027-02-01T00:00:00+08:00');
const base = build2027kChallengeEventPayload({
  organizerId: '6b03f0e6828e10075486eb8a', referenceCode: 'HR-TEST', registrationOpenAt: new Date('2026-11-23T07:53:10Z')
});
const loaded = (options, change = {}) => {
  const event = new Event(base);
  event.set({ ...planPackages(event, options).next, ...change });
  return event.toObject();
};
const names = (event) => getRegistrationPackageOptions(event).map((item) => item.name);
const price = (event, registrationPackageId, now) => resolveRegistrationPrice(event, { registrationPackageId, raceDistance: '2027K' }, { now });

test('loading the packages sells nothing until the owner starts merch sales', () => {
  const off = loaded();
  assert.deepEqual(names(off), ['Participation']);
  for (const id of ['2027k-challenger-shirt', '2027k-medal', '2027k-medal-shirt']) assert.equal(price(off, id, DECEMBER).ok, false);

  const on = loaded({}, { merchOffersEnabled: true });
  assert.deepEqual(names(on), ['Participation', 'Participant shirt', 'Medal', 'Medal + finisher shirt']);
  assert.deepEqual(build2027kPackages().map((item) => price(on, item.packageId, FEE_START).amount), [0, 599, 599, 1099]);
  const options = getRegistrationPackageOptions(on);
  assert.deepEqual(options.map((item) => [item.shippingRule, item.shirtSizes.length]), [
    ['', 0], ['when_ready', 5], ['after_finish_or_deadline', 5], ['after_finish_or_deadline', 5]
  ]);
});

test('the order form tells medal buyers what they receive if they do not finish', async () => {
  const packages = getRegistrationPackageOptions(loaded({}, { merchOffersEnabled: true }))
    .map((item) => ({ ...item, isShipped: Boolean(item.shippingRule), isAvailableNow: true }));
  const file = path.join(__dirname, '../src/views/partials/event-register-packages.ejs');
  const html = await ejs.renderFile(file, { packages, formData: {}, errors: {}, isClosed: false });
  const cards = html.split('<label class="registration-choice-card').slice(1);
  assert.deepEqual(cards.map((card) => /you receive the participant shirt instead/.test(card)), [false, false, true, true]);
});

test('entry stays free unless the fee is loaded, and the fee starts on February 1 in Manila', () => {
  const entry = (event, now) => price(event, '2027k-participation', now).amount;
  assert.equal(entry(loaded(), new Date('2027-11-30T15:59:59Z')), 0);
  const withFee = loaded({ withEntryFee: true });
  assert.equal(entry(withFee, LAST_FREE), 0);
  assert.equal(entry(withFee, FEE_START), 250);
});

test('the public page says free while entry is free, with merch off or on', () => {
  for (const merchOffersEnabled of [false, true]) {
    const view = buildPublicEventView(loaded({ withEntryFee: true }, { merchOffersEnabled }), { now: DECEMBER });
    assert.equal(view.primaryCta.label, 'Register for free');
    assert.equal(view.pricing.amountLabel, 'Free');
    assert.match(view.digitalRewardsLabel, /^Free digital/);
    assert.deepEqual([view.pricingOptions, view.packageOptions], [[], []]);
    assert.ok(view.participantEssentials.some((item) => item.value === 'Free'));
    assert.equal(view.merchandiseOffer.availabilityLabel, merchOffersEnabled ? 'Available now' : 'Coming soon');
    assert.equal(view.merchandiseOffer.items.length, 3);
    assert.equal(/cannot order yet/.test(view.merchandiseOffer.note), !merchOffersEnabled);
  }
  const paid = buildPublicEventView(loaded({ withEntryFee: true }), { now: FEE_START });
  assert.equal(paid.primaryCta.label, 'Register Now');
  assert.match(paid.pricing.amountLabel, /250/);
  assert.doesNotMatch(paid.digitalRewardsLabel, /Free/);
});

test('a paid event without shipped packages keeps its packages and prices', () => {
  const event = loaded({}, {
    finisherMerchandise: undefined,
    registrationPackages: [{ packageId: 'kit', name: 'Race kit', pricingPeriods: [{ startAt: DECEMBER, endAt: FEE_START, amount: 500 }] }]
  });
  const view = buildPublicEventView(event, { now: DECEMBER });
  assert.equal(view.primaryCta.label, 'Register Now');
  assert.deepEqual([view.packageOptions.length, view.pricingOptions.length], [1, 1]);
});

test('each merch package uses its published photo, and participation has none', () => {
  const imageItems = MERCHANDISE_PHOTOS.map(({ packageId, alt }) => ({ url: `https://cdn.example.com/${packageId}.webp`, alt }));
  const { next } = planPackages(new Event({ ...base, finisherMerchandise: { imageItems } }));
  assert.deepEqual(next.registrationPackages.map((item) => item.imageUrl), [
    '', ...next.registrationPackages.slice(1).map((item) => `https://cdn.example.com/${item.packageId}.webp`)
  ]);
  const offered = getRegistrationPackageOptions({ ...next, merchOffersEnabled: true });
  assert.deepEqual(offered.map((item) => item.imageUrl), next.registrationPackages.map((item) => item.imageUrl), 'the form shows them');
});

test('new merch artwork replaces an earlier merch photo but not one from the event editor', () => {
  const folder = 'https://cdn.example.com/event-branding';
  const imageItems = MERCHANDISE_PHOTOS.map(({ packageId, alt }) => ({ url: `${folder}/merchandise/new-${packageId}.webp`, alt }));
  const event = new Event({ ...base, finisherMerchandise: { imageItems } });
  event.set(planPackages(event).next);
  const find = (source, id) => source.registrationPackages.find((item) => item.packageId === id);
  find(event, '2027k-medal').imageUrl = `${folder}/merchandise/old.webp`;
  find(event, '2027k-medal-shirt').imageUrl = `${folder}/package/editor.webp`;
  const { next } = planPackages(event);
  assert.equal(find(next, '2027k-medal').imageUrl, `${folder}/merchandise/new-2027k-medal.webp`);
  assert.equal(find(next, '2027k-medal-shirt').imageUrl, `${folder}/package/editor.webp`);

  event.finisherMerchandise.imageItems = [];
  assert.equal(find(planPackages(event).next, '2027k-medal').imageUrl, `${folder}/merchandise/old.webp`, 'a photo is never blanked');
});

test('the loader spots changes, refuses a stale fingerprint, and restores', () => {
  const event = new Event(base);
  const plan = planPackages(event);
  assert.equal(plan.hasChanges, true);
  assert.equal('merchOffersEnabled' in plan.next, false);
  assert.doesNotThrow(() => assertExpected(plan.fingerprint, plan.fingerprint));
  assert.throws(() => assertExpected(plan.fingerprint, ''), /do not match/);

  event.set(plan.next);
  event.registrationPackages[1].imageUrl = 'https://cdn.example.com/shirt.webp';
  const again = planPackages(event);
  assert.equal(again.hasChanges, false, 'a second run changes nothing and keeps the photo');
  assert.throws(() => assertExpected(again.fingerprint, plan.fingerprint), /do not match/);

  const restored = planPackages(event, { backup: plan.current }).next;
  assert.deepEqual([restored.feeMode, restored.pricingMode, restored.registrationPackages.length], ['free', 'free', 0]);
});

test('the size chart is complete, and loads and restores with the packages', () => {
  assert.deepEqual(SHIRT_SIZES, ['XS', 'S', 'M', 'L', 'XL']);
  assert.ok(SHIRT_SIZE_CHART.every((row) => row.chestInches > 0 && row.lengthInches > 0));

  const sizeChart = SHIRT_SIZES.map((size, index) => ({ size, chestInches: index + 1, lengthInches: index + 2 }));
  const event = new Event(base);
  const plan = planPackages(event, { sizeChart });
  assert.deepEqual(plan.next.shirtSizeChart, sizeChart);
  event.set(plan.next);
  assert.equal(planPackages(event, { sizeChart }).hasChanges, false);

  const { shirtSizeChart, ...olderBackup } = plan.current;
  assert.deepEqual(shirtSizeChart, []);
  for (const backup of [plan.current, olderBackup]) assert.deepEqual(planPackages(event, { backup }).next.shirtSizeChart, []);
});
