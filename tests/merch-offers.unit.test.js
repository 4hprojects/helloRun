'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMerchOffer, sendMerchOffers } = require('../src/services/merch-offer.service');
const { getMerchStatus } = require('../src/services/package-upgrade.service');
const { buildRegistrationMessage, buildPaymentMessage } = require('../src/services/registration-email.service');
const {
  buildEventRegistrationConfirmationEmailHtml, buildMerchOfferEmailHtml, buildPaymentOrderEmailHtml, getPaymentOrderSubject
} = require('../src/services/email.service');
const { getMerchOptions } = require('../src/utils/merch-options');
const { ALLOWED_KEYS } = require('../src/utils/email-unsubscribe-token');
const { getDefaultCommunicationEvent } = require('../src/services/communication-events.registry');

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2027-02-10T04:00:00Z');
const daysAgo = (days) => new Date(NOW.getTime() - days * DAY);
const period = (amount) => [{ code: 'all', label: 'All', startAt: daysAgo(60), endAt: new Date('2027-12-31T00:00:00Z'), amount }];
const EVENT = {
  _id: 'event-1', title: 'Sample <Run>', slug: 'sample-run', status: 'published', feeMode: 'paid', feeCurrency: 'PHP',
  pricingMode: 'package_period', eventEndAt: new Date('2027-12-31T00:00:00Z'), merchOffersEnabled: true, merchOffersEnabledAt: daysAgo(10),
  registrationPackages: [
    { packageId: 'join', name: 'Participation', isEnabled: true, pricingPeriods: period(250) },
    { packageId: 'shirt', name: 'Challenger <shirt>', isEnabled: true, includedItems: ['Shirt'], shirtSizes: ['S', 'M'], shippingRule: 'when_ready', pricingPeriods: period(599), imageUrl: 'https://cdn.example.com/shirt.jpg' },
    { packageId: 'medal', name: 'Medal', isEnabled: true, includedItems: ['Medal'], shippingRule: 'after_finish_or_deadline', pricingPeriods: period(599) }
  ]
};
const USER = { _id: 'user-1', email: 'runner@example.com', firstName: 'Ana', emailVerified: true };
const registered = (change = {}) => ({
  _id: 'reg-1', eventId: 'event-1', userId: 'user-1', status: 'confirmed', paymentStatus: 'paid', paymentAmountDue: 0, paymentCurrency: 'PHP',
  confirmationCode: 'HR-ABC123', raceDistance: '10K', participationMode: 'virtual', participant: { firstName: 'Ana', email: 'runner@example.com' },
  packageShipping: { rule: '' }, registeredAt: daysAgo(4), pricingSnapshot: { amount: 0 }, addOns: [], addOnsSubtotal: 0, ...change
});

test('merch costs the package price less what the runner already paid', () => {
  const amounts = (registration) => getMerchOptions(EVENT, registration, NOW).map((option) => [option.id, option.amount]);
  assert.deepEqual(amounts(registered()), [['shirt', 599], ['medal', 599]]);
  assert.deepEqual(amounts(registered({ paymentAmountDue: 250 })), [['shirt', 349], ['medal', 349]]);
  assert.deepEqual(amounts(registered({ paymentAmountDue: 599 })), []);
});

test('an offer goes only to a runner who can buy and has not opted out', () => {
  const offer = (change = {}) => buildMerchOffer({ event: EVENT, registration: registered(), user: USER, now: NOW, ...change });
  assert.equal(offer().items.length, 2);
  const optedOut = (key) => ({ ...USER, notificationPreferences: { emailOptOut: [key] } });
  const none = [
    { user: null }, { user: optedOut('event.merch_offer') }, { user: optedOut('event.promotion') },
    { event: { ...EVENT, merchOffersEnabled: false } }, { event: { ...EVENT, status: 'closed' } }, { now: new Date('2028-01-01T00:00:00Z') },
    { registration: registered({ paymentStatus: 'unpaid' }) }, { registration: registered({ status: 'cancelled' }) },
    { registration: registered({ packageShipping: { rule: 'when_ready' } }) }
  ];
  none.forEach((change, index) => assert.equal(offer(change), null, `case ${index}`));
  assert.ok(new Set(ALLOWED_KEYS).has('event.merch_offer'));
  assert.equal(getDefaultCommunicationEvent('event.merch_offer').required, false);
});

test('the confirmation shows merch below the registration details, and only when it is sold', () => {
  const event = { ...EVENT, eventEndAt: new Date('2099-01-01T00:00:00Z'), registrationPackages: EVENT.registrationPackages.map((item) => ({ ...item, pricingPeriods: [{ ...item.pricingPeriods[0], startAt: new Date('2020-01-01T00:00:00Z'), endAt: new Date('2098-01-01T00:00:00Z') }] })) };
  const html = (target) => {
    const message = buildRegistrationMessage({ registration: registered(), event: target, user: USER });
    assert.equal(message.eventKey, 'registration.confirmed');
    return buildEventRegistrationConfirmationEmailHtml(message.payload.email);
  };
  const selling = html(event);
  assert.ok(selling.indexOf('HR-ABC123') < selling.indexOf('Optional merch'));
  assert.match(selling, /Challenger &lt;shirt&gt;<\/strong>: PHP 599\.00/);
  assert.match(selling, /\/my-registrations\/reg-1\/merch/);
  assert.match(selling, /Stop merch emails/);
  assert.doesNotMatch(html({ ...event, merchOffersEnabled: false }), /merch/i);
});

test('the offer email says when each item ships and how to stop, with no payment details', () => {
  const offer = buildMerchOffer({ event: EVENT, registration: registered(), user: USER, now: NOW });
  const html = buildMerchOfferEmailHtml({ firstName: '<b>Ana</b>', eventTitle: EVENT.title, offer });
  assert.match(html, /after your verified finish, or after the final submission deadline/i);
  assert.match(html, /shipping within the Philippines/);
  assert.match(html, /\/unsubscribe\?/);
  assert.match(html, /&lt;b&gt;Ana/);
  assert.doesNotMatch(html, /<b>Ana|Sample <Run>|javascript:/);
  assert.doesNotMatch(buildMerchOfferEmailHtml({ offer: { items: [{ name: 'x', imageUrl: 'javascript:alert(1)' }] } }), /javascript:/);
});

test('merch payment emails never say the registration is at risk', () => {
  const order = { ...registered(), _id: 'up-1', registrationId: 'reg-1', paymentStatus: 'unpaid', paymentAmountDue: 349, pricingSnapshot: { packageName: 'Medal', amount: 599 }, packageShipping: { rule: 'after_finish_or_deadline', street: '1 Private Street' } };
  const email = (kind) => buildPaymentMessage(kind, { registration: order, event: EVENT, user: USER }).payload.email;
  assert.match(email('instructions').paymentUrl, /\/my-registrations\/reg-1\/merch\/up-1\/payment$/);
  assert.equal(email('instructions').amountText, 'PHP 349.00');
  assert.match(getPaymentOrderSubject(email('instructions')), /^Your merch order is saved\. Pay PHP 349\.00/);
  assert.match(buildPaymentOrderEmailHtml(email('instructions')), /registration is already complete/);
  assert.match(buildPaymentOrderEmailHtml(email('closed')), /Your registration did not change/);
  assert.match(email('closed').registerUrl, /\/my-registrations\/reg-1\/merch$/);
  assert.doesNotMatch(buildPaymentOrderEmailHtml(email('instructions')), /Private Street|Your spot/);
});

function setup(registrations, { users = [USER], ordered = [], email = { status: 'sent' }, claimFails = false } = {}) {
  const claims = [];
  const sent = [];
  const filters = [];
  const deps = {
    findRegistrations: async (filter) => { filters.push(filter); return registrations; },
    findOffered: async () => claims.map((item) => item.registrationId),
    findOrdered: async () => ordered,
    findUsers: async () => users,
    claim: async (entry) => {
      if (claimFails) throw Object.assign(new Error('duplicate'), { code: 11000 });
      claims.push(entry); return { _id: entry.registrationId };
    },
    finish: async () => {},
    release: async (id) => { claims.splice(claims.findIndex((item) => item.registrationId === id), 1); },
    notify: async (key, payload) => { sent.push(payload.email.to); return { email }; },
    wait: async () => {}
  };
  const send = (options = {}) => sendMerchOffers({ event: EVENT, audience: 'new', now: NOW, ...options }, deps);
  return { claims, sent, filters, send };
}

test('the follow-up is sent once, three days after registering', async () => {
  const { claims, sent, filters, send } = setup([registered()]);
  assert.equal((await send({ dryRun: true })).ready, 1);
  assert.deepEqual([sent.length, claims.length], [0, 0]);
  assert.equal((await send()).sent, 1);
  assert.equal((await send()).alreadyOffered, 1);
  assert.equal(sent.length, 1);
  assert.deepEqual(filters[0].registeredAt, { $gte: EVENT.merchOffersEnabledAt, $lte: daysAgo(3) });
  await send({ audience: 'early', dryRun: true });
  assert.deepEqual(filters.at(-1).registeredAt, { $lt: EVENT.merchOffersEnabledAt });
});

test('buyers, unverified runners, and runners who opted out get no follow-up', async () => {
  const run = async (options, registration) => {
    const fixture = setup([registered(registration)], options);
    const counts = await fixture.send();
    assert.equal(fixture.sent.length, 0);
    return counts;
  };
  assert.equal((await run({ ordered: ['reg-1'] })).alreadyOrdered, 1);
  assert.equal((await run({}, { packageShipping: { rule: 'when_ready' } })).alreadyOrdered, 1);
  assert.equal((await run({ users: [{ ...USER, emailVerified: false }] })).unverified, 1);
  assert.equal((await run({ users: [{ ...USER, notificationPreferences: { emailOptOut: ['event.promotion'] } }] })).optedOut, 1);
  assert.equal((await run({ claimFails: true })).sent, 0);
});

test('the daily email limit stops the batch and keeps the offer for later', async () => {
  const two = [registered(), registered({ _id: 'reg-2' })];
  const { claims, sent, send } = setup(two, { email: { status: 'skipped', skipped: true, reason: 'daily_limit' } });
  const counts = await send();
  assert.deepEqual([counts.sent, counts.stoppedBy, sent.length, claims.length], [0, 'daily_limit', 1, 0]);
});

test('a runner sees one merch action that matches their order', () => {
  const status = (registration, upgrade, event = EVENT) => getMerchStatus({ registration: registered(registration), event, upgrade, now: NOW });
  assert.equal(status().state, 'available');
  assert.equal(status({}, { _id: 'up-1', status: 'confirmed', paymentStatus: 'unpaid' }).href, '/my-registrations/reg-1/merch/up-1/payment');
  assert.deepEqual([status({}, { _id: 'up-1', status: 'confirmed', paymentStatus: 'proof_submitted' }).state, status({}, { _id: 'up-1', status: 'confirmed', paymentStatus: 'proof_submitted' }).href], ['open', '']);
  assert.equal(status({ packageUpgradeId: 'up-1' }).state, 'bought');
  assert.equal(status({ status: 'cancelled' }).state, 'none');
  // Sales stopped: an open order can still be paid, and nothing new is offered.
  assert.equal(status({}, null, { ...EVENT, merchOffersEnabled: false }).state, 'none');
  assert.equal(status({}, { _id: 'up-1', status: 'confirmed', paymentStatus: 'unpaid' }, { ...EVENT, merchOffersEnabled: false }).state, 'open');
});
