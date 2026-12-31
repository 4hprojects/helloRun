'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
// Keep this feature fixture independent of shared award ledgers and provider services.
process.env.DATABASE_URL = '';
process.env.REDIS_URL = '';
process.env.YEAR_IN_MOTION_ENABLED = 'true';
const { startTestServer } = require('./helpers/test-server');
const User = require('../src/models/User');
const Submission = require('../src/models/Submission');
const Activity = require('../src/models/AccumulatedActivitySubmission');
const Registration = require('../src/models/Registration');
const Event = require('../src/models/Event');
const { Settings, Goal, Design, Job, Telemetry } = require('../src/models/YearInMotion');
const { getSummary } = require('../src/services/year-in-motion.service');
const { identityFields, legacyIdentityId } = require('../src/utils/year-in-motion-identity');
let server;
let owner;
let other;
let administrator;
let ids;
let session;
let otherSession;
const password = 'Isolated-yim-test-2026!';
const oid = () => new mongoose.Types.ObjectId();
const baseRow = (id, registrationId, canonicalActivityId, extra = {}) => ({ _id: id, runnerId: owner._id, registrationId, eventId: ids.event,
  canonicalActivityId, source: 'manual_upload', status: 'approved', distanceKm: 7, elapsedMs: 2100000, activityTiming: 'elapsed',
  runDate: new Date('2026-06-01T00:00:00Z'), runType: 'run', reviewedAt: new Date('2026-06-02T00:00:00Z'), updatedAt: new Date(), ...extra });
async function login(user) {
  const page = await fetch(`${server.baseUrl}/login`);
  const cookie = page.headers.get('set-cookie').split(';')[0];
  const html = await page.text();
  const token = /name="_csrf" value="([^"]+)"/.exec(html)?.[1];
  const response = await fetch(`${server.baseUrl}/login`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: user.email, password, _csrf: token }) });
  assert.equal(response.status, 302);
  const authenticatedCookie = response.headers.get('set-cookie').split(';')[0];
  const dashboard = await fetch(`${server.baseUrl}/runner/year-in-motion?year=2026`, { headers: { Cookie: authenticatedCookie } });
  const body = await dashboard.text();
  return { cookie: authenticatedCookie, csrf: /data-csrf="([^"]+)"/.exec(body)?.[1] };
}
function request(path, options = {}, credentials = session) {
  return fetch(`${server.baseUrl}${path}`, { redirect: 'manual', ...options, headers: { Cookie: credentials?.cookie || '', 'Content-Type': 'application/json', 'X-CSRF-Token': credentials?.csrf || '', ...options.headers }, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
}
test.before(async () => {
  assert.match(process.env.MONGODB_URI || '', /127\.0\.0\.1|localhost/);
  await mongoose.connect(process.env.MONGODB_URI);
  const suffix = Date.now();
  const passwordHash = await bcrypt.hash(password, 4);
  [owner, other, administrator] = await User.create(['owner', 'other', 'admin'].map((label) => ({ firstName: label, lastName: 'YimFixture', email: `yim-${label}-${suffix}@year-in-motion.test`, passwordHash, role: label === 'admin' ? 'admin' : 'runner', emailVerified: true, accountStatus: 'active' })));
  ids = { event: oid(), event2: oid(), event3: oid(), event4: oid(), first: oid(), second: oid(), third: oid(), fourth: oid(), a: oid(), b: oid(), c: oid(), restricted: oid() };
  await Event.collection.insertOne({ _id: ids.event, title: 'Synthetic Year in Motion event', slug: `yim-${suffix}`, status: 'published', virtualCompletionMode: 'one_time', updatedAt: new Date() });
  await Event.collection.insertMany([ids.event2, ids.event3, ids.event4].map((_id, index) => ({ _id, title: 'Synthetic Year in Motion event', slug: `yim-${suffix}-${index}`, status: 'published', virtualCompletionMode: 'one_time' })));
  await Registration.collection.insertMany([ids.first, ids.second, ids.third, ids.fourth].map((_id, index) => ({ _id, confirmationCode: `YIM-${suffix}-${index}`, userId: owner._id, eventId: [ids.event, ids.event2, ids.event3, ids.event4][index], status: 'confirmed', paymentStatus: 'paid' })));
  await Submission.collection.insertMany([baseRow(ids.a, ids.first, 'physical-one'), baseRow(ids.c, ids.third, 'physical-two', { eventId: ids.event3 }), baseRow(ids.restricted, ids.fourth, 'restricted', { eventId: ids.event4, source: 'manual_upload', stravaActivity: { id: 123 }, distanceKm: 99 })]);
  await Activity.collection.insertOne(baseRow(ids.b, ids.second, 'physical-one', { eventId: ids.event2 }));
  await Settings.create({ key: 'year-in-motion', enabled: true, exportEnabled: true, campaignEnabled: true, analyticsEnabled: true });
  server = await startTestServer({ port: 3193, env: { YEAR_IN_MOTION_ENABLED: 'true', CSRF_PROTECTION: '1', DATABASE_URL: '', REDIS_URL: '', TEST_UPLOAD_STORAGE: 'memory', SIGNUP_MIN_FORM_AGE_MS: '0', TURNSTILE_SITE_KEY: '', TURNSTILE_SECRET_KEY: '', RESEND_API_KEY: '' } });
  session = await login(owner);
  otherSession = await login(other);
});
test.after(async () => {
  if (server) await server.stop();
  if (ids) {
    await Submission.collection.deleteMany({ _id: { $in: [ids.a, ids.b, ids.c, ids.restricted] } });
    await Activity.collection.deleteMany({ _id: ids.b });
    await Registration.collection.deleteMany({ _id: { $in: [ids.first, ids.second, ids.third, ids.fourth] } });
    await Event.collection.deleteMany({ _id: { $in: [ids.event, ids.event2, ids.event3, ids.event4] } });
  }
  const userIds = [owner, other, administrator].filter(Boolean).map((user) => user._id);
  for (const Model of [Goal, Design, Job]) await Model.deleteMany({ runnerId: { $in: userIds } });
  await Settings.deleteOne({ key: 'year-in-motion' });
  await User.deleteMany({ _id: { $in: userIds } });
  await mongoose.disconnect();
});
test('real adapter deduplicates cross-model activity and excludes provider residues', async () => {
  const result = await getSummary(owner._id, 2026);
  assert.equal(result.metrics.distanceMeters, 14000);
  assert.equal(result.metrics.runs, 2);
  assert.equal(result.metrics.completedEvents, 3);
  await Submission.collection.updateOne({ _id: ids.restricted }, { $set: { stravaActivity: { name: 'Synthetic API residue with stripped identifiers' } } });
  assert.equal((await getSummary(owner._id, 2026)).metrics.distanceMeters, 14000);
  await Submission.collection.updateOne({ _id: ids.c }, { $set: { deletedAt: new Date() } });
  assert.equal((await getSummary(owner._id, 2026)).metrics.distanceMeters, 7000);
  await Submission.collection.updateOne({ _id: ids.c }, { $unset: { deletedAt: '' } });
});
test('current manual-file siblings count once and Strava link residues fail closed', async () => {
  const first = oid();
  const second = oid();
  const file = { hash: 'e'.repeat(64), elapsedMs: 2400000 };
  const entry = baseRow(first, ids.first, '', { activityFile: file, activityTiming: 'unknown', submissionAttemptId: 'synthetic-file-attempt' });
  try {
    await Activity.collection.insertOne(entry);
    await Activity.collection.insertOne({ ...entry, _id: second, registrationId: ids.second, eventId: ids.event2, canonicalActivityId: legacyIdentityId(entry) });
    const result = await getSummary(owner._id, 2026);
    assert.equal(result.metrics.runs, 3);
    assert.equal(result.metrics.distanceMeters, 21000);
    assert.equal(result.coverage.timedRuns, 2);
    await Submission.collection.updateOne({ _id: ids.c }, { $set: { activityUrl: { provider: 'strava', providerActivityId: 'synthetic-restricted' } } });
    assert.equal((await getSummary(owner._id, 2026)).metrics.distanceMeters, 14000);
  } finally {
    await Activity.collection.deleteOne({ _id: first });
    await Activity.collection.deleteOne({ _id: second });
    await Submission.collection.updateOne({ _id: ids.c }, { $unset: { activityUrl: '' } });
  }
});
test('owner-only summary ignores arbitrary runner ID, no-store and unauthenticated API deny', async () => {
  const own = await request(`/api/runner/year-in-motion/2026?runnerId=${other._id}`);
  assert.equal(own.status, 200);
  assert.match(own.headers.get('cache-control'), /no-store/);
  assert.equal((await own.json()).summary.metrics.runs, 2);
  const otherResponse = await request('/api/runner/year-in-motion/2026', {}, otherSession);
  assert.equal((await otherResponse.json()).summary.metrics.runs, 0);
  assert.equal((await request('/api/runner/year-in-motion/2026', {}, {})).status, 401);
});
test('goals enforce CSRF, bounds, optimistic versions and do not change registrations', async () => {
  const missing = await request('/api/runner/year-in-motion/2026/goal', { method: 'PUT', body: { version: 0, targetKm: 2027 }, headers: { 'X-CSRF-Token': '' } });
  assert.equal(missing.status, 403);
  const before = await Registration.countDocuments({ userId: owner._id });
  const saved = await request('/api/runner/year-in-motion/2026/goal', { method: 'PUT', body: { version: 0, targetKm: 2027 } });
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).targetMeters, 2027000);
  assert.equal((await request('/api/runner/year-in-motion/2026/goal', { method: 'PUT', body: { version: 0, targetKm: 10 } })).status, 409);
  assert.equal(await Registration.countDocuments({ userId: owner._id }), before);
});
test('Studio saves/deletes owner settings, rejects aliases and stale exports', async () => {
  assert.equal((await request('/api/runner/year-in-motion/2026/design', { method: 'PUT', body: { version: 0, settings: { alias: '<svg onload=alert(1)>' } } })).status, 400);
  const saved = await request('/api/runner/year-in-motion/2026/design', { method: 'PUT', body: { version: 0, settings: { alias: 'Synthetic Runner', showName: true } } });
  assert.equal(saved.status, 200);
  assert.equal((await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body: { revision: 'stale', settings: {} } })).status, 409);
  const result = await getSummary(owner._id, 2026);
  const exported = await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body: { revision: result.revision, settings: { size: 'landscape' } } });
  assert.equal(exported.status, 200);
  assert.equal(exported.headers.get('content-type'), 'image/png');
  const otherDesign = await request('/api/runner/year-in-motion/2026/design', {}, otherSession);
  assert.equal((await otherDesign.json()).version, 0);
  assert.equal((await request('/api/runner/year-in-motion/2026/design', { method: 'DELETE', body: { version: 1 } })).status, 200);
});
test('reversal preserves activity through surviving approval and invalidates revision', async () => {
  const first = await getSummary(owner._id, 2026);
  await Submission.collection.updateOne({ _id: ids.a }, { $set: { status: 'rejected', updatedAt: new Date() } });
  const second = await getSummary(owner._id, 2026);
  assert.equal(second.metrics.runs, 2);
  assert.notEqual(first.revision, second.revision);
  await Activity.collection.updateOne({ _id: ids.b }, { $set: { status: 'rejected', updatedAt: new Date() } });
  assert.equal((await getSummary(owner._id, 2026)).metrics.runs, 1);
  await Submission.collection.updateOne({ _id: ids.a }, { $set: { status: 'approved' } });
  await Activity.collection.updateOne({ _id: ids.b }, { $set: { status: 'approved' } });
});
test('public campaign cannot redirect externally; consent-off telemetry stores nothing; runner cannot access admin', async () => {
  const redirect = await request('/year-in-motion/c/https%3A%2F%2Fevil.example');
  assert.equal(redirect.headers.get('location'), '/year-in-motion');
  const before = await Telemetry.countDocuments();
  assert.equal((await request('/api/year-in-motion/events', { method: 'POST', body: { event: 'share_requested', alias: 'must not persist' } })).status, 204);
  assert.equal(await Telemetry.countDocuments(), before);
  assert.equal((await request('/admin/year-in-motion')).status, 403);
});
test('account role changes take effect before serving cached summaries', async () => {
  await User.updateOne({ _id: other._id }, { $set: { role: 'admin', adminTier: 'support' } });
  assert.equal((await request('/api/runner/year-in-motion/2026', {}, otherSession)).status, 403);
  assert.equal((await request('/admin/year-in-motion', {}, otherSession)).status, 403);
  await User.updateOne({ _id: other._id }, { $set: { role: 'runner' } });
});
test('concurrent goal saves have one winner; worker claims complete without exposing metrics', async () => {
  const responses = await Promise.all([20, 30].map((targetKm) => request('/api/runner/year-in-motion/2026/goal', { method: 'PUT', body: { version: 1, targetKm } })));
  assert.deepEqual(responses.map((response) => response.status).sort(), [200, 409]);
  const job = await Job.create({ key: `synthetic-${Date.now()}`, runnerId: owner._id, year: 2026 });
  await Promise.all([require('../src/workers/year-in-motion-worker').processBatch(), require('../src/workers/year-in-motion-worker').processBatch()]);
  const finished = await Job.findById(job._id).lean();
  assert.equal(finished.state, 'succeeded');
  assert.equal(finished.attempts, 1);
});
test('new identity metadata is additive and deterministic across event siblings', async () => {
  const input = baseRow(oid(), ids.first, '', { proof: { key: 'synthetic-stored-proof', hash: 'a'.repeat(64) } });
  const doc = new Submission({ ...input, raceDistance: '7K' });
  await doc.validate();
  assert.equal(doc.canonicalActivityId, identityFields(input).canonicalActivityId);
  assert.equal(doc.activityAttribution.strategy, 'calendar_date');
  const instant = new Submission({ ...input, _id: oid(), raceDistance: '7K', activityAttribution: { version: 1, strategy: 'instant', localDate: '' } });
  await instant.validate();
  assert.equal(instant.activityAttribution.strategy, 'instant');
});
test('identity migration dry-run preserves authority and apply/rerun preserve unknown legacy timing', async () => {
  const { spawn } = require('node:child_process');
  const migratedId = oid();
  const row = baseRow(migratedId, oid(), '', { status: 'rejected', runDate: new Date('2026-06-01T11:30:00Z'), activityTiming: 'unknown', submissionAttemptId: 'synthetic-migration-attempt', proof: { key: 'migration-proof', hash: 'b'.repeat(64) } });
  await Submission.collection.insertOne(row);
  const invoke = (args) => new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/scripts/backfill-year-in-motion.js', '--model=Submission', ...args], { env: { ...process.env, DATABASE_URL: '', REDIS_URL: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.once('error', reject);
    child.once('exit', (code) => code === 0 ? resolve(output) : reject(new Error(`Migration exited ${code}`)));
  });
  try {
    const before = await Submission.collection.findOne({ _id: migratedId });
    await invoke([]);
    assert.deepEqual(await Submission.collection.findOne({ _id: migratedId }), before);
    await invoke(['--apply']);
    const first = await Submission.collection.findOne({ _id: migratedId });
    assert.equal(first.canonicalActivityId, legacyIdentityId(row));
    assert.equal(first.activityTiming, 'unknown');
    assert.equal(first.activityAttribution, undefined);
    assert.equal(first.status, 'rejected');
    assert.equal(first.distanceKm, row.distanceKm);
    assert.equal(first.updatedAt.getTime(), before.updatedAt.getTime());
    await invoke(['--apply']);
    assert.deepEqual(await Submission.collection.findOne({ _id: migratedId }), first);
  } finally { await Submission.collection.deleteOne({ _id: migratedId }); }
});
test('bounded synthetic database benchmark records latency and indexed query plans', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const { performance } = require('node:perf_hooks');
  const extra = Array.from({ length: 9000 }, () => {
    const id = oid();
    return baseRow(id, ids.second, String(id), { eventId: ids.event2 });
  });
  await Activity.collection.insertMany(extra);
  try {
    await Activity.createIndexes();
    const warmups = [];
    for (let index = 0; index < 5; index += 1) {
      const start = performance.now();
      await getSummary(owner._id, 2026);
      warmups.push(performance.now() - start);
    }
    const times = [];
    for (let index = 0; index < 20; index += 1) {
      const start = performance.now();
      const result = await getSummary(owner._id, 2026);
      assert.equal(result.metrics.runs, 9002);
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const explain = await Activity.find({ runnerId: owner._id }).sort({ _id: 1 }).limit(10001).explain('executionStats');
    const stages = [];
    const inspect = (value) => { if (!value || typeof value !== 'object') return; if (value.stage) stages.push(value.stage); Object.values(value).forEach(inspect); };
    inspect(explain.queryPlanner.winningPlan);
    assert.ok(stages.includes('IXSCAN'));
    const output = path.resolve(process.env.YIM_BENCHMARK_OUTPUT || path.join(__dirname, '../tmp/year-in-motion-database-benchmarks.json'));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, `${JSON.stringify({ synthetic: true, node: process.version, warmups: warmups.length, coldFirstMs: warmups[0], samples: 20, activityRows: 9001, p50Ms: times[9], p95Ms: times[18], queryStages: [...new Set(stages)], examined: explain.executionStats.totalDocsExamined, returned: explain.executionStats.nReturned, scope: 'Local warm source validation plus compute; Redis disabled. Not staging.' }, null, 2)}\n`);
  } finally { await Activity.collection.deleteMany({ runnerId: owner._id, _id: { $in: extra.map((row) => row._id) } }); }
});
test('audited identity review links and separates only same-owner matching records', async (t) => {
  const audit = require('../src/services/critical-audit.service');
  const writes = [];
  t.mock.method(audit, 'recordCriticalAuditEvent', async (event) => writes.push(event));
  t.mock.method(audit, 'recordCriticalAuditEventInBackground', (event) => writes.push(event));
  const { reviewIdentity } = require('../src/services/year-in-motion-review.service');
  const firstId = String(ids.a);
  const secondId = String(ids.c);
  const before = await Submission.collection.findOne({ _id: ids.c });
  await reviewIdentity({ firstId, secondId, decision: 'linked', actor: String(administrator._id), reason: 'Synthetic reviewed duplicate proof' });
  assert.equal((await getSummary(owner._id, 2026)).metrics.runs, 1);
  assert.equal((await Submission.collection.findOne({ _id: ids.c })).distanceKm, before.distanceKm);
  // The duplicate includes a third linked event entry, so pair-only separation is refused.
  await assert.rejects(() => reviewIdentity({ firstId, secondId, decision: 'distinct', actor: String(administrator._id), reason: 'Synthetic split request' }), /complete identity group/);
  assert.ok(writes.some((row) => row.action === 'year_in_motion.identity_reviewed'));
  await Submission.collection.updateOne({ _id: ids.a }, { $set: { canonicalActivityId: 'physical-one' } });
  await Activity.collection.updateOne({ _id: ids.b }, { $set: { canonicalActivityId: 'physical-one' } });
  await Submission.collection.updateOne({ _id: ids.c }, { $set: { canonicalActivityId: 'physical-two' } });
  await Submission.collection.updateOne({ _id: ids.c }, { $set: { runnerId: other._id } });
  await assert.rejects(() => reviewIdentity({ firstId, secondId, decision: 'linked', actor: String(administrator._id), reason: 'Synthetic cross-owner negative test' }), /same runner/);
  await Submission.collection.updateOne({ _id: ids.c }, { $set: { runnerId: owner._id } });
});
test('campaign signup counts persisted accounts once and never counts rejected signup', async () => {
  const cookies = new Map();
  const email = `yim-signup-${Date.now()}@year-in-motion.test`;
  const before = new Set((await Telemetry.find().select('_id').lean()).map((row) => String(row._id)));
  const anonymous = async (url, body) => {
    const response = await fetch(`${server.baseUrl}${url}`, { redirect: 'manual', method: body ? 'POST' : 'GET', headers: { Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '), 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'YearInMotionFixtureBrowser' }, body: body ? new URLSearchParams(body) : undefined });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';')[0]; const separator = pair.indexOf('=');
      cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  };
  const form = async () => {
    const html = await (await anonymous('/signup')).text();
    return Object.fromEntries(['_csrf', 'signupStartedAt', 'signupFormToken'].map((name) => [name, new RegExp(`name="${name}"\\s+value="([^"]+)"`).exec(html)?.[1]]));
  };
  try {
    const initial = await form();
    assert.equal((await anonymous('/cookie-preferences', { _csrf: initial._csrf, action: 'accept_all' })).status, 302);
    assert.equal((await anonymous('/year-in-motion/c/yim-2026')).status, 302);
    const count = () => Telemetry.countDocuments({ event: 'signup_completed' });
    const previous = await count();
    const details = { firstName: 'Synthetic', lastName: 'Signup', email, password, confirmPassword: password, role: 'runner' };
    await anonymous('/signup', { ...await form(), ...details });
    assert.equal(await User.countDocuments({ email }), 0);
    assert.equal(await count(), previous);
    const created = await anonymous('/signup', { ...await form(), ...details, agreeTerms: 'on' });
    assert.equal(created.status, 302);
    assert.match(created.headers.get('location'), /verify-email-sent/);
    assert.equal(await User.countDocuments({ email }), 1);
    assert.equal(await count(), previous + 1);
    await anonymous('/signup', { ...await form(), ...details, agreeTerms: 'on' });
    assert.equal(await User.countDocuments({ email }), 1);
    assert.equal(await count(), previous + 1);
  } finally {
    await User.deleteMany({ email });
    const added = (await Telemetry.find().select('_id').lean()).filter((row) => !before.has(String(row._id)));
    await Telemetry.deleteMany({ _id: { $in: added.map((row) => row._id) } });
  }
});
test('kill switch closes private routes while public QR destination remains useful', async () => {
  await Settings.updateOne({ key: 'year-in-motion' }, { $set: { enabled: false } });
  assert.equal((await request('/api/runner/year-in-motion/2026')).status, 404);
  assert.equal((await request('/year-in-motion')).status, 200);
  await Settings.updateOne({ key: 'year-in-motion' }, { $set: { enabled: true } });
});
test('export attempts stop at ten per runner per ten minutes', async () => {
  for (let index = 0; index < 10; index += 1) {
    const response = await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body: { revision: 'stale', settings: {} } }, otherSession);
    assert.equal(response.status, 409);
  }
  const blocked = await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body: { revision: 'stale', settings: {} } }, otherSession);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get('retry-after'), '600');
});
test('account cleanup removes only the selected owner goals, designs and derived jobs', async () => {
  await Goal.create({ runnerId: other._id, year: 2026, targetMeters: 10000 });
  await require('../src/services/year-in-motion.service').removeOwnedData([owner._id]);
  assert.equal(await Goal.countDocuments({ runnerId: owner._id }), 0);
  assert.equal(await Design.countDocuments({ runnerId: owner._id }), 0);
  assert.equal(await Job.countDocuments({ runnerId: owner._id }), 0);
  assert.equal(await Goal.countDocuments({ runnerId: other._id }), 1);
});

test('real adapter and owner API retain running totals while counting duplicate walks once', async () => {
  const first = oid(); const second = oid();
  try {
    await Activity.collection.insertMany([
      baseRow(first, ids.first, 'walking-identity', { runType: 'walk', distanceKm: 3 }),
      baseRow(second, ids.second, 'walking-identity', { eventId: ids.event2, runType: 'walk', distanceKm: 3 })
    ]);
    const result = await getSummary(owner._id, 2026);
    assert.equal(result.metrics.distanceMeters, 14000);
    assert.equal(result.metrics.runs, 2);
    assert.equal(result.metrics.walkingDistanceMeters, 3000);
    assert.equal(result.metrics.walks, 1);
    assert.equal(result.months[5].walkingDistanceMeters, 3000);
    const response = await request('/api/runner/year-in-motion/2026');
    assert.equal(response.status, 200);
    assert.equal((await response.json()).summary.metrics.walks, 1);
    const preview = await request('/api/runner/year-in-motion/2026/preview', { method: 'POST', body: { revision: result.revision, settings: { metrics: ['walkingDistanceMeters', 'walks'] } } });
    assert.equal(preview.status, 200);
    assert.match(preview.headers.get('content-type'), /image\/png/);
  } finally {
    await Activity.collection.deleteMany({ _id: { $in: [first, second] } });
  }
});

test('highlight exports validate recap and goal revisions, card availability and sizes', async () => {
  await Goal.deleteMany({ runnerId: owner._id });
  await Goal.create({ runnerId: owner._id, year: 2026, targetMeters: 100000, version: 1 });
  try {
    const s = await getSummary(owner._id, 2026);
    const body = { revision: s.revision, recapRevision: s.recap.revision, card: 'overview', settings: { size: 'square' } };
    assert.equal((await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body: { ...body, recapRevision: 'stale' } })).status, 409);
    for (const card of ['private-proof', 'walking']) assert.equal((await request('/api/runner/year-in-motion/2026/preview', { method: 'POST', body: { ...body, card } })).status, 400);
    assert.equal((await request('/api/runner/year-in-motion/2026/preview', { method: 'POST', body: { ...body, settings: { size: 'landscape' } } })).status, 400);
    const response = await request('/api/runner/year-in-motion/2026/export', { method: 'POST', body });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-disposition'), /2026-overview.png/);
    await Goal.updateOne({ runnerId: owner._id, year: 2026 }, { $set: { targetMeters: 200000 }, $inc: { version: 1 } });
    assert.equal((await getSummary(owner._id, 2026)).revision, s.revision);
    assert.equal((await request('/api/runner/year-in-motion/2026/preview', { method: 'POST', body })).status, 409);
  } finally { await Goal.deleteMany({ runnerId: owner._id }); }
});
test('campaign-off landing retains private entry and preserves the selected year through login', async () => {
  await Settings.updateOne({ key: 'year-in-motion' }, { $set: { enabled: true, campaignEnabled: false, analyticsEnabled: false } });
  try {
    const landing = await fetch(`${server.baseUrl}/year-in-motion?year=2026`);
    const html = await landing.text();
    assert.equal(landing.status, 200);
    assert.match(html, /Open my Year in Motion/);
    assert.match(html, /\/year-in-motion\/open\?year=2026/);
    assert.match(html, /run and walk/);
    const open = await fetch(`${server.baseUrl}/year-in-motion/open?year=2026`, { redirect: 'manual' });
    assert.equal(open.headers.get('location'), '/runner/year-in-motion?year=2026');
    const signedOut = await fetch(`${server.baseUrl}/runner/year-in-motion?year=2026`, { redirect: 'manual' });
    assert.equal(signedOut.headers.get('location'), '/login');
    const cookie = signedOut.headers.get('set-cookie').split(';')[0];
    const loginPage = await fetch(`${server.baseUrl}/login`, { headers: { Cookie: cookie } });
    const loginHtml = await loginPage.text();
    const csrf = /name="_csrf" value="([^"]+)"/.exec(loginHtml)?.[1];
    const loginResponse = await fetch(`${server.baseUrl}/login`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: owner.email, password, _csrf: csrf }) });
    assert.equal(loginResponse.headers.get('location'), '/runner/year-in-motion?year=2026');
    assert.equal((await fetch(`${server.baseUrl}/year-in-motion/open?year=https://invalid.example`, { redirect: 'manual' })).status, 400);
  } finally { await Settings.updateOne({ key: 'year-in-motion' }, { $set: { campaignEnabled: true, analyticsEnabled: true } }); }
});
