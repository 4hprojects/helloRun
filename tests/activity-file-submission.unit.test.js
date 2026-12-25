'use strict';

// DB-free: every model and service the controller touches is replaced before it loads.
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

const shared = require('../src/controllers/page/_shared');
const duplicates = require('../src/services/ocr/activity-duplicate.service');
const serverOcr = require('../src/services/ocr/server-ocr.service');
const uploads = require('../src/services/upload.service');

const EVENT_REG = 'a'.repeat(24);
const PHOTO_REG = 'b'.repeat(24);
const ATTEMPT = 'attempt-12345678';
const calls = {};
let registrations;
let reused;
let sharedSignals;
let linkReused;
let linkSignals;

const chain = (value) => new Proxy({}, {
  get: (_target, key) => (key === 'then' ? (resolve, reject) => Promise.resolve(value).then(resolve, reject) : () => chain(value))
});
const event = (extra = {}) => ({
  _id: 'e'.repeat(24), title: 'Test Event', eventStartAt: new Date('2026-12-01'), eventEndAt: new Date('2026-12-31'), ...extra
});

shared.User.findById = () => chain({ _id: 'c'.repeat(24), role: 'runner', emailVerified: true, accountStatus: 'active', timezone: '' });
shared.Registration.find = (query) => chain(registrations.filter((item) => query._id.$in.includes(item._id)));
shared.Submission.find = () => chain([]);
shared.Submission.findOne = (query) => { calls.proofLookups.push(query); return chain(null); };
shared.AccumulatedActivitySubmission.find = () => chain([]);
shared.AccumulatedActivitySubmission.findOne = () => chain(null);
shared.isRunDateAlignedWithEvent = () => true;
shared.getEligibleRunnerRegistration = async () => ({});
shared.acquireSubmissionIdempotencyLock = async (key) => { calls.locks.push(key); return { release: async () => {} }; };
shared.createSubmission = async (input) => { calls.created.push(input); return { _id: 'd'.repeat(24), ...input }; };
uploads.uploadResultProofToR2 = async () => { calls.uploads += 1; return { url: 'https://r2.test/p.webp', key: 'p.webp' }; };
duplicates.hasRunnerSubmittedActivityUrl = async (input) => { calls.linkReuse.push(input); return linkReused; };
duplicates.findProviderActivityDuplicates = async () => linkSignals;
duplicates.hasRunnerSubmittedActivityFile = async (input) => { calls.reuse.push(input); return reused; };
duplicates.findSharedActivityFiles = async () => sharedSignals;
serverOcr.queueProofExtraction = async () => ({ queued: false });

const controller = require('../src/controllers/page/submission.controller');

const TCX = `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-12-20T00:00:00Z</Id>
<Lap StartTime="2026-12-20T00:00:00Z"><TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters></Lap>
<Creator><Name>COROS PACE 3</Name></Creator></Activity></Activities></TrainingCenterDatabase>`;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

let server;
let base;
test.before(async () => {
  process.env.CSRF_PROTECTION = '0';
  const app = express();
  app.use((req, _res, next) => { req.session = { userId: 'c'.repeat(24) }; next(); });
  app.post('/preview', uploads.uploadActivityFilePreview, controller.postActivityFilePreview);
  app.post('/submit/:registrationId', uploads.uploadResultProof, controller.postSubmitResult);
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => { server.closeAllConnections(); server.close(); delete process.env.ACTIVITY_FILE_IMPORT_ENABLED; delete process.env.ACTIVITY_URL_ENABLED; });
test.beforeEach(() => {
  process.env.ACTIVITY_FILE_IMPORT_ENABLED = 'true';
  Object.assign(calls, { proofLookups: [], locks: [], created: [], uploads: 0, reuse: [], linkReuse: [] });
  delete process.env.ACTIVITY_URL_ENABLED;
  linkReused = false;
  linkSignals = [];
  registrations = [
    { _id: EVENT_REG, eventId: event() },
    { _id: PHOTO_REG, eventId: event({ title: 'Photo Event', requireActivityScreenshot: true }) }
  ];
  reused = false;
  sharedSignals = [];
});

async function send(path, { file, image, fields = {} } = {}) {
  const body = new FormData();
  Object.entries(fields).forEach(([key, value]) => body.append(key, value));
  if (image) body.append('resultProofFile', new Blob([PNG], { type: 'image/png' }), 'run.png');
  if (file !== undefined) body.append('activityFile', new Blob([file]), 'run.tcx');
  const response = await fetch(base + path, { method: 'POST', body, headers: { Accept: 'application/json' } });
  return { status: response.status, body: await response.json() };
}
const submit = (options = {}, targets = [EVENT_REG]) => send(`/submit/${targets[0]}`, {
  ...options,
  fields: {
    selectedRegistrationIds: targets.join(','), submissionAttemptId: ATTEMPT, proofType: 'photo', runDate: '2026-12-20',
    distanceKm: '5', elapsedTime: '00:30:00', runLocation: 'Baguio', runType: 'run', ...options.fields
  }
});

test('preview returns form values only and saves nothing', async () => {
  const { status, body } = await send('/preview', { file: TCX });
  assert.equal(status, 200);
  assert.equal(body.activity.distanceKm, 5);
  assert.equal(body.activity.runDate, '2026-12-20');
  assert.equal('hash' in body.activity, false);
  assert.equal(calls.created.length + calls.uploads, 0);
  assert.equal((await send('/preview', { file: 'nope' })).status, 422);
});

test('a file alone is enough, uploads nothing and is stored as GPS evidence', async () => {
  const { body } = await submit({ file: TCX });
  assert.equal(body.success, true, body.message);
  const [created] = calls.created;
  assert.equal(created.proofType, 'gps');
  assert.deepEqual(created.proof, { url: '', key: '', mimeType: '', size: 0, hash: '' });
  assert.equal(created.activityEvidence.activityFile.distanceKm, 5);
  assert.equal(calls.uploads, 0);
  assert.equal(calls.proofLookups.length, 0);
  assert.equal(calls.locks.length, 1);
});

test('a file with a screenshot keeps both, and works for photo events', async () => {
  const { body } = await submit({ file: TCX, image: true }, [PHOTO_REG]);
  assert.equal(body.success, true, body.message);
  assert.equal(calls.uploads, 1);
  assert.equal(calls.created[0].proof.key, 'p.webp');
  assert.equal(calls.created[0].proofType, 'photo');
  assert.ok(calls.created[0].activityEvidence.activityFile);
});

test('one screenshot-only target blocks the whole file-only request before any write', async () => {
  const { body } = await submit({ file: TCX }, [EVENT_REG, PHOTO_REG]);
  assert.equal(body.code, 'SCREENSHOT_REQUIRED');
  assert.match(body.message, /Photo Event/);
  assert.equal(calls.created.length + calls.uploads + calls.locks.length, 0);
});

test('the server reads the file itself, so edited form values cannot change it', async () => {
  await submit({ file: TCX, fields: { distanceKm: '9', activityFile: '{"distanceKm":9}' } });
  assert.equal(calls.created[0].distanceKm, 9);
  assert.equal(calls.created[0].activityEvidence.activityFile.distanceKm, 5);
});

test('reused activities are refused and the current attempt is excluded', async () => {
  reused = true;
  const { body } = await submit({ file: TCX });
  assert.equal(body.code, 'DUPLICATE_ACTIVITY');
  assert.equal(calls.reuse[0].submissionAttemptId, ATTEMPT);
  assert.equal(calls.created.length, 0);
});

test("another runner's matching file is a review signal, not a rejection", async () => {
  sharedSignals = [{ kind: 'activity_file' }];
  const { body } = await submit({ file: TCX });
  assert.equal(body.success, true);
  assert.deepEqual(calls.created[0].activityEvidence.duplicateSignals, sharedSignals);
});

test('an unreadable file and missing evidence are explained', async () => {
  const bad = await submit({ file: 'nope' });
  assert.equal(bad.body.code, 'INVALID_ACTIVITY_FILE');
  assert.ok(bad.body.fieldErrors.activityFile);
  assert.equal((await submit()).body.code, 'PROOF_REQUIRED');
});

test('flag off: screenshots work as before and files are refused', async () => {
  process.env.ACTIVITY_FILE_IMPORT_ENABLED = 'false';
  assert.equal((await submit({ image: true })).body.success, true);
  assert.equal(calls.created[0].activityEvidence, undefined);
  assert.equal((await submit({ file: TCX })).body.success, false);
  assert.equal(calls.created.length, 1);
});

const LINK = 'https://www.strava.com/activities/123456?utm=x';
const submitLink = (activityUrl, targets) => {
  process.env.ACTIVITY_URL_ENABLED = 'true';
  return submit({ fields: { activityUrl } }, targets);
};

test('a link alone is enough, uploads nothing and stores the rebuilt link', async () => {
  const { body } = await submitLink(LINK);
  assert.equal(body.success, true, body.message);
  const [created] = calls.created;
  assert.equal(created.proofType, 'manual');
  assert.equal(created.proof.url, '');
  assert.equal(created.activityEvidence.parsed.normalizedUrl, 'https://www.strava.com/activities/123456');
  assert.equal(calls.uploads + calls.proofLookups.length, 0);
  assert.equal(calls.locks.length, 1);
  assert.equal(calls.linkReuse[0].providerActivityId, '123456');
  assert.equal(calls.linkReuse[0].submissionAttemptId, ATTEMPT);
});

test('a link does not replace a screenshot the event requires', async () => {
  const { body } = await submitLink(LINK, [EVENT_REG, PHOTO_REG]);
  assert.equal(body.code, 'SCREENSHOT_REQUIRED');
  assert.equal(calls.created.length + calls.locks.length, 0);
});

test('bad and short links are refused with a field error', async () => {
  const short = await submitLink('https://strava.app.link/abc');
  assert.equal(short.body.code, 'INVALID_ACTIVITY_URL');
  assert.match(short.body.fieldErrors.activityUrl, /address bar/);
  assert.equal((await submitLink('https://evil.example/activities/1')).body.code, 'INVALID_ACTIVITY_URL');
  assert.equal((await submitLink('   ')).body.code, 'PROOF_REQUIRED');
  assert.equal(calls.created.length, 0);
});

test("a runner cannot reuse a link, and another runner's link is a review signal", async () => {
  linkReused = true;
  assert.equal((await submitLink(LINK)).body.code, 'DUPLICATE_ACTIVITY');
  assert.equal(calls.created.length, 0);
  linkReused = false;
  linkSignals = [{ kind: 'provider_activity_id' }];
  assert.equal((await submitLink(LINK)).body.success, true);
  assert.deepEqual(calls.created[0].activityEvidence.duplicateSignals, linkSignals);
});

test('flag off: a link is not evidence', async () => {
  const { body } = await submit({ fields: { activityUrl: LINK } });
  assert.equal(body.code, 'PROOF_REQUIRED');
});
