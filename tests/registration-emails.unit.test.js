'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildRegistrationMessage, buildPaymentMessage } = require('../src/services/registration-email.service');
const { processUnpaidOrders } = require('../src/services/unpaid-order.service');
const {
  buildEventRegistrationConfirmationEmailHtml, buildPaymentOrderEmailHtml, buildPaymentApprovedEmailHtml, getPaymentOrderSubject
} = require('../src/services/email.service');
const { getPaymentDeadline, describeOrder } = require('../src/utils/registration-order');
const { canRunnerSubmitPaymentProof } = require('../src/utils/payment-workflow');
const { canRegisterAgain } = require('../src/utils/re-registration');

const HOUR = 60 * 60 * 1000;
const START = new Date('2027-01-10T04:00:00Z');
const at = (hours) => new Date(START.getTime() + hours * HOUR);
const EVENT = {
  _id: 'event', title: 'Sample <Run>', slug: 'sample-run', feeAmount: 9999, waiverVersion: 1,
  paymentMethods: [{ code: 'bank', accountNumber: '00009876543', qrImageKey: 'private/qr.png' }], paymentAccountName: 'Secret Payee'
};
const USER = { email: 'account@example.com', firstName: 'Ana' };
const order = (change = {}) => ({
  _id: 'reg-1', eventId: 'event', userId: 'user-1', status: 'confirmed', paymentStatus: 'unpaid', confirmationCode: 'HR-ABC123',
  participant: { firstName: '<b>Ana</b>', email: 'runner@example.com' }, participationMode: 'virtual', raceDistance: '10K',
  paymentAmountDue: 599, paymentCurrency: 'PHP', addOns: [], addOnsSubtotal: 0,
  pricingSnapshot: { packageName: 'Medal', amount: 599 },
  packageShipping: { rule: 'after_finish_or_deadline', shirtSize: 'M', street: '1 Private Street', mobile: '+639171234567' },
  paymentDeadlineAt: at(72), paymentReminderAt: null, unpaidClosedAt: null, paymentProof: { url: '', uploadedAt: null },
  ...change
});

test('a runner who owes money gets payment steps, and everyone else gets the confirmation', () => {
  const unpaid = buildRegistrationMessage({ registration: order(), event: EVENT, user: USER });
  assert.equal(unpaid.eventKey, 'payment.instructions');
  assert.equal(unpaid.payload.email.to, 'runner@example.com');
  assert.match(unpaid.payload.email.paymentUrl, /\/my-registrations\/reg-1\/payment$/);
  assert.equal(unpaid.payload.email.amountText, 'PHP 599.00');

  const free = order({ paymentStatus: 'paid', paymentAmountDue: 0, pricingSnapshot: { amount: 0 } });
  assert.equal(buildRegistrationMessage({ registration: free, event: EVENT, user: USER }).eventKey, 'registration.confirmed');
  const noPrice = order({ paymentAmountDue: 0, pricingSnapshot: { amount: 0 } });
  assert.equal(buildRegistrationMessage({ registration: noPrice, event: EVENT, user: USER }).eventKey, 'registration.confirmed');
});

test('payment emails use the saved order and never carry payment details or an address', () => {
  for (const kind of ['instructions', 'reminder', 'closed']) {
    const { payload } = buildPaymentMessage(kind, { registration: order(), event: EVENT, user: USER });
    const html = buildPaymentOrderEmailHtml(payload.email);
    assert.match(html, /PHP 599\.00/);
    assert.match(html, /Medal/);
    assert.match(html, /&lt;b&gt;Ana/);
    assert.match(html, /Sample &lt;Run&gt;/);
    assert.doesNotMatch(html, /9999|<b>Ana/);
    assert.doesNotMatch(JSON.stringify(payload) + html, /00009876543|private\/qr|Secret Payee|Private Street|639171234567/);
  }
  const { payload } = buildPaymentMessage('instructions', { registration: order(), event: EVENT, user: USER });
  assert.match(buildPaymentOrderEmailHtml(payload.email), /January 13|Jan 13/);
  assert.match(buildPaymentOrderEmailHtml(payload.email), /Ships after your verified finish, or after the final submission deadline/);
  assert.match(getPaymentOrderSubject(payload.email), /^Your spot is saved\. Pay PHP 599\.00/);
  const open = buildPaymentMessage('instructions', { registration: order({ paymentDeadlineAt: null }), event: EVENT, user: USER });
  assert.doesNotMatch(buildPaymentOrderEmailHtml(open.payload.email), /Pay by/);
  const closed = buildPaymentMessage('closed', { registration: order(), event: EVENT, user: USER });
  assert.match(buildPaymentOrderEmailHtml(closed.payload.email), /Do not pay again/);
  assert.match(buildPaymentOrderEmailHtml(closed.payload.email), /\/events\/sample-run\/register/);
});

test('email links accept web addresses only', () => {
  const html = buildEventRegistrationConfirmationEmailHtml({ eventTitle: 'Run', actionUrl: 'javascript:alert(1)' });
  assert.doesNotMatch(html, /javascript:/);
  assert.match(buildPaymentApprovedEmailHtml({ eventTitle: 'Run', ...describeOrder(order()) }), /PHP 599\.00/);
});

test('an order has a deadline only when the event closes unpaid orders', () => {
  assert.equal(getPaymentDeadline({}, START), null);
  assert.equal(getPaymentDeadline({ closeUnpaidOrders: true }, START).getTime(), at(72).getTime());
});

function setup(registration, { hasMoney = false, beforeCancel } = {}) {
  const sent = [];
  const cancelled = [];
  const matches = (filter) => Object.entries(filter)
    .every(([key, value]) => String(registration[key] ?? null) === String(value ?? null));
  const deps = {
    findDue: async () => [{ ...registration }],
    update: async (filter, values) => (matches(filter) ? { ...Object.assign(registration, values) } : null),
    hasConfirmedPayment: async () => hasMoney,
    findEvent: async () => EVENT,
    findUser: async () => USER,
    cancelOrder: async () => {},
    cancel: async ({ guard, values }) => {
      beforeCancel?.();
      if (!matches(guard)) throw Object.assign(new Error('changed'), { name: 'DocumentNotFoundError' });
      cancelled.push(values);
      Object.assign(registration, values, { status: 'cancelled' });
    },
    send: async (kind) => sent.push(kind)
  };
  return { sent, cancelled, run: (hours) => processUnpaidOrders({ now: at(hours) }, deps) };
}

test('an unpaid order is reminded once, then closed once', async () => {
  const registration = order();
  const { run, sent } = setup(registration);
  assert.equal((await run(24)).reminded, 1);
  assert.equal((await run(25)).waiting, 1);
  assert.equal((await run(71.9)).waiting, 1);
  assert.equal((await run(72)).closed, 1);
  assert.equal((await run(73)).closed, 0);
  assert.deepEqual(sent, ['reminder', 'closed']);
  assert.equal(registration.unpaidClosedAt.getTime(), at(72).getTime());
});

test('after downtime the runner still gets a day between the reminder and the closing', async () => {
  const registration = order();
  const { run, sent } = setup(registration);
  await run(100);
  assert.deepEqual(sent, ['reminder']);
  assert.equal(registration.paymentDeadlineAt.getTime(), at(124).getTime());
  assert.equal((await run(123)).waiting, 1);
  assert.equal((await run(124)).closed, 1);
});

test('an order with money or a new receipt is never closed', async () => {
  const paid = order({ paymentReminderAt: at(24) });
  const withMoney = setup(paid, { hasMoney: true });
  assert.equal((await withMoney.run(80)).kept, 1);
  assert.equal(paid.paymentDeadlineAt, null);
  assert.deepEqual(withMoney.sent, []);

  const racing = order({ paymentReminderAt: at(24) });
  const race = setup(racing, { beforeCancel: () => { racing.paymentStatus = 'proof_submitted'; } });
  assert.equal((await race.run(80)).skipped, 1);
  assert.deepEqual([race.cancelled, race.sent], [[], []]);
});

test('a closed unpaid order can be registered again or take a late receipt', () => {
  const closed = order({ status: 'cancelled', unpaidClosedAt: at(72) });
  assert.equal(canRegisterAgain(closed), true);
  assert.equal(canRunnerSubmitPaymentProof(closed), true);
  assert.equal(canRunnerSubmitPaymentProof({ ...closed, unpaidClosedAt: null }), false);

  const rejectedBefore = { ...closed, paymentStatus: 'proof_rejected', paymentProof: { url: '/r', uploadedAt: at(10) } };
  assert.equal(canRegisterAgain(rejectedBefore), true);
  const lateReceipt = { ...rejectedBefore, paymentProof: { url: '/r', uploadedAt: at(80) } };
  assert.equal(canRegisterAgain(lateReceipt), false, 'part of the money may have been accepted');
  assert.equal(canRegisterAgain({ ...lateReceipt, paymentStatus: 'proof_submitted' }), false);
});
