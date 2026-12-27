'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const PaymentRecord = require('../src/models/PaymentRecord');
const { createPaymentDecisionService, canConfirmPayments } = require('../src/services/payment-decision.service');
const {
  PAYMENT_METHODS, normalizeReference, parseAmount, parseStatedPayment, parseConfirmation, getExpectedAmount, getReceiptFlags
} = require('../src/utils/payment-record');

const OWNER = { _id: 'owner', role: 'organiser' };
const HELPER = { _id: 'helper', role: 'organiser' };
const EVENT = { _id: 'event', title: 'Sample', organizerId: 'owner', feeCurrency: 'PHP', paymentApprovalMode: 'two_step' };
const received = (change = {}) => ({
  receivedMethod: 'gcash', receivedAmount: '599.00', receivedReference: '1234 567 890', moneySeen: '1', ...change
});

const get = (object, key) => key.split('.').reduce((value, part) => value?.[part], object);
function set(object, key, value) {
  const parts = key.split('.');
  const last = parts.pop();
  parts.reduce((value, part) => value[part], object)[last] = value;
}
const isMatch = (doc, query) => Object.entries(query).every(([key, wanted]) => {
  const actual = get(doc, key);
  return wanted && typeof wanted === 'object' && '$ne' in wanted ? actual !== wanted.$ne : (actual ?? null) === wanted;
});

// A small stand-in for the two collections, including the unique key on confirmed payments.
function fakeModel(rows, uniqueKey) {
  const chain = (value) => ({
    select: () => chain(value), lean: async () => value, then: (...args) => Promise.resolve(value).then(...args)
  });
  const change = (query, update) => {
    const doc = rows.find((row) => isMatch(row, query));
    if (!doc) return null;
    const next = uniqueKey && get({ ...doc, ...update.$set }, uniqueKey);
    if (next && rows.some((row) => row !== doc && get(row, uniqueKey) === next)) {
      throw Object.assign(new Error('duplicate'), { code: 11000 });
    }
    Object.entries(update.$set).forEach(([key, value]) => set(doc, key, value));
    return doc;
  };
  return {
    find: (query) => chain(rows.filter((row) => isMatch(row, query))),
    findOne: (query) => chain(rows.find((row) => isMatch(row, query)) || null),
    findById: (id) => chain(rows.find((row) => row._id === id) || null),
    findOneAndUpdate: async (query, update) => structuredClone(change(query, update)),
    updateOne: async (query, update) => change(query, update),
    updateMany: async (query, update) => rows.filter((row) => isMatch(row, query))
      .forEach((row) => Object.entries(update.$set).forEach(([key, value]) => set(row, key, value))),
    create: async (row) => {
      rows.push({ _id: `record-${rows.length + 1}`, state: 'submitted', prepared: null, confirmed: null, ...row });
      return rows.at(-1);
    }
  };
}

function setup({ registrations } = {}) {
  const people = registrations || [{}];
  const rows = people.map((change, index) => ({
    _id: `reg-${index + 1}`, eventId: 'event', userId: `runner-${index + 1}`, confirmationCode: `HR-${index + 1}`,
    status: 'confirmed', paymentStatus: 'proof_submitted', paymentAmountDue: 599, paymentCurrency: 'PHP',
    paymentProof: { url: `/payment-receipts/${index + 1}`, key: `key-${index + 1}` },
    packageShipping: { shippedAt: null }, ...change
  }));
  const records = [];
  const calls = { audit: [], decisions: [], orders: [], notices: [], badges: 0, released: [], slots: { taken: 0, returned: 0, answer: { reserved: true, limited: true } } };
  const service = createPaymentDecisionService({
    Registration: fakeModel(rows),
    PaymentRecord: fakeModel(records, 'confirmed.uniqueKey'),
    findRunner: async () => ({ email: 'runner@example.com', firstName: 'Runner' }),
    audit: (entry) => calls.audit.push(entry),
    recordDecision: (entry) => calls.decisions.push(entry),
    evaluateAchievements: () => { calls.badges += 1; },
    issueBib: async () => {},
    releaseActivities: (id) => calls.released.push(id),
    notify: async (key, payload) => calls.notices.push({ key, ...payload }),
    updateOrder: async (entry) => calls.orders.push(entry),
    syncShadow: () => {},
    reserveSlot: async () => { calls.slots.taken += 1; return calls.slots.answer; },
    releaseSlot: async () => { calls.slots.returned += 1; }
  });
  const approve = (change, options = {}) => service.approve({
    registrationId: 'reg-1', event: EVENT, actor: OWNER, accessLevel: 'owner', input: received(change), ...options
  });
  return { rows, records, calls, service, approve };
}

test('amounts, references, and runner details are read strictly', () => {
  assert.equal(parseAmount('₱1,099.00'), 1099);
  for (const bad of ['', '0', '-5', '1,09', '5.999', '1e3', 'abc', '99999999']) assert.equal(parseAmount(bad), null, bad);
  assert.equal(normalizeReference(' 1234-567 abC '), '1234567ABC');

  const now = new Date('2027-02-01T17:00:00Z'); // February 2 in Manila
  assert.equal(parseStatedPayment({ paidOn: '2027-02-02', paidTime: '00:30' }, now).stated.paidOn, '2027-02-02');
  assert.match(parseStatedPayment({ paidOn: '2027-02-03' }, now).error, /future/);
  assert.match(parseStatedPayment({ paidOn: '2027-02-30' }, now).error, /date/);
  assert.match(parseStatedPayment({ paidAmount: 'five' }).error, /number/);
  assert.match(parseStatedPayment({ paidMethod: 'cash-app' }).error, /list/);
  assert.equal(parseStatedPayment({}).stated.amount, null);
});

test('payment methods are listed in the payment tab order, and BPI is accepted', () => {
  assert.deepEqual(PAYMENT_METHODS.map((method) => method.label),
    ['Maya', 'BPI', 'GCash', 'CIMB', 'Other bank transfer', 'Other']);
  assert.equal(parseStatedPayment({ paidMethod: 'bpi' }).stated.method, 'bpi');
  assert.equal(parseConfirmation(received({ receivedMethod: 'bpi' })).confirmation.method, 'bpi');
});

test('a confirmation needs the money seen, an account, an amount, and a reference or a reason', () => {
  assert.match(parseConfirmation(received({ moneySeen: '' })).error, /tick/);
  assert.match(parseConfirmation(received({ receivedMethod: '' })).error, /account/);
  assert.match(parseConfirmation(received({ receivedAmount: '' })).error, /amount/);
  assert.match(parseConfirmation(received({ receivedReference: '' })).error, /reference/);
  assert.match(parseConfirmation(received({ receivedReference: '--' })).error, /full reference/);
  const reasoned = parseConfirmation(received({ receivedReference: '', noReferenceReason: 'App shows none' }));
  assert.equal(reasoned.confirmation.noReferenceReason, 'App shows none');
});

test('the expected amount uses the saved price, then the event fee, plus add-ons', () => {
  assert.equal(getExpectedAmount({ paymentAmountDue: 0.1, addOnsSubtotal: 0.2 }), 0.3);
  assert.equal(getExpectedAmount({}, { feeAmount: 380 }), 380);
});

test('flags point out a wrong amount, a reused file, and a reused reference', () => {
  const record = {
    registrationId: 'a', amountDue: 599, receiptHash: 'same',
    stated: { method: 'gcash', amount: 499, reference: '12345', referenceKey: '12345' }
  };
  assert.equal(getReceiptFlags({ ...record, stated: { ...record.stated, amount: 599 } }, [record]).length, 0);
  const flags = getReceiptFlags(record, [
    { registrationId: 'b', receiptHash: 'same' },
    { registrationId: 'c', confirmed: { referenceKey: '12345' } }
  ]).join(' ');
  assert.match(flags, /499\.00, but 599\.00 is due/);
  assert.match(flags, /same receipt file/);
  assert.match(flags, /same reference number/);
  assert.match(getReceiptFlags({ stated: {} })[0], /did not fill in/);
});

test('an approval records the money, updates the linked order, and notifies the runner', async () => {
  const { rows, records, calls, approve } = setup();
  assert.equal((await approve()).outcome, 'approved');
  assert.equal(rows[0].paymentStatus, 'paid');
  assert.equal(records[0].state, 'confirmed');
  assert.equal(records[0].confirmed.uniqueKey, 'owner:gcash:1234567890');
  assert.equal(calls.orders[0].paymentStatus, 'paid');
  assert.equal(calls.notices[0].key, 'payment.approved');
  assert.equal(calls.decisions[0].decision, 'approved');
  assert.equal(calls.badges, 1);
  assert.deepEqual(calls.released, ['reg-1']);
});

test('nothing changes when a required detail is missing', async () => {
  const { rows, records, calls, approve } = setup();
  for (const change of [{ moneySeen: '' }, { receivedAmount: '' }, { receivedReference: '' }]) {
    await assert.rejects(approve(change), { code: 'invalid' });
  }
  assert.equal(rows[0].paymentStatus, 'proof_submitted');
  assert.equal(records.length, 0);
  assert.equal(calls.notices.length, 0);
});

test('a co-organizer can only check receipts when two-step approval is on', async () => {
  const { rows, records, service, approve } = setup();
  await assert.rejects(approve({}, { actor: HELPER, accessLevel: 'co_organizer' }), { code: 'owner_only' });
  const target = { registrationId: 'reg-1', event: EVENT, actor: HELPER };
  await assert.rejects(service.prepare({ ...target, result: 'problem', note: '' }), { code: 'invalid' });
  await service.prepare({ ...target, result: 'ready' });
  assert.equal(records[0].prepared.result, 'ready');
  assert.equal(rows[0].paymentStatus, 'proof_submitted');
  await approve();
  await assert.rejects(
    service.reverse({ ...target, accessLevel: 'co_organizer', reasonCode: 'approved_by_mistake' }),
    { code: 'owner_only' }
  );
  assert.equal(canConfirmPayments({ paymentApprovalMode: 'single' }, 'co_organizer'), true);
  assert.equal(canConfirmPayments({}, undefined), false);
});

test('nobody approves their own payment', async () => {
  const { rows, calls, approve } = setup({ registrations: [{ userId: 'owner' }] });
  await assert.rejects(approve(), { code: 'own_payment' });
  assert.equal(rows[0].paymentStatus, 'proof_submitted');
  assert.equal(calls.audit[0].action, 'payment.self_approval_blocked');
});

test('one transfer cannot confirm two registrations', async () => {
  const { rows, records, approve } = setup({ registrations: [{}, {}] });
  await approve();
  await assert.rejects(
    approve({ receivedReference: '1234567890' }, { registrationId: 'reg-2' }),
    (error) => error.code === 'duplicate_reference' && /HR-1/.test(error.message)
  );
  assert.equal(rows[1].paymentStatus, 'proof_submitted');
  assert.equal(records[1].state, 'submitted');
});

test('two approvals at the same moment confirm the payment once', async () => {
  const { calls, records, approve } = setup();
  const results = await Promise.allSettled([approve(), approve()]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(calls.notices.length, 1);
  assert.equal(records.filter((record) => record.state === 'confirmed').length, 1);
});

test('a short payment is recorded and only the difference is due next', async () => {
  const { rows, records, calls, service, approve } = setup();
  await assert.rejects(approve({ receivedAmount: '500' }), { code: 'amount_differs' });
  assert.equal((await approve({ receivedAmount: '500', amountDiffers: '1' })).outcome, 'partial');
  assert.equal(rows[0].paymentStatus, 'proof_rejected');
  assert.match(rows[0].paymentRejectionReason, /received PHP 500\.00.*remaining PHP 99\.00/);
  assert.equal(await service.getReceivedTotal('reg-1'), 500);
  assert.equal(calls.badges, 0);
  assert.deepEqual(calls.released, []);

  Object.assign(rows[0], { paymentStatus: 'proof_submitted', paymentProof: { url: '/payment-receipts/second', key: 'second' } });
  await service.recordReceipt({ registration: rows[0], event: EVENT, receiptHash: 'x', stated: {} });
  assert.equal(records[1].amountDue, 99);
  assert.equal(records[0].state, 'confirmed');
  assert.equal((await approve({ receivedAmount: '99', receivedReference: '777777' })).outcome, 'approved');
  assert.equal(await service.getReceivedTotal('reg-1'), 599);
});

test('an overpayment is approved and the extra is recorded', async () => {
  const { rows, records, approve } = setup();
  await approve({ receivedAmount: '699', amountDiffers: '1' });
  assert.equal(rows[0].paymentStatus, 'paid');
  assert.equal(records[0].confirmed.overpaidAmount, 100);
});

test('a claim left by a crash is released, and a fresh one is not', async () => {
  const { rows, records, service, approve } = setup();
  await service.prepare({ registrationId: 'reg-1', event: EVENT, actor: HELPER, result: 'ready' });
  Object.assign(records[0], { state: 'confirmed', confirmed: { amount: 599, at: new Date() } });
  await assert.rejects(approve(), { code: 'not_reviewable' });
  records[0].confirmed.at = new Date(Date.now() - 10 * 60 * 1000);
  await approve();
  assert.equal(rows[0].paymentStatus, 'paid');
});

test('a reversal returns the receipt to the queue and frees the reference until the package ships', async () => {
  const { rows, records, calls, service, approve } = setup();
  const reverse = (reasonCode) => service.reverse({
    registrationId: 'reg-1', event: EVENT, actor: OWNER, accessLevel: 'owner', reasonCode
  });
  await assert.rejects(reverse('money_not_received'), { code: 'not_reversible' });
  await approve();
  await assert.rejects(reverse('because'), { code: 'invalid' });
  await reverse('money_not_received');
  assert.equal(rows[0].paymentStatus, 'proof_submitted');
  assert.equal(records[0].confirmed, null);
  assert.equal(calls.orders.at(-1).paymentStatus, 'proof_submitted');
  assert.equal(calls.decisions.at(-1).decision, 'approval_reversed');

  await approve();
  rows[0].packageShipping.shippedAt = new Date();
  await assert.rejects(reverse('money_not_received'), { code: 'shipped' });
  assert.equal(rows[0].paymentStatus, 'paid');
});

test('a rejection closes the receipt record and a new receipt replaces an undecided one', async () => {
  const { rows, records, calls, service } = setup();
  await service.reject({
    registrationId: 'reg-1', event: EVENT, actor: HELPER,
    rejection: { code: 'unreadable_receipt', runnerMessage: 'Receipt is unclear' }
  });
  assert.equal(rows[0].paymentStatus, 'proof_rejected');
  assert.equal(records[0].state, 'rejected');
  assert.equal(calls.orders[0].paymentStatus, 'proof_rejected');

  for (const url of ['/payment-receipts/b', '/payment-receipts/c']) {
    Object.assign(rows[0], { paymentStatus: 'proof_submitted', paymentProof: { url, key: url } });
    await service.recordReceipt({ registration: rows[0], event: EVENT, receiptHash: url, stated: {} });
  }
  assert.deepEqual(records.map((record) => record.state), ['rejected', 'superseded', 'submitted']);
});

test('the database enforces one confirmed payment per transfer reference', () => {
  const index = PaymentRecord.schema.indexes().find(([fields]) => fields['confirmed.uniqueKey']);
  assert.equal(index[1].unique, true);
  assert.deepEqual(index[1].partialFilterExpression, { 'confirmed.uniqueKey': { $type: 'string' } });
});

test('payments cannot be approved in bulk, and every review path uses the decision service', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  assert.doesNotMatch(read('src/routes/organiser/review.js'), /payment-reviews\/bulk-approve/);
  assert.doesNotMatch(read('src/views/organizer/payment-proof-review.ejs'), /bulk/i);
  const shop = read('src/controllers/organizer-shop.controller.js');
  assert.match(shop, /order_source === 'registration_checkout'/);
  assert.match(shop, /paymentDecisionService\.approve/);
  assert.doesNotMatch(shop, /Registration\.updateOne/);
});

const CLOSED = {
  status: 'cancelled', unpaidClosedAt: new Date('2027-01-13T04:00:00Z'), cancellationReason: 'Payment was not received in time.',
  pricingSnapshot: { raceCategoryId: 'category' }
};

test('a late receipt for a closed order goes to problems, and approving it reopens the registration', async () => {
  const { rows, records, calls, service, approve } = setup({ registrations: [CLOSED] });
  await service.recordReceipt({ registration: rows[0], event: EVENT, receiptHash: 'hash', stated: {} });
  assert.equal(records[0].prepared.result, 'problem');
  assert.match(records[0].prepared.note, /closed as unpaid/);
  assert.equal(rows[0].status, 'cancelled');

  await approve();
  assert.deepEqual(
    [rows[0].status, rows[0].paymentStatus, rows[0].unpaidClosedAt, rows[0].cancellationReason, calls.slots.taken],
    ['confirmed', 'paid', null, '', 1]
  );
  assert.equal(calls.notices.at(-1).email.amountText, 'PHP 599.00');
});

test('a closed order cannot be approved into a full category, and the transfer stays unused', async () => {
  const { rows, records, calls, approve } = setup({ registrations: [CLOSED] });
  calls.slots.answer = { reserved: false, limited: true };
  await assert.rejects(approve(), { code: 'category_full' });
  assert.deepEqual([rows[0].status, rows[0].paymentStatus, records[0].state], ['cancelled', 'proof_submitted', 'submitted']);
});

test('a rejected receipt restarts the deadline, but a part payment removes it', async () => {
  const event = { ...EVENT, closeUnpaidOrders: true };
  const rejected = setup();
  await rejected.service.reject({ registrationId: 'reg-1', event, actor: OWNER, rejection: { code: 'unclear', runnerMessage: 'Unclear' } });
  const hours = (rejected.rows[0].paymentDeadlineAt - Date.now()) / 3600000;
  assert.ok(hours > 71.9 && hours <= 72);
  assert.equal(rejected.rows[0].paymentReminderAt, null);

  const partial = setup();
  await partial.approve({ receivedAmount: '300', amountDiffers: '1' }, { event });
  assert.deepEqual([partial.rows[0].paymentStatus, partial.rows[0].paymentDeadlineAt], ['proof_rejected', null]);
});
