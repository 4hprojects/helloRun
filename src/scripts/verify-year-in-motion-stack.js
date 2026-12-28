'use strict';

// Dedicated loopback rehearsal. Uses real stores and synthetic records only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { assertTestDatabasesAreSafe } = require('./test-db-guard');
assertTestDatabasesAreSafe(['year-in-motion-phase8-rehearsal']);
for (const name of ['MONGODB_URI', 'DATABASE_URL']) {
  const url = new URL(process.env[name] || 'invalid:');
  assert.ok(['127.0.0.1', 'localhost'].includes(url.hostname));
  assert.equal(url.pathname, '/hellorun_yim_phase8_test');
}
assert.equal(new URL(process.env.REDIS_URL || 'invalid:').port, '6382');
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(process.env.REDIS_URL).hostname));
process.env.YEAR_IN_MOTION_ENABLED = 'true';
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const sharp = require('sharp');
const User = require('../models/User');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const Activity = require('../models/AccumulatedActivitySubmission');
const service = require('../services/year-in-motion.service');
const { Job } = require('../models/YearInMotion');
const { getPostgresClient, closePostgresClient } = require('../db/postgres');
const { getRedisClient } = require('../config/redis');
const { syncAppUserFromMongoUser } = require('../services/user-bridge.service');
const { recordCriticalAuditEvent } = require('../services/critical-audit.service');
const { reviewIdentity } = require('../services/year-in-motion-review.service');
const { startTestServer } = require('../../tests/helpers/test-server');
const { Settings } = require('../models/YearInMotion');
const output = path.resolve(__dirname, '../../docs/plans/year-in-motion/evidence/phase8-stack.json');
const password = 'Synthetic-phase8-2026-only!';
const oid = () => new mongoose.Types.ObjectId();
const ids = { users: [oid(), oid(), oid()], events: [oid(), oid(), oid()], registrations: [oid(), oid(), oid()], sources: [oid(), oid(), oid()] };
const badgeId = randomUUID();
const awardId = randomUUID();
const auditKey = `yim-phase8-${randomUUID()}`;
let server;
let failureServer;
let restoredServer;
let restoreName;
let redisPaused = false;
let sql;
let redis;
let users;
const checks = [];
const measurements = {};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function check(name, action) {
  const start = performance.now();
  try { await action(); checks.push({ name, status: 'passed', durationMs: performance.now() - start }); console.log(`PASS ${name}`); }
  catch (error) { checks.push({ name, status: 'failed', message: error.message, durationMs: performance.now() - start }); throw error; }
}
async function until(predicate) {
  for (let index = 0; index < 100; index += 1) { if (await predicate()) return; await pause(30); }
  throw new Error('Rehearsal condition did not become ready.');
}
async function login(user, app = server) {
  const page = await fetch(`${app.baseUrl}/login`);
  const cookie = page.headers.getSetCookie()[0].split(';')[0];
  const token = /name="_csrf" value="([^"]+)"/.exec(await page.text())?.[1];
  const response = await fetch(`${app.baseUrl}/login`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: user.email, password, _csrf: token }) });
  assert.equal(response.status, 302);
  const authenticated = response.headers.getSetCookie()[0].split(';')[0];
  const destination = user.role === 'admin' ? '/admin/year-in-motion' : '/runner/year-in-motion?year=2026';
  const html = await (await fetch(`${app.baseUrl}${destination}`, { headers: { Cookie: authenticated } })).text();
  return { cookie: authenticated, csrf: /(?:data-csrf|name="_csrf" value)="([^"]+)"/.exec(html)?.[1] };
}
async function request(route, credentials, body, app = server, method = 'POST') {
  return fetch(`${app.baseUrl}${route}`, { method: body === undefined ? 'GET' : method, redirect: 'manual',
    headers: { Cookie: credentials.cookie, 'X-CSRF-Token': credentials.csrf, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(4000) });
}
async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  sql = getPostgresClient(); redis = getRedisClient();
  await until(() => redis.status === 'ready');
  await check('dedicated stores and canonical migrations', async () => {
    assert.equal((await sql`select current_database() as name`)[0].name, 'hellorun_yim_phase8_test');
    const canonical = fs.readdirSync(path.resolve(__dirname, '../db/migrations')).filter((name) => name.endsWith('.sql')).sort();
    assert.deepEqual((await sql`select filename from schema_migrations order by filename`).map((row) => row.filename), canonical);
    assert.equal(await redis.ping(), 'PONG');
  });
  const hash = await bcrypt.hash(password, 4);
  users = await User.create(ids.users.map((_id, index) => ({ _id, firstName: 'Synthetic', lastName: 'PhaseEight', email: `yim-phase8-${_id}@rehearsal.test`, passwordHash: hash,
    role: index === 2 ? 'admin' : 'runner', adminTier: index === 2 ? 'full' : undefined, emailVerified: true, accountStatus: 'active' })));
  await Event.collection.insertMany(ids.events.map((_id) => ({ _id, slug: `synthetic-phase8-${_id}`, title: 'Synthetic phase 8', status: 'published', virtualCompletionMode: 'one_time' })));
  await Registration.collection.insertMany(ids.registrations.map((_id, index) => ({ _id, userId: ids.users[0], eventId: ids.events[index], status: 'confirmed', paymentStatus: 'paid', confirmationCode: `P8-${_id}` })));
  const source = (index, canonical) => ({ _id: ids.sources[index], runnerId: ids.users[0], registrationId: ids.registrations[index], eventId: ids.events[index], canonicalActivityId: canonical,
    source: 'manual_upload', status: 'approved', distanceKm: 7, elapsedMs: 2100000, activityTiming: 'elapsed', runType: 'run',
    runDate: new Date('2026-06-01T00:00:00Z'), reviewedAt: new Date('2026-06-02T00:00:00Z') });
  await Submission.collection.insertMany([source(0, 'phase8-one'), source(2, 'phase8-two')]);
  await Activity.collection.insertOne(source(1, 'phase8-one'));
  const appUser = await syncAppUserFromMongoUser(users[0]);
  await syncAppUserFromMongoUser(users[2]);
  await sql`insert into badge_definitions (id, badge_code, name, badge_scope, badge_type, requirement_type) values (${badgeId}, ${`yim-phase8-${badgeId}`}, 'Synthetic phase 8 award', 'event', 'finisher', 'event_result_verified')`;
  await sql`insert into user_badges (id, runner_user_id, badge_definition_id, mongo_user_id, mongo_registration_id, mongo_submission_id, earned_at, source) values (${awardId}, ${appUser.id}, ${badgeId}, ${String(ids.users[0])}, ${String(ids.registrations[0])}, ${String(ids.sources[0])}, '2026-06-02T00:00:00Z', 'system_auto_award')`;
  await Settings.create({ key: 'year-in-motion', enabled: true, exportEnabled: true });
  await check('real PostgreSQL award and 14 km dedup parity', async () => {
    const summary = await service.getSummary(ids.users[0], 2026);
    assert.equal(summary.metrics.distanceMeters, 14000); assert.equal(summary.metrics.runs, 2);
    assert.equal(summary.metrics.completedEvents, 3); assert.equal(summary.metrics.badges, 1);
  });
  await check('real Redis owner isolation and source invalidation', async () => {
    const first = await service.getSummary(ids.users[0], 2026);
    const hits = service.health.cacheHits;
    await service.getSummary(ids.users[0], 2026); assert.ok(service.health.cacheHits > hits);
    assert.equal((await service.getSummary(ids.users[1], 2026)).metrics.runs, 0);
    await Submission.collection.updateOne({ _id: ids.sources[0] }, { $set: { status: 'rejected' } });
    const reversed = await service.getSummary(ids.users[0], 2026);
    assert.equal(reversed.metrics.distanceMeters, 14000); assert.notEqual(reversed.revision, first.revision);
    await Activity.collection.updateOne({ _id: ids.sources[1] }, { $set: { status: 'rejected' } });
    assert.equal((await service.getSummary(ids.users[0], 2026)).metrics.distanceMeters, 7000);
    await Submission.collection.updateOne({ _id: ids.sources[0] }, { $set: { status: 'approved' } });
    await Activity.collection.updateOne({ _id: ids.sources[1] }, { $set: { status: 'approved' } });
  });
  await check('real award revocation invalidates cached count', async () => {
    const before = await service.getSummary(ids.users[0], 2026);
    await sql`update user_badges set verification_status = 'revoked' where id = ${awardId}`;
    const after = await service.getSummary(ids.users[0], 2026);
    assert.equal(after.metrics.badges, 0); assert.notEqual(after.revision, before.revision);
    await sql`update user_badges set verification_status = 'verified' where id = ${awardId}`;
  });
  await check('real audited Mongo transaction preserves event credit', async () => {
    const input = { actorMongoUserId: String(ids.users[2]), action: 'year_in_motion.phase8_rehearsal', targetType: 'year_in_motion', targetId: String(ids.sources[0]), idempotencyKey: auditKey };
    await recordCriticalAuditEvent(input); await recordCriticalAuditEvent(input);
    assert.equal((await sql`select count(*)::int as count from audit_critical where idempotency_key = ${auditKey}`)[0].count, 1);
    await reviewIdentity({ firstId: String(ids.sources[0]), secondId: String(ids.sources[2]), actor: String(ids.users[2]), decision: 'linked', reason: 'Synthetic isolated phase 8 identity correction' });
    assert.equal((await service.getSummary(ids.users[0], 2026)).metrics.runs, 1);
    assert.equal((await service.getSummary(ids.users[0], 2026)).metrics.completedEvents, 3);
    await until(async () => (await sql`select count(*)::int as count from audit_critical where actor_mongo_user_id = ${String(ids.users[2])} and action = 'year_in_motion.identity_reviewed'`)[0].count === 1);
    await Submission.collection.updateOne({ _id: ids.sources[0] }, { $set: { canonicalActivityId: 'phase8-one' }, $unset: { activityIdentityReview: '' } });
    await Activity.collection.updateOne({ _id: ids.sources[1] }, { $set: { canonicalActivityId: 'phase8-one' }, $unset: { activityIdentityReview: '' } });
    await Submission.collection.updateOne({ _id: ids.sources[2] }, { $set: { canonicalActivityId: 'phase8-two' }, $unset: { activityIdentityReview: '' } });
  });
  const appEnv = { ...process.env, YEAR_IN_MOTION_ENABLED: 'true', CSRF_PROTECTION: '1', TEST_UPLOAD_STORAGE: 'memory', RESEND_API_KEY: '', TURNSTILE_SITE_KEY: '', TURNSTILE_SECRET_KEY: '', SENTRY_DSN: '' };
  server = await startTestServer({ port: 34210, env: appEnv });
  const owner = await login(users[0]); const admin = await login(users[2]);
  await check('real-stack HTML and JSON parity with CSRF', async () => {
    const summary = await request('/api/runner/year-in-motion/2026', owner);
    assert.equal(summary.status, 200); assert.match(summary.headers.get('cache-control'), /no-store/);
    assert.equal((await summary.json()).summary.metrics.badges, 1);
    assert.equal((await request('/api/runner/year-in-motion/2026/goal', { ...owner, csrf: '' }, { version: 0, targetKm: 2027 }, server, 'PUT')).status, 403);
    const before = await Registration.countDocuments({ userId: ids.users[0] });
    assert.equal((await request('/api/runner/year-in-motion/2026/goal', owner, { version: 0, targetKm: 2027 }, server, 'PUT')).status, 200);
    assert.equal(await Registration.countDocuments({ userId: ids.users[0] }), before);
  });
  await check('four real-stack direct PNG downloads', async () => {
    const timings = [];
    for (const [size, dimensions] of Object.entries(service.SIZES)) {
      const summary = (await (await request('/api/runner/year-in-motion/2026', owner)).json()).summary;
      const start = performance.now();
      const response = await request('/api/runner/year-in-motion/2026/export', owner, { revision: summary.revision, settings: { size } });
      assert.equal(response.status, 200); assert.equal(response.headers.get('content-type'), 'image/png');
      const image = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
      assert.deepEqual([image.width, image.height], dimensions); timings.push(performance.now() - start);
    }
    measurements.httpExport = { samples: timings.length, p50Ms: timings.slice().sort((a, b) => a - b)[1], p95Ms: Math.max(...timings) };
    assert.ok(measurements.httpExport.p95Ms <= 5000);
  });
  await check('real HTTP render concurrency rejects excess work', async () => {
    const summary = (await (await request('/api/runner/year-in-motion/2026', owner)).json()).summary;
    const results = await Promise.all(Array.from({ length: 8 }, async () => {
      const response = await request('/api/runner/year-in-motion/2026/preview', owner, { revision: summary.revision, settings: { size: 'story' } });
      if (response.status === 200) { await response.arrayBuffer(); return 'rendered'; }
      assert.equal(response.status, 429); assert.match((await response.json()).message, /rendering is busy/); return 'rejected';
    }));
    assert.ok(results.includes('rendered')); assert.ok(results.includes('rejected'));
    measurements.previewConcurrency = { requests: results.length, rendered: results.filter((value) => value === 'rendered').length, rejected: results.filter((value) => value === 'rejected').length };
    const status = fs.readFileSync(`/proc/${server.process.pid}/status`, 'utf8');
    measurements.serverMemoryKiB = { rss: Number(/^VmRSS:\s+(\d+)/m.exec(status)[1]), highWaterMark: Number(/^VmHWM:\s+(\d+)/m.exec(status)[1]) };
  });
  await check('audited flag rollback and stale-admin-version rejection', async () => {
    assert.equal((await request('/admin/year-in-motion/settings', admin, { version: 1, enabled: 'on', publicCopy: 'Synthetic isolated rehearsal', reason: 'Disable synthetic export for rollback proof' })).status, 302);
    assert.equal((await request('/admin/year-in-motion/settings', admin, { version: 1, enabled: 'on', publicCopy: 'Synthetic isolated rehearsal', reason: 'Synthetic stale version negative check' })).status, 409);
    assert.equal((await request('/api/runner/year-in-motion/2026/preview', owner, { revision: 'stale', settings: {} })).status, 503);
    await until(async () => (await sql`select count(*)::int as count from audit_critical where actor_mongo_user_id = ${String(ids.users[2])} and action = 'year_in_motion.settings_changed'`)[0].count === 1);
    await Settings.updateOne({ key: 'year-in-motion' }, { $set: { enabled: false } });
    assert.equal((await request('/api/runner/year-in-motion/2026', owner)).status, 404);
    assert.equal((await request('/year-in-motion', owner)).status, 200);
    await Settings.updateOne({ key: 'year-in-motion' }, { $set: { enabled: true, exportEnabled: true } });
  });
  await check('PostgreSQL outage blocks unaudited flag writes', async () => {
    const failedUrl = new URL(process.env.DATABASE_URL); failedUrl.port = '1';
    failureServer = await startTestServer({ port: 34211, env: { ...appEnv, DATABASE_URL: failedUrl.href, POSTGRES_CONNECT_TIMEOUT: '0.25', POSTGRES_STATEMENT_TIMEOUT: '250' } });
    const credentials = await login(users[2], failureServer);
    const previous = await service.getSettings();
    assert.equal((await request('/admin/year-in-motion/settings', credentials, { version: previous.version, publicCopy: 'Synthetic rejected unaudited write', reason: 'Synthetic audit outage negative check' }, failureServer)).status, 503);
    assert.equal((await service.getSettings()).version, previous.version);
    await failureServer.stop(); failureServer = null;
  });
  await check('Redis stalled connection falls back within four seconds', async () => {
    execFileSync('docker', ['pause', 'hellorun-yim-phase8-redis'], { stdio: 'ignore' }); redisPaused = true;
    try {
      const response = await request('/api/runner/year-in-motion/2026', owner);
      assert.equal(response.status, 200); assert.equal((await response.json()).summary.metrics.distanceMeters, 14000);
    } finally {
      execFileSync('docker', ['unpause', 'hellorun-yim-phase8-redis'], { stdio: 'ignore' }); redisPaused = false;
    }
  });
  await check('Redis-backed export quota is per owner across sessions', async () => {
    const secondSession = await login(users[0]);
    for (let index = 0; index < 6; index += 1) assert.equal((await request('/api/runner/year-in-motion/2026/export', index % 2 ? owner : secondSession, { revision: 'stale', settings: {} })).status, 409);
    assert.equal((await request('/api/runner/year-in-motion/2026/export', secondSession, { revision: 'stale', settings: {} })).status, 429);
  });
  await check('isolated Mongo/PostgreSQL backup restores a working private summary', async () => {
    restoreName = `hellorun_yim_phase8_restore_${Date.now()}_test`;
    assert.match(restoreName, /^hellorun_yim_phase8_restore_\d+_test$/);
    const folder = path.resolve(__dirname, '../../tmp/year-in-motion-phase8-backup');
    fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
    const pgDump = execFileSync('docker', ['exec', 'hellorun-development-postgres-1', 'pg_dump', '-U', 'hellorun_dev', '-d', 'hellorun_yim_phase8_test', '-Fc'], { maxBuffer: 32 * 1024 * 1024 });
    const mongoDump = execFileSync('docker', ['exec', 'hellorun-development-mongo-1', 'mongodump', '--uri=mongodb://127.0.0.1:27017/hellorun_yim_phase8_test?directConnection=true', '--archive'], { maxBuffer: 32 * 1024 * 1024, stdio: ['pipe', 'pipe', 'ignore'] });
    fs.writeFileSync(path.join(folder, 'postgres.dump'), pgDump, { mode: 0o600 });
    fs.writeFileSync(path.join(folder, 'mongo.archive'), mongoDump, { mode: 0o600 });
    await sql`create database ${sql(restoreName)}`;
    execFileSync('docker', ['exec', '-i', 'hellorun-development-postgres-1', 'pg_restore', '--no-owner', '--no-acl', '-U', 'hellorun_dev', '-d', restoreName], { input: pgDump, stdio: ['pipe', 'pipe', 'ignore'] });
    execFileSync('docker', ['exec', '-i', 'hellorun-development-mongo-1', 'mongorestore', '--uri=mongodb://127.0.0.1:27017/?directConnection=true', '--archive', '--nsInclude=hellorun_yim_phase8_test.*', '--nsFrom=hellorun_yim_phase8_test.*', `--nsTo=${restoreName}.*`], { input: mongoDump, stdio: ['pipe', 'pipe', 'ignore'] });
    const restoredMongo = new URL(process.env.MONGODB_URI); restoredMongo.pathname = `/${restoreName}`;
    const restoredPostgres = new URL(process.env.DATABASE_URL); restoredPostgres.pathname = `/${restoreName}`;
    restoredServer = await startTestServer({ port: 34212, env: { ...appEnv, MONGODB_URI: restoredMongo.href, DATABASE_URL: restoredPostgres.href, REDIS_URL: 'redis://127.0.0.1:6382/1' } });
    const credentials = await login(users[0], restoredServer);
    const result = await request('/api/runner/year-in-motion/2026', credentials, undefined, restoredServer);
    assert.equal(result.status, 200); const summary = (await result.json()).summary;
    assert.equal(summary.metrics.distanceMeters, 14000); assert.equal(summary.metrics.runs, 2); assert.equal(summary.metrics.badges, 1);
    assert.equal(summary.goal.targetMeters, 2027000);
    measurements.backup = { postgresBytes: pgDump.length, mongoBytes: mongoDump.length, restoredDistanceMeters: summary.metrics.distanceMeters, restoredBadges: summary.metrics.badges, restoredGoalMeters: summary.goal.targetMeters };
    await restoredServer.stop(); restoredServer = null;
    const connection = await mongoose.createConnection(restoredMongo.href).asPromise(); await connection.dropDatabase(); await connection.close();
    await sql`drop database ${sql(restoreName)}`; restoreName = null;
  });
  await check('source authority survives rehearsal and scoped derived deletion', async () => {
    assert.equal((await service.getSummary(ids.users[0], 2026)).metrics.distanceMeters, 14000);
    assert.equal(await Registration.countDocuments({ userId: ids.users[0] }), 3);
    assert.deepEqual((await Submission.find({ runnerId: ids.users[0] }).lean()).map((row) => row.distanceKm), [7, 7]);
    await service.removeOwnedData([ids.users[0]]);
    assert.equal((await redis.keys(`yim:${String(ids.users[0])}:*`)).length, 0);
    assert.equal(await Job.countDocuments({ runnerId: ids.users[0] }), 0);
  });
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; }).finally(async () => {
  if (redisPaused) execFileSync('docker', ['unpause', 'hellorun-yim-phase8-redis'], { stdio: 'ignore' });
  for (const app of [restoredServer, failureServer, server]) if (app) await app.stop();
  if (restoreName) {
    const uri = new URL(process.env.MONGODB_URI); uri.pathname = `/${restoreName}`;
    const connection = await mongoose.createConnection(uri.href).asPromise(); await connection.dropDatabase(); await connection.close();
    if (sql) await sql`drop database ${sql(restoreName)}`;
  }
  if (mongoose.connection.readyState === 1) {
    await service.removeOwnedData(ids.users);
    await Submission.collection.deleteMany({ _id: { $in: ids.sources } });
    await Activity.collection.deleteMany({ _id: { $in: ids.sources } });
    await Registration.collection.deleteMany({ _id: { $in: ids.registrations } });
    await Event.collection.deleteMany({ _id: { $in: ids.events } });
    await Settings.deleteOne({ key: 'year-in-motion' }); await User.deleteMany({ _id: { $in: ids.users } });
  }
  if (sql) {
    await sql`delete from user_badges where id = ${awardId}`;
    await sql`delete from badge_definitions where id = ${badgeId}`;
    await sql`delete from audit_critical where actor_mongo_user_id = any(${ids.users.map(String)})`;
    await sql`delete from migration_records where source_collection = 'users' and source_id = any(${ids.users.map(String)})`;
    await sql`delete from app_users where mongo_user_id = any(${ids.users.map(String)})`;
  }
  const versions = { node: process.version, mongo: mongoose.connection.readyState === 1 ? (await mongoose.connection.db.admin().serverStatus()).version : 'unavailable', postgres: sql ? (await sql`show server_version`)[0].server_version : 'unavailable' };
  await closePostgresClient(); await mongoose.disconnect(); if (redis) redis.disconnect();
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `${JSON.stringify({ synthetic: true, environment: 'Dedicated loopback rehearsal; no remote staging exists', versions, checks, measurements, failed: checks.filter((row) => row.status === 'failed').length }, null, 2)}\n`);
});
