'use strict';

// The guest and waitlist defects found in the December 2026 registration review, tested by
// behaviour. Model calls are replaced, so nothing here needs a database.

delete process.env.DATABASE_URL;
process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');
const mongoose = require('mongoose');
const { Window } = require('happy-dom');

const Event = require('../src/models/Event');
const Registration = require('../src/models/Registration');
const User = require('../src/models/User');
const WaitlistEntry = require('../src/models/WaitlistEntry');
const GuestRegistrationToken = require('../src/models/GuestRegistrationToken');
const PaymentRecord = require('../src/models/PaymentRecord');
const communicationService = require('../src/services/communication.service');
const guestService = require('../src/services/guest-registration.service');
const form = require('../src/services/guest-registration-form.service');
const waitlist = require('../src/services/waitlist.service');
const { findAnyExistingRegistration } = require('../src/services/walk-in-registration.service');
const { claimRegistration } = require('../src/services/guest-registration-claim.service');
const { submitGuestReceipt } = require('../src/services/guest-payment.service');
const { canViewPaymentReceipt } = require('../src/services/payment-receipt-access.service');
const { createPaymentDecisionService } = require('../src/services/payment-decision.service');
const { buildDistanceChoices } = require('../src/services/registration-page-presentation.service');

const id = () => new mongoose.Types.ObjectId();
const PERIODS = [{ code: 'regular', label: 'Regular', startAt: new Date('2020-01-01'), endAt: new Date('2099-01-01'), amount: 250 }];
const baseEvent = (extra = {}) => ({
  _id: id(), title: 'Test Run', slug: 'test-run', status: 'published', feeMode: 'free', waiverTemplate: '<p>Waiver</p>', organiserName: 'Org',
  eventTypesAllowed: ['virtual'], raceDistances: ['5K'],
  raceCategories: [{ categoryId: '5k', name: '5K', distanceLabel: '5K', slots: 2, reserved: 1 }], ...extra
});
const packageEvent = (packages) => baseEvent({
  feeMode: 'paid', feeCurrency: 'PHP', pricingMode: 'package_period', merchOffersEnabled: true, registrationPackages: packages
});
const ENTRY = { packageId: 'entry', name: 'Entry', isEnabled: true, pricingPeriods: PERIODS };
const SHIRT = { packageId: 'shirt', name: 'Shirt', isEnabled: true, pricingPeriods: PERIODS, shippingRule: 'when_ready' };
const person = {
  firstName: 'Ana', lastName: 'Reyes', email: 'ana@example.com', mobile: '09171234567',
  participationMode: 'virtual', raceDistance: '5K', waiverAccepted: 'on', waiverSignature: 'Ana Reyes'
};
const chain = (value) => { const query = { select: () => query, sort: () => query, lean: async () => value, exec: async () => value, then: (a, b) => Promise.resolve(value).then(a, b) }; return query; };

/** Replaces the database for one registration and reports what happened to the slot. */
function stubRegistration(t, { guests = [], account = null, accountEntry = null, saveError = null, tokenError = null } = {}) {
  const calls = { reserved: 0, released: 0, saved: [], emails: [] };
  t.mock.method(Registration, 'find', () => chain(guests));
  t.mock.method(Registration, 'findOne', () => chain(accountEntry));
  t.mock.method(User, 'findOne', () => chain(account));
  t.mock.method(Event, 'findById', () => chain({ raceCategories: [{ categoryId: '5k', slots: 2, reserved: 1 }] }));
  t.mock.method(Event, 'findOneAndUpdate', (_filter, update) => {
    if (update.$inc['raceCategories.$.reserved'] > 0) calls.reserved += 1; else calls.released += 1;
    return chain({ _id: 1 });
  });
  t.mock.method(Registration.prototype, 'save', async function save() {
    await this.validate();
    if (saveError) throw saveError;
    calls.saved.push(this);
  });
  t.mock.method(GuestRegistrationToken, 'create', async () => { if (tokenError) throw tokenError; });
  t.mock.method(communicationService, 'notify', async (key, payload) => { calls.emails.push([key, payload.email]); });
  return calls;
}
const register = (event, body = {}, options = {}) => {
  const checked = guestService.validateGuestForm({ ...person, ...body }, event);
  return guestService.createGuestRegistration({ event, form: checked.form, ...options });
};

test('an offer can be claimed with guest entry off, but not after registration closes', () => {
  const event = baseEvent({ allowGuestRegistration: false });
  assert.match(guestService.getGuestRegistrationBlock(event), /requires a HelloRun account/);
  assert.equal(waitlist.getOfferBlock(event), null);
  assert.match(waitlist.getOfferBlock({ ...event, registrationCloseAt: new Date(Date.now() - 1000) }), /closed/);
  assert.match(waitlist.getOfferBlock({ ...event, status: 'draft' }), /not open/);
  assert.match(waitlist.getOfferBlock(packageEvent([SHIRT])), /HelloRun account/);
});

test('no slot is held for an offer nobody could claim', async (t) => {
  const reserve = t.mock.method(Event, 'findOneAndUpdate', () => chain(null));
  const next = t.mock.method(WaitlistEntry, 'findOne', () => chain(null));
  const result = await waitlist.offerNextSlot({ event: baseEvent({ registrationCloseAt: new Date(0) }), categoryId: '5k' });
  assert.equal(result.offered, false);
  assert.equal(result.reason, 'not_claimable');
  assert.match(result.message, /closed/);
  assert.equal(reserve.mock.callCount() + next.mock.callCount(), 0);
});

test('the form offers only what the event runs', () => {
  assert.deepEqual(form.getGuestFormChoices(baseEvent()).modes.map((mode) => mode.value), ['virtual']);
  assert.deepEqual(form.getGuestFormChoices(baseEvent({ eventTypesAllowed: ['hybrid'] })).modes.length, 2);
  const { categories } = form.getGuestFormChoices(baseEvent({
    feeMode: 'paid', pricingMode: 'distance_based', distancePricing: [{ distance: '5K', amount: 300 }, { distance: '10K', amount: 500 }],
    raceCategories: [
      { categoryId: '5k', distanceLabel: '5K', slots: 2, reserved: 2 }, { categoryId: '10k', distanceLabel: '10K' }
    ]
  }));
  assert.deepEqual(categories.map((item) => [item.label, item.isAvailable]), [['5K — PHP 300.00 — full', false], ['10K — PHP 500.00', true]]);
});

const render = async (view, event, data = {}) => {
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/pages', view), {
    title: 'T', event, waiverHtml: '', form: {}, errors: {}, turnstileSiteKey: '', choices: form.getGuestFormChoices(event), ...data
  });
  const { document } = new Window({ settings: { disableJavaScriptFileLoading: true, disableCSSFileLoading: true, disableJavaScriptEvaluation: true } });
  document.body.innerHTML = html.slice(html.indexOf('<main'), html.indexOf('</main>') + 7);
  return document;
};
const entry = { categoryId: '5k', categoryLabel: '5K', participant: { firstName: 'Ana', lastName: 'Reyes', email: 'ana@example.com', mobileNumber: '1' } };

test('both forms post the only mode, ask for a package, and keep answers after an error', async () => {
  const event = {
    ...packageEvent([ENTRY, SHIRT]),
    customQuestions: [{ questionId: 'club', label: 'Club', type: 'short_text' }]
  };
  for (const [view, extra] of [['guest-register.ejs', {}], ['waitlist-offer.ejs', { entry, token: 't' }]]) {
    const page = await render(view, event, {
      ...extra, errors: { registrationPackageId: 'Choose one', raceDistance: 'Bad category' }, form: { answers: { custom_club: 'Baguio Runners' } }
    });
    const mode = page.querySelector('[name="participationMode"]');
    assert.deepEqual([mode.getAttribute('type'), mode.getAttribute('value')], ['hidden', 'virtual'], view);
    const options = Array.from(page.querySelectorAll('[name="registrationPackageId"] option'), (option) => option.textContent);
    assert.deepEqual(options, ['Choose one', 'Entry — PHP 250.00'], view);
    assert.equal(page.querySelector('[name="custom_club"]').getAttribute('value'), 'Baguio Runners', view);
    assert.match(page.body.textContent, /Bad category/, view);
  }
});

test('a guest chooses a package or option, and never one that ships', async (t) => {
  const event = packageEvent([ENTRY, SHIRT]);
  assert.ok(form.validateGuestChoices(event, { raceDistance: '5K' }).registrationPackageId);
  assert.ok(form.validateGuestChoices(event, { raceDistance: '5K', registrationPackageId: 'shirt' }).registrationPackageId);
  assert.deepEqual(form.validateGuestChoices(event, { raceDistance: '5K', registrationPackageId: 'entry' }), {});
  assert.ok(form.validateGuestChoices(event, { raceDistance: '99K', registrationPackageId: 'entry' }).raceDistance);

  const calls = stubRegistration(t);
  const paid = await register(event, { registrationPackageId: 'entry' });
  const [saved] = calls.saved;
  assert.equal(saved.pricingSnapshot.packageName, 'Entry');
  assert.equal(saved.pricingSnapshot.packagePeriodCode, 'regular');
  assert.deepEqual([saved.paymentAmountDue, saved.paymentStatus, paid.amountDueText], [250, 'unpaid', 'PHP 250.00']);

  const optionEvent = baseEvent({ feeMode: 'paid', pricingMode: 'customized_options', customizedOptions: [{ _id: 'o1', shortDescription: 'Student', amount: 100 }] });
  assert.deepEqual(form.validateGuestChoices(optionEvent, { raceDistance: '5K', customizedOptionId: 'o1' }), {});
  await register(optionEvent, { customizedOptionId: 'o1' });
  assert.deepEqual([calls.saved[1].pricingSnapshot.optionDescription, calls.saved[1].paymentAmountDue], ['Student', 100]);
});

test('the confirmation email says how to pay, unless the desk took the money', async (t) => {
  const calls = stubRegistration(t);
  const event = packageEvent([ENTRY]);
  const { manageToken } = await register(event, { registrationPackageId: 'entry' });
  await register(event, { registrationPackageId: 'entry' }, { skipPaymentPrompt: true });
  await new Promise(setImmediate);
  assert.equal(calls.emails[0][1].amountDueText, 'PHP 250.00');
  assert.ok(calls.emails[0][1].paymentUrl.endsWith(`/guest/registrations/${manageToken}/payment`));
  assert.deepEqual([calls.emails[1][1].amountDueText, calls.emails[1][1].paymentUrl], ['', '']);
});

test('a slot goes back only when the registration was not saved', async (t) => {
  let calls = stubRegistration(t, { saveError: new Error('write failed') });
  await assert.rejects(register(baseEvent()), /write failed/);
  assert.deepEqual([calls.reserved, calls.released], [1, 1]);
  t.mock.restoreAll();

  calls = stubRegistration(t, { tokenError: new Error('no token') });
  const result = await register(baseEvent());
  assert.deepEqual([calls.reserved, calls.released, calls.saved.length], [1, 0, 1]);
  assert.equal(result.manageToken, '');
  const page = await render('guest-register-success.ejs', baseEvent(), { ...result, registration: calls.saved[0] });
  assert.match(page.body.textContent, /could not create your private link/);
  assert.equal(page.querySelector('a[href*="/guest/registrations/"]'), null);
});

test('a cancelled registration does not block, unless money was involved', async (t) => {
  const cancelled = { _id: id(), status: 'cancelled', paymentStatus: 'paid', paymentAmountDue: 0 };
  const withMoney = { ...cancelled, paymentAmountDue: 250 };
  const active = { _id: id(), status: 'confirmed', paymentStatus: 'paid' };
  const look = async (stub, options) => {
    t.mock.restoreAll();
    stubRegistration(t, stub);
    return findAnyExistingRegistration(id(), 'ana@example.com', options);
  };
  assert.equal(await look({ guests: [cancelled] }), null);
  assert.equal((await look({ guests: [cancelled, withMoney, active] })).status, 'confirmed');
  assert.equal((await look({ guests: [cancelled, withMoney] })).status, 'cancelled');
  const account = { account: { _id: id() }, accountEntry: cancelled };
  assert.equal(await look(account), null);
  assert.equal((await look(account, { accountMustSignIn: true })).canReopen, true);

  await assert.rejects(register(baseEvent(), {}, { accountMustSignIn: true }), { code: 'DUPLICATE_GUEST', message: /Sign in to register again/ });
});

test('nobody joins a waitlist whose offer they could not take', async (t) => {
  stubRegistration(t, { guests: [{ _id: id(), status: 'cancelled', paymentStatus: 'paid', paymentAmountDue: 250 }] });
  const create = t.mock.method(WaitlistEntry, 'create', async () => ({}));
  const event = baseEvent({ waitlistEnabled: true, raceCategories: [{ categoryId: '5k', slots: 1, reserved: 1 }] });
  await assert.rejects(waitlist.joinWaitlist({ event, form: { ...person, categoryId: '5k' } }), { code: 'ALREADY_REGISTERED', message: /organizer has to settle/ });
  assert.equal(create.mock.callCount(), 0);
});

test('claiming takes over from a cancelled account entry, and puts it back on failure', async (t) => {
  const user = { _id: id(), email: 'ana@example.com', emailVerified: true, accountStatus: 'active' };
  for (const failing of [false, true]) {
    const log = [];
    const doc = (name, values) => ({
      _id: id(), eventId: 'e', ...values,
      async save() {
        if (failing && name === 'new') throw new Error('claim failed');
        log.push([name, this.userId ? 'account' : 'none', this.participantType]);
      }
    });
    const cancelled = doc('old', { userId: user._id, participantType: 'account', status: 'cancelled', paymentAmountDue: 0 });
    const guest = doc('new', { userId: null, participantType: 'guest', status: 'confirmed', participant: { email: user.email } });
    t.mock.method(Registration, 'findById', async () => guest);
    t.mock.method(Registration, 'findOne', () => chain(cancelled));
    if (failing) {
      // eslint-disable-next-line no-await-in-loop
      await assert.rejects(claimRegistration({ registrationId: String(id()), user }), /claim failed/);
      assert.deepEqual(log, [['old', 'none', 'guest'], ['old', 'account', 'account']]);
    } else {
      t.mock.method(GuestRegistrationToken, 'updateMany', async () => { throw new Error('stop after the claim'); });
      // eslint-disable-next-line no-await-in-loop
      await claimRegistration({ registrationId: String(id()), user }).catch(() => {});
      assert.deepEqual(log.slice(0, 2), [['old', 'none', 'guest'], ['new', 'account', 'account']]);
    }
    t.mock.restoreAll();
  }
});

test('each full category links to its own waitlist', () => {
  const choices = buildDistanceChoices({
    allowedRaceDistances: ['5K', '10K'],
    raceCategoryOptions: [
      { id: '5k', name: '5K', distanceLabel: '5K', slots: 1, reserved: 1 }, { id: '10k', name: '10K', distanceLabel: '10K', slots: null }
    ]
  });
  assert.deepEqual(choices.filter((item) => item.isFull).map((item) => item.categoryId), ['5k']);
  const view = require('node:fs').readFileSync(path.join(__dirname, '../src/views/pages/event-register.ejs'), 'utf8');
  assert.match(view, /waitlist\?category=<%= encodeURIComponent\(item\.categoryId\) %>/);
  assert.doesNotMatch(view, /\/waitlist"/);
});

const file = { buffer: Buffer.from('receipt'), mimetype: 'image/png', size: 7 };
const stated = { paidMethod: 'gcash', paidAmount: '250.00', paidOn: '2026-12-01', paidTime: '09:15', paidReference: 'REF123' };
function receiptDeps(registration, overrides = {}) {
  const log = { uploads: [], deleted: [], records: [], saved: null };
  return { log, deps: {
    findRegistration: async () => registration,
    saveReceipt: async (current, proof) => { log.saved = proof; return { ...current, paymentProof: proof, paymentStatus: 'proof_submitted' }; },
    findEvent: async () => ({ _id: 'e', title: 'Test Run', organizerId: 'o' }),
    findOrganizer: async () => ({ _id: 'o', email: 'organizer@example.com' }),
    upload: async (input) => { log.uploads.push(input.userId); return { url: '/payment-receipts/new', key: 'new' }; },
    deleteFile: async (key) => { log.deleted.push(key); },
    isKeptByDecision: async () => false,
    recordReceipt: async (input) => { log.records.push(input); },
    audit: () => {}, notify: () => {}, syncShadow: () => {}, ...overrides
  } };
}

test('a guest receipt is filed under the registration, once', async () => {
  const registration = { _id: id(), status: 'confirmed', paymentStatus: 'unpaid', eventId: 'e', confirmationCode: 'HR-ABC123' };
  const send = (deps, extra = {}) => submitGuestReceipt({ registrationId: registration._id, file, body: stated, ...extra }, deps);

  const first = receiptDeps(registration);
  assert.deepEqual(await send(first.deps), { ok: true });
  assert.deepEqual(first.log.uploads, [String(registration._id)]);
  assert.equal(first.log.saved.submittedBy, null);
  assert.equal(first.log.records.length, 1);

  const raced = receiptDeps(registration, { saveReceipt: async () => null });
  assert.match((await send(raced.deps)).error, /already submitted/);
  assert.deepEqual([raced.log.deleted, raced.log.records.length], [['new'], 0]);

  for (const [state, extra] of [[{ ...registration, paymentStatus: 'paid' }, {}], [null, {}], [registration, { file: null }], [registration, { body: { ...stated, paidAmount: 'abc' } }]]) {
    const refused = receiptDeps(state);
    // eslint-disable-next-line no-await-in-loop
    assert.equal((await send(refused.deps, extra)).ok, false);
    assert.equal(refused.log.uploads.length, 0);
  }
});

test('a payment record can belong to a guest', () => {
  const record = new PaymentRecord({ eventId: id(), registrationId: id(), receiptUrl: '/x', submittedAt: new Date() });
  assert.equal(record.validateSync(), undefined);
});

test('a guest receipt opens for its event\'s organizer and its later owner, and nobody else', async () => {
  const REGISTRATION = String(id());
  const RUNNER = String(id());
  const key = `private/payments/proofs/${REGISTRATION}/abc-receipt.webp`;
  const view = (viewer, registration, level = null) => canViewPaymentReceipt({ viewerId: viewer._id, key }, {
    findViewer: async () => viewer,
    findRegistration: async (ownerId) => (ownerId === REGISTRATION ? registration : null),
    findDecision: async () => null,
    findShopReceiptEvents: async () => [],
    hasOrganizerWorkspaceAccess: async (user) => user.role === 'organiser',
    resolveEventAccess: async () => level
  });
  const runner = { _id: RUNNER, role: 'runner' };
  const organiser = { _id: String(id()), role: 'organiser', organizerStatus: 'approved' };
  assert.equal(await view(organiser, { eventId: 'e', userId: null }, { level: 'owner' }), true);
  assert.equal(await view(organiser, { eventId: 'e', userId: null }), false);
  assert.equal(await view(runner, { eventId: 'e', userId: null }), false);
  assert.equal(await view(runner, { eventId: 'e', userId: RUNNER }), true);
});

test('a rejected guest gets a new private link, which is never put in the retry queue', async () => {
  const event = { _id: id(), title: 'Test Run' };
  const registration = {
    _id: id(), userId: null, participant: { email: 'ana@example.com', firstName: 'Ana' }, status: 'confirmed',
    paymentStatus: 'proof_submitted', paymentProof: { url: '/r' }, paymentAmountDue: 250
  };
  for (const sendFails of [false, true]) {
    const sent = [];
    const service = createPaymentDecisionService({
      Registration: { findOne: async () => registration, findOneAndUpdate: async () => ({ ...registration, paymentStatus: 'proof_rejected' }) },
      PaymentRecord: {
        findOne: async () => ({ _id: 1, state: 'submitted' }), updateOne: async () => ({}), findOneAndUpdate: async () => ({}), find: () => chain([])
      },
      findRunner: async () => { throw new Error('a guest has no account to look up'); },
      createGuestPaymentUrl: async () => 'https://x.example/guest/registrations/new/payment',
      notifyOnce: async (key, payload) => { if (sendFails) throw new Error('mail down'); sent.push(['once', key, payload.email]); },
      notify: async (key, payload) => { sent.push(['retry', key, payload.email]); },
      audit: () => {}, recordDecision: () => {}, updateOrder: async () => {}, syncShadow: () => {}
    });
    // eslint-disable-next-line no-await-in-loop
    await service.reject({ registrationId: registration._id, event, actor: { _id: id(), role: 'organiser' }, rejection: { code: 'unclear', runnerMessage: 'Blurry' } });
    assert.equal(sent.length, 1);
    const [how, key, email] = sent[0];
    assert.deepEqual([how, key, email.to, Boolean(email.paymentUrl)], [sendFails ? 'retry' : 'once', 'payment.rejected', 'ana@example.com', !sendFails]);
  }
});
