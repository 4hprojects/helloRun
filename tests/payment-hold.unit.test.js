'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const AccumulatedActivitySubmission = require('../src/models/AccumulatedActivitySubmission');
const Event = require('../src/models/Event');
const hold = require('../src/services/payment-hold.service');
const submissionService = require('../src/services/submission.service');
const accumulatedService = require('../src/services/accumulated-activity.service');
const { canRunnerSubmitActivity, isHeldForPayment } = require('../src/utils/payment-workflow');
const { buildMyRegistrationsPresentation } = require('../src/services/runner-data.service');
const { buildPublicEventRunnerState } = require('../src/services/public-event-detail.service');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const ID = '64b000000000000000000001';
const DAY = 24 * 60 * 60 * 1000;
const START = new Date('2027-01-01T00:00:00+08:00');
const END = new Date('2027-12-31T23:59:00+08:00');

function query(value) {
  const chain = { select: () => chain, sort: () => chain, populate: () => chain, lean: async () => value, then: (ok, no) => Promise.resolve(value).then(ok, no) };
  return chain;
}

/** Replaces model methods for one test. */
function stub(t, model, methods) {
  for (const [name, value] of Object.entries(methods)) t.mock.method(model, name, value);
}

test('a runner may add activities while payment is pending, but not once refunded or closed', () => {
  for (const paymentStatus of ['paid', 'unpaid', 'proof_submitted', 'proof_rejected']) {
    assert.equal(canRunnerSubmitActivity({ status: 'confirmed', paymentStatus }), true, paymentStatus);
    assert.equal(canRunnerSubmitActivity({ status: 'cancelled', paymentStatus }), false, `cancelled ${paymentStatus}`);
    assert.equal(isHeldForPayment({ paymentStatus }), paymentStatus !== 'paid', paymentStatus);
  }
  for (const paymentStatus of ['failed', 'refunded', '']) {
    assert.equal(canRunnerSubmitActivity({ status: 'confirmed', paymentStatus }), false, paymentStatus);
  }
  assert.equal(canRunnerSubmitActivity(null), false);
});

test('the server accepts an activity from an unpaid registration and refuses a refunded one', async (t) => {
  const now = Date.now();
  let paymentStatus = 'unpaid';
  stub(t, Registration, { findOne: () => query({ _id: ID, eventId: ID, status: 'confirmed', paymentStatus, participationMode: 'virtual' }) });
  stub(t, Event, { findById: () => query({ _id: ID, status: 'published', eventStartAt: new Date(now - DAY), eventEndAt: new Date(now + DAY) }) });
  stub(t, require('../src/models/SubmissionRemediationGrant'), { findOne: () => query(null) });
  const load = () => submissionService.getEligibleRunnerRegistration({ registrationId: ID, runnerId: ID });
  assert.equal((await load()).paymentStatus, 'unpaid');
  paymentStatus = 'refunded';
  await assert.rejects(load(), /not refunded/);
});

test('no review can approve a held entry, and rejecting it is still allowed', async (t) => {
  let paymentStatus = 'proof_submitted';
  const entry = { _id: ID, eventId: ID, registrationId: ID, runnerId: 'r', status: 'submitted' };
  stub(t, Registration, { findById: () => query({ paymentStatus }) });
  stub(t, Event, { findById: () => query({ _id: ID, virtualCompletionMode: 'accumulated_distance', targetDistanceKm: 100 }) });
  const reached = () => { throw new Error('reached the save'); };
  for (const [Model, run] of [
    [Submission, (action) => submissionService.reviewSubmission({ submissionId: ID, organizerId: ID, reviewerRole: 'admin', action, rejectionReason: 'The screenshot cannot be read.' })],
    [AccumulatedActivitySubmission, (action) => accumulatedService.reviewAccumulatedActivitySubmission({ activityId: ID, organizerId: ID, reviewerRole: 'admin', action, rejectionReason: 'The screenshot cannot be read.' })]
  ]) {
    stub(t, Model, { findById: () => query(entry), findOneAndUpdate: reached });
    paymentStatus = 'proof_submitted';
    await assert.rejects(run('approve'), { code: 'payment_pending', message: hold.HELD_APPROVAL_MESSAGE });
    await assert.rejects(run('reject'), /reached the save/);
    paymentStatus = 'paid';
    await assert.rejects(run('approve'), /reached the save/);
  }
  // Quick, bulk, and linked approval all go through the two functions above.
  const review = read('src/routes/organiser/review.js');
  assert.match(review.slice(review.indexOf('async function approveCleanSubmission')), /reviewAccumulatedActivitySubmission\([\s\S]*?reviewSubmission\(/);
  assert.match(read('src/services/linked-entry-review.service.js'), /await reviewSubmission\(/);
});

test('personal records are never held', async (t) => {
  stub(t, Registration, { findById: () => { throw new Error('not looked up'); } });
  assert.equal(await hold.isEntryHeldForPayment({ registrationId: ID, isPersonalRecord: true }), false);
});

test('approving a payment rechecks every waiting entry, even when one fails', async (t) => {
  const seen = [];
  // A saved entry that qualifies for nothing is returned unchanged by both functions.
  const entry = (name) => ({ _id: name, eventId: ID, registrationId: ID, status: 'submitted', get source() { seen.push(name); if (name === 'bad') throw new Error('broken'); return ''; } });
  stub(t, Submission, { find: (filter) => { assert.deepEqual(filter, { registrationId: ID, status: 'submitted' }); return [entry('bad')]; } });
  stub(t, AccumulatedActivitySubmission, { find: () => [entry('good')] });
  stub(t, Event, { findById: () => query({ slug: 'run' }) });
  assert.equal(await hold.releaseHeldActivities(ID), 2);
  assert.deepEqual([...new Set(seen)], ['bad', 'good']);
  const decision = read('src/services/payment-decision.service.js');
  assert.match(decision, /releaseActivities: releaseHeldActivitiesInBackground/);
  assert.match(decision, /deps\.releaseActivities\(updated\._id\)/);
});

test('public leaderboards leave held entries out of results and counts', async (t) => {
  let filter;
  stub(t, Registration, { distinct: async (field, value) => { filter = value; return ['held']; } });
  assert.deepEqual(await hold.getHeldRegistrationIds(ID), ['held']);
  assert.deepEqual(filter, { eventId: { $in: [ID] }, paymentStatus: { $in: ['unpaid', 'proof_submitted', 'proof_rejected'] } });
  const source = read('src/services/leaderboard.service.js');
  assert.equal(source.match(/registrationId: \{ \$nin: heldRegistrationIds \}/g).length, 2);
  assert.equal(source.match(/\$nor: \[\{ status: 'submitted', registrationId: \{ \$in: heldRegistrationIds \} \}\]/g).length, 2);
});

function present({ now, registration = {}, event = {}, sources = {} }) {
  const { groups } = buildMyRegistrationsPresentation([{
    _id: 'reg', status: 'confirmed', paymentStatus: 'unpaid', participationMode: 'virtual', confirmationCode: 'HR-1', ...registration,
    eventId: { _id: 'event', title: 'Run', slug: 'run', status: 'published', feeMode: 'paid', virtualCompletionMode: 'accumulated_distance', targetDistanceKm: 100, eventStartAt: START, eventEndAt: END, virtualWindow: { startAt: START, endAt: END }, ...event }
  }], sources, { now });
  return [...groups.nextActions, ...groups.active, ...groups.history][0];
}

test('Add Activity shows its opening date, then works, then goes away', () => {
  const before = present({ now: new Date('2026-12-27T12:00:00+08:00') });
  assert.equal(before.action.label, 'Pay Now');
  assert.deepEqual([before.pendingPaymentActivity.type, before.pendingPaymentActivity.opensAtLabel], ['upcoming', 'January 1, 2027']);

  const now = new Date('2027-02-01T12:00:00+08:00');
  const during = present({ now, sources: { accumulatedActivities: [{ registrationId: 'reg', status: 'submitted' }, { registrationId: 'reg', status: 'rejected' }] } });
  assert.deepEqual([during.pendingPaymentActivity.type, during.pendingPaymentActivity.label], ['submit', 'Add Activity']);
  assert.equal(during.activityStatusLabel, '1 waiting for payment');

  assert.equal(present({ now }).activityStatusLabel, 'None added yet');
  assert.equal(before.activityStatusLabel, 'Waiting for payment');

  assert.equal(present({ now: new Date('2028-01-05') }).pendingPaymentActivity, null);
  assert.equal(present({ now, registration: { status: 'cancelled' } }).pendingPaymentActivity, null);
  assert.equal(present({ now, registration: { paymentStatus: 'refunded' } }).pendingPaymentActivity, null);
  assert.equal(present({ now, registration: { paymentStatus: 'paid' } }).pendingPaymentActivity, null);
  assert.equal(present({ now: new Date('2026-12-27'), event: { status: 'draft' } }).pendingPaymentActivity, null);
});

test('an event that takes one result offers only a first result or a fix', () => {
  const now = new Date('2027-02-01T12:00:00+08:00');
  const one = (status) => present({ now, event: { virtualCompletionMode: '' }, sources: { standardSubmissions: status ? [{ registrationId: 'reg', status }] : [] } }).pendingPaymentActivity;
  assert.equal(one('').label, 'Add Activity');
  assert.equal(one('submitted'), null);
  assert.deepEqual([one('rejected').type, one('rejected').label], ['resubmit', 'Fix Submission']);
});

test('the event page offers Add activity beside Pay now while the period is open', () => {
  const state = (now, change = {}) => buildPublicEventRunnerState({
    event: { slug: 'run', feeMode: 'paid', virtualCompletionMode: 'accumulated_distance', targetDistanceKm: 100, eventStartAt: START, eventEndAt: END },
    registration: { _id: 'reg', status: 'confirmed', paymentStatus: 'unpaid', participationMode: 'virtual', ...change },
    now
  });
  const open = state(new Date('2027-02-01'));
  assert.deepEqual([open.primaryAction.href, open.secondaryAction.type, open.secondaryAction.registrationId], ['/my-registrations/reg/payment', 'submit', 'reg']);
  assert.equal(state(new Date('2026-12-27')).secondaryAction, null);
  assert.equal(state(new Date('2027-02-01'), { paymentStatus: 'proof_submitted' }).primaryAction.label, 'View registration');
  assert.equal(state(new Date('2027-02-01'), { paymentStatus: 'refunded' }).secondaryAction, null);
});

test('the organizer sees a payment notice in place of the Approve form', () => {
  const view = read('src/views/organizer/submission-review.ejs');
  assert.match(view, /if \(heldForPayment\) \{ %>[\s\S]*?Approve the payment first[\s\S]*?\} else \{ %>\s*<form method="POST" action="<%= reviewActionBase %>\/approve"/);
});

async function renderPayment(methods) {
  const view = path.join(__dirname, '../src/views/pages/registration-payment.ejs');
  const template = read('src/views/pages/registration-payment.ejs').replace(/<%- include\('\.\.\/layouts[^\n]*\n/g, '\n');
  return ejs.render(template, {
    title: 'Pay', csrfToken: 'x', justRegistered: false, deadlineText: '',
    payment: { registration: { _id: ID, paymentStatus: 'unpaid' }, event: { title: 'Run', slug: 'run' }, amount: 599, received: 0, methods }
  }, { filename: view });
}

test('payment methods are tabs, and every method is readable without JavaScript', async () => {
  const many = await renderPayment([{ label: 'GCash' }, { label: 'Maya' }, { label: 'CIMB' }]);
  assert.equal(many.match(/role="tab"/g).length, 3);
  assert.equal(many.match(/aria-selected="true"/g).length, 1);
  assert.match(many, /role="tablist"[^>]* hidden>/);
  assert.equal(many.match(/<h3>/g).length, 3);
  assert.doesNotMatch(many, /class="reg-pay-method"[^>]*hidden/);
  assert.doesNotMatch(await renderPayment([{ label: 'GCash' }]), /role="tab/);
});
