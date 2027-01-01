'use strict';

// Suggested edits through the real routes, against the isolated development databases.

const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });
const { assertTestDatabasesAreSafe } = require('../src/scripts/test-db-guard');
assertTestDatabasesAreSafe(['tests/submission-edit-suggestion.routes.integration.test.js']);

const User = require('../src/models/User');
const Event = require('../src/models/Event');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const Suggestion = require('../src/models/SubmissionEditSuggestion');
const EventAnnotator = require('../src/models/EventAnnotator');
const EventCoOrganizer = require('../src/models/EventCoOrganizer');
const Notification = require('../src/models/Notification');
const { DEFAULT_WAIVER_TEMPLATE } = require('../src/utils/waiver');

const ROOT = path.resolve(__dirname, '..');
const TEST_PORT = 3117;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

let serverProc = null;
const seededFixtures = [];

async function waitForServerReady() {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(`${BASE_URL}/healthz`);
      if (response.ok) return;
    } catch (_) { /* not listening yet */ }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Test server did not start.');
}

test.before(async () => {
  serverProc = spawn(process.execPath, ['src/server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(TEST_PORT), CSRF_PROTECTION: '0', SUBMISSION_EDIT_SUGGESTIONS_ENABLED: 'true' },
    stdio: ['ignore', 'ignore', 'ignore']
  });
  await waitForServerReady();
});

test.after(async () => {
  if (serverProc && !serverProc.killed) serverProc.kill('SIGTERM');
  await mongoose.connect(process.env.MONGODB_URI);
  for (const seed of seededFixtures) {
    const users = [seed.runner, seed.ownerOrganizer, seed.otherOrganizer, seed.admin].map((user) => user._id);
    await Suggestion.deleteMany({ eventId: seed.event._id });
    await Submission.deleteMany({ eventId: seed.event._id });
    await Registration.deleteMany({ eventId: seed.event._id });
    await Event.deleteOne({ _id: seed.event._id });
    await Notification.deleteMany({ userId: { $in: users } });
    await User.deleteMany({ _id: { $in: users } });
  }
  await mongoose.disconnect();
});

async function seedReviewData(tag, options = {}) {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const stamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const password = 'Pass1234';
    const passwordHash = await bcrypt.hash(password, 10);

    const runner = await User.create({
      userId: buildUserId('RGR'),
      email: `phase5.review.${tag}.runner.${stamp}@example.com`,
      passwordHash,
      role: 'runner',
      firstName: 'Review',
      lastName: 'Runner',
      emailVerified: true,
      mobile: '09171234567',
      country: 'PH',
      gender: 'male',
      emergencyContactName: 'Review Emergency',
      emergencyContactNumber: '09170000001'
    });

    const ownerOrganizer = await User.create({
      userId: buildUserId('RGO'),
      email: `phase5.review.${tag}.owner.${stamp}@example.com`,
      passwordHash,
      role: 'organiser',
      organizerStatus: 'approved',
      firstName: 'Owner',
      lastName: 'Organizer',
      emailVerified: true
    });

    const otherOrganizer = await User.create({
      userId: buildUserId('RGP'),
      email: `phase5.review.${tag}.other.${stamp}@example.com`,
      passwordHash,
      role: 'organiser',
      organizerStatus: 'approved',
      firstName: 'Other',
      lastName: 'Organizer',
      emailVerified: true
    });

    const admin = await User.create({
      userId: buildUserId('RGA'),
      email: `phase5.review.${tag}.admin.${stamp}@example.com`,
      passwordHash,
      role: 'admin',
      firstName: 'Admin',
      lastName: 'Reviewer',
      emailVerified: true
    });

    const now = Date.now();
    const event = await Event.create({
      isTestData: true,
      organizerId: ownerOrganizer._id,
      slug: `phase5-review-${tag}-${stamp}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 80),
      referenceCode: `RV-${String(Date.now()).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`,
      title: `Phase5 Review Event ${tag} ${stamp}`.slice(0, 150),
      organiserName: 'Owner Organizer',
      description: 'Submission review guard test event',
      status: 'published',
      eventType: 'virtual',
      eventTypesAllowed: ['virtual'],
      raceDistances: ['5K'],
      registrationOpenAt: new Date(now - 24 * 60 * 60 * 1000),
      registrationCloseAt: new Date(now + 24 * 60 * 60 * 1000),
      eventStartAt: new Date(now - 2 * 60 * 60 * 1000),
      eventEndAt: new Date(now + 2 * 60 * 60 * 1000),
      proofTypesAllowed: ['gps', 'photo', 'manual'],
      waiverTemplate: DEFAULT_WAIVER_TEMPLATE,
      waiverVersion: 1
    });

    const registration = await Registration.create({
      eventId: event._id,
      userId: runner._id,
      participant: {
        firstName: runner.firstName,
        lastName: runner.lastName,
        email: runner.email,
        mobile: runner.mobile || '',
        country: runner.country || '',
        gender: runner.gender || '',
        emergencyContactName: runner.emergencyContactName || '',
        emergencyContactNumber: runner.emergencyContactNumber || '',
        runningGroup: ''
      },
      participationMode: 'virtual',
      raceDistance: '5K',
      status: 'confirmed',
      paymentStatus: 'paid',
      waiver: {
        accepted: true,
        version: 1,
        signature: `${runner.firstName} ${runner.lastName}`,
        acceptedAt: new Date(),
        templateSnapshot: DEFAULT_WAIVER_TEMPLATE,
        renderedSnapshot: DEFAULT_WAIVER_TEMPLATE
      },
      confirmationCode: `HR-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      registeredAt: new Date()
    });

    const submission = await Submission.create({
      registrationId: registration._id,
      eventId: event._id,
      runnerId: runner._id,
      participationMode: 'virtual',
      raceDistance: registration.raceDistance,
      distanceKm: 5,
      elapsedMs: 1800000,
      proofType: 'gps',
      proof: {
        url: 'https://example.com/result-proof.gpx',
        key: 'result-proof-key',
        mimeType: 'application/gpx+xml',
        size: 2048
      },
      proofNotes: '',
      status: options.submissionStatus || 'submitted',
      submissionCount: 1,
      submittedAt: new Date()
    });

    const fixture = { password, runner, ownerOrganizer, otherOrganizer, admin, event, registration, submission };
    seededFixtures.push(fixture);
    return fixture;
  } finally {
    await mongoose.disconnect();
  }
}

function buildUserId(prefix) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 100000)}`;
  return `${prefix}${stamp}`.slice(0, 22);
}

async function login(email, password) {
  const response = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }),
    redirect: 'manual'
  });
  assert.equal(response.status, 302);
  const setCookie = response.headers.get('set-cookie');
  assert.ok(setCookie);
  return setCookie.split(';')[0];
}

async function postForm(routePath, cookie, payload = {}) {
  const body = new URLSearchParams();
  Object.entries(payload).forEach(([key, value]) => {
    if (Array.isArray(value)) value.forEach((item) => body.append(key, item));
    else body.set(key, value);
  });
  return fetch(`${BASE_URL}${routePath}`, {
    method: 'POST',
    headers: {
      Cookie: cookie,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body,
    redirect: 'manual'
  });
}

async function waitForSessionReady(pathname, cookie) {
  const maxAttempts = 8;
  for (let i = 0; i < maxAttempts; i += 1) {
    const response = await fetch(`${BASE_URL}${pathname}`, {
      method: 'GET',
      headers: { Cookie: cookie },
      redirect: 'manual'
    });
    if (response.headers.get('location') !== '/login') return true;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  return false;
}

async function withDb(run) {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    return await run();
  } finally {
    await mongoose.disconnect();
  }
}

async function signIn(user, password, dashboard) {
  const cookie = await login(user.email, password);
  await waitForSessionReady(dashboard, cookie);
  return cookie;
}

const get = async (routePath, cookie) => {
  const response = await fetch(`${BASE_URL}${routePath}`, { headers: { Cookie: cookie }, redirect: 'manual' });
  return { status: response.status, html: await response.text() };
};

test('suggest, see it on every screen, accept it, and approve', async () => {
  const seed = await seedReviewData('suggest-flow');
  const base = `/organizer/events/${seed.event._id}`;
  const entry = `${base}/submissions/${seed.submission._id}`;
  const organiser = await signIn(seed.ownerOrganizer, seed.password, '/organizer/dashboard');
  const runner = await signIn(seed.runner, seed.password, '/runner/dashboard');

  const before = await get(`${entry}/review`, organiser);
  assert.equal(before.status, 200);
  assert.match(before.html, /Suggest a correction to the runner/);
  assert.match(before.html, /value="00:30:00"/);

  const sent = await postForm(`${entry}/edit-suggestions`, organiser, {
    elapsed: '00:30:40', distanceKm: '5.00', note: 'The screenshot shows 30:40.'
  });
  assert.equal(sent.status, 302);
  assert.match(sent.headers.get('location'), /type=success/);
  const suggestion = await withDb(() => Suggestion.findOne({ submissionId: seed.submission._id }).lean());
  assert.equal(suggestion.changes.length, 1);

  const pending = await get(`${entry}/review`, organiser);
  assert.match(pending.html, /Waiting for the runner/);
  assert.match(pending.html, /Withdraw suggestion/);
  assert.doesNotMatch(pending.html, /id="decision-approve"/);

  const queue = await get(`${base}/run-proofs/review?status=awaiting-runner`, organiser);
  assert.match(queue.html, /Awaiting runner/);
  assert.match(queue.html, new RegExp(`submissions/${seed.submission._id}/review`));
  const hub = await get('/organizer/submissions?suggestion=awaiting-runner', organiser);
  assert.equal(hub.status, 200);
  assert.match(hub.html, new RegExp(String(seed.submission._id)));
  const emptyHub = await get('/organizer/submissions?suggestion=declined', organiser);
  assert.doesNotMatch(emptyHub.html, new RegExp(`data-submission-id="${seed.submission._id}"`));

  const perRunner = await get(`${base}/registrants/${seed.registration._id}/submissions`, organiser);
  assert.match(perRunner.html, /Suggest edit/);
  assert.doesNotMatch(perRunner.html, /Edit values/);
  const direct = await postForm(`${base}/registrants/${seed.registration._id}/submissions/${seed.submission._id}/edit`, organiser, {
    distanceKm: '6', reason: 'Direct edit attempt'
  });
  assert.equal(direct.status, 403);

  const list = await get('/runner/submissions', runner);
  assert.match(list.html, /1 suggested edit to check/);
  const detail = await get(`/runner/submissions/${seed.submission._id}`, runner);
  assert.match(detail.html, /00:30:00/);
  assert.match(detail.html, /00:30:40/);
  assert.match(detail.html, /Accept change/);

  const other = await signIn(seed.otherOrganizer, seed.password, '/organizer/dashboard');
  const refused = await postForm(`${entry}/edit-suggestions/${suggestion._id}/withdraw`, other);
  assert.ok([403, 404].includes(refused.status));

  const answered = await postForm(
    `/runner/submissions/${seed.submission._id}/edit-suggestions/${suggestion._id}/respond`,
    runner,
    { decision: 'accept' }
  );
  assert.match(answered.headers.get('location'), /type=success/);
  const saved = await withDb(() => Submission.findById(seed.submission._id).lean());
  assert.equal(saved.elapsedMs, 1840000);
  assert.equal(saved.status, 'submitted');

  const confirmed = await get(`${base}/run-proofs/review?status=runner-confirmed`, organiser);
  assert.match(confirmed.html, new RegExp(`submissions/${seed.submission._id}/review`));
  const after = await get(`${entry}/review`, organiser);
  assert.match(after.html, /Runner confirmed/);
  assert.match(after.html, /id="decision-approve"/);
});

test('only a full admin corrects values directly, and the runner is told', async () => {
  const seed = await seedReviewData('suggest-admin');
  const admin = await signIn(seed.admin, seed.password, '/admin/dashboard');
  const correct = () => postForm(`/admin/submissions/${seed.submission._id}/correct`, admin, {
    distanceKm: '5.00', elapsedMs: '1900000', runLocation: '', correctionReason: 'Matched to the uploaded proof.'
  });

  const response = await correct();
  assert.equal(response.status, 200);
  const saved = await withDb(() => Submission.findById(seed.submission._id).lean());
  assert.equal(saved.elapsedMs, 1900000);
  assert.equal(saved.organizerCorrections.length, 1);
  assert.ok(await withDb(() => Notification.findOne({ userId: seed.runner._id, type: 'result_corrected' }).lean()));

  await withDb(() => User.updateOne({ _id: seed.admin._id }, { $set: { adminTier: 'support' } }));
  assert.equal((await correct()).status, 403);
});

test('an annotator suggests on any published event and can do nothing else', async () => {
  const seed = await seedReviewData('suggest-annotator');
  const helper = await seedReviewData('suggest-annotator-user');
  const annotator = helper.runner;
  const cookie = await signIn(annotator, helper.password, '/runner/dashboard');
  const entry = `/annotator/submissions/${seed.submission._id}`;

  assert.equal((await get('/annotator/submissions', cookie)).status, 403);
  await withDb(() => User.updateOne({ _id: annotator._id }, { $set: { isAnnotator: true } }));

  const queue = await get(`/annotator/submissions?eventId=${seed.event._id}`, cookie);
  assert.equal(queue.status, 200);
  assert.match(queue.html, new RegExp(entry));
  const page = await get(entry, cookie);
  assert.match(page.html, /Suggest a correction to the runner/);
  assert.doesNotMatch(page.html, new RegExp(seed.runner.email));
  assert.doesNotMatch(page.html, /09171234567|Review Emergency/);

  const sent = await postForm(`${entry}/edit-suggestions`, cookie, { elapsed: '00:30:40', note: 'The proof shows 30:40.' });
  assert.match(sent.headers.get('location'), /type=success/);
  const suggestion = await withDb(() => Suggestion.findOne({ submissionId: seed.submission._id }).lean());
  assert.equal(suggestion.proposerRole, 'annotator');

  const base = `/organizer/events/${seed.event._id}/submissions/${seed.submission._id}`;
  for (const action of ['approve', 'reject']) {
    const response = await postForm(`${base}/${action}`, cookie, { rejectionReason: 'not allowed here' });
    assert.notEqual(response.status, 200);
    assert.doesNotMatch(response.headers.get('location') || '', /type=success/);
  }
  assert.equal((await get(`${base}/review`, cookie)).status, 403);
  assert.equal((await withDb(() => Submission.findById(seed.submission._id).lean())).status, 'submitted');

  const organiser = await signIn(seed.ownerOrganizer, seed.password, '/organizer/dashboard');
  await postForm(`${base}/edit-suggestions/${suggestion._id}/withdraw`, organiser);
  assert.equal((await withDb(() => Suggestion.findById(suggestion._id).lean())).status, 'withdrawn');

  await withDb(() => Submission.updateOne({ _id: seed.submission._id }, { $set: { runnerId: annotator._id } }));
  assert.equal((await get(entry, cookie)).status, 404, 'own entries are hidden');
  await withDb(() => User.updateOne({ _id: annotator._id }, { $set: { isAnnotator: false } }));
  assert.equal((await get('/annotator/submissions', cookie)).status, 403);
});

test('the owner and an admin invite event annotators; acceptance opens only that event', async () => {
  const seed = await seedReviewData('suggest-event-annotator');
  const elsewhere = await seedReviewData('suggest-event-annotator-other');
  const helper = elsewhere.runner;
  const team = `/organizer/events/${seed.event._id}/annotators`;
  const entry = `/annotator/submissions/${seed.submission._id}`;
  const membershipFilter = { eventId: seed.event._id, userId: helper._id };
  const invite = (cookie) => postForm(team, cookie, { email: helper.email });
  const status = async () => (await withDb(() => EventAnnotator.findOne(membershipFilter).lean()))?.status;

  const helperCookie = await signIn(helper, elsewhere.password, '/runner/dashboard');
  const owner = await signIn(seed.ownerOrganizer, seed.password, '/organizer/dashboard');

  await invite(await signIn(seed.otherOrganizer, seed.password, '/organizer/dashboard'));
  await withDb(() => EventCoOrganizer.create({
    eventId: seed.event._id, userId: seed.otherOrganizer._id, invitedEmail: seed.otherOrganizer.email,
    status: 'active', invitedBy: seed.ownerOrganizer._id
  }));
  assert.equal((await invite(await signIn(seed.otherOrganizer, seed.password, '/organizer/dashboard'))).status, 403);
  assert.equal(await status(), undefined, 'only the owner or an admin invites');

  assert.match((await invite(owner)).headers.get('location'), /type=success/);
  assert.equal(await status(), 'pending');
  assert.equal((await get('/annotator/submissions', helperCookie)).status, 403, 'pending grants nothing');
  assert.match((await get(`/organizer/events/${seed.event._id}`, owner)).html, /Proof annotators/);

  const membership = await withDb(() => EventAnnotator.findOne(membershipFilter).lean());
  const account = `/annotator/invitations/account/${membership._id}`;
  assert.equal((await postForm(account, owner, { decision: 'accept' })).status, 403, 'wrong account');
  assert.match((await get(account, helperCookie)).html, /Accept invitation/);
  assert.match((await postForm(account, helperCookie, { decision: 'accept' })).headers.get('location'), /annotator\/submissions/);
  assert.equal(await status(), 'active');
  assert.equal((await postForm(account, helperCookie, { decision: 'decline' })).status, 400, 'answered once');

  const queue = await get('/annotator/submissions', helperCookie);
  assert.match(queue.html, new RegExp(entry));
  assert.doesNotMatch(queue.html, new RegExp(String(elsewhere.event._id)));
  assert.equal((await get(entry, helperCookie)).status, 200);
  assert.equal((await get(`/annotator/submissions/${elsewhere.submission._id}`, helperCookie)).status, 404);
  assert.equal((await get(`/organizer/events/${seed.event._id}/submissions/${seed.submission._id}/review`, helperCookie)).status, 403);
  const sent = await postForm(`${entry}/edit-suggestions`, helperCookie, { elapsed: '00:30:40', note: 'The proof shows 30:40.' });
  assert.match(sent.headers.get('location'), /type=success/);

  await postForm(`${team}/${membership._id}/revoke`, owner);
  assert.equal(await status(), 'revoked');
  assert.equal((await get(entry, helperCookie)).status, 403, 'removal is immediate');

  const admin = await signIn(seed.admin, seed.password, '/admin/dashboard');
  assert.match((await invite(admin)).headers.get('location'), /type=success/);
  await withDb(() => EventAnnotator.updateOne(membershipFilter, { $set: { expiresAt: new Date(Date.now() - 1000) } }));
  assert.equal((await postForm(account, helperCookie, { decision: 'accept' })).status, 400);
  assert.equal(await status(), 'expired');
  await withDb(() => Promise.all([
    EventAnnotator.deleteMany({ eventId: seed.event._id }),
    EventCoOrganizer.deleteMany({ eventId: seed.event._id })
  ]));
});

test('the review page keeps suggested edits in the decision column', async () => {
  const seed = await seedReviewData('suggest-clarify-tab');
  const owner = await signIn(seed.ownerOrganizer, seed.password, '/organizer/dashboard');
  const base = `/organizer/events/${seed.event._id}/submissions/${seed.submission._id}`;
  const decisionColumn = async () => (await get(`${base}/review`, owner)).html
    .split('<aside class="submission-review-actions"')[1].split('</aside>')[0];

  let column = await decisionColumn();
  const clarify = column.split('id="decision-clarify"')[1];
  assert.ok(clarify, 'a standard entry has a Clarify tab');
  assert.match(clarify, /Suggest a correction to the runner/);
  assert.doesNotMatch(clarify, /Request clarification/, 'only accumulated entries take a question');

  await postForm(`${base}/edit-suggestions`, owner, { elapsed: '00:30:40', note: 'The proof shows 30:40.' });
  column = await decisionColumn();
  assert.match(column, /Waiting for the runner/);
  assert.match(column, /Withdraw suggestion/);
  assert.doesNotMatch(column, /decision-clarify/);

  await withDb(() => Suggestion.updateMany({ eventId: seed.event._id }, { $set: { status: 'withdrawn' } }));
  await withDb(() => Submission.updateOne({ _id: seed.submission._id }, { $set: { status: 'approved' } }));
  column = await decisionColumn();
  assert.match(column, /Review history/);
  assert.match(column, /<details>\s*<summary>Suggest a correction/);
});
