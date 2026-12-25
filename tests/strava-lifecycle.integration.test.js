'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

process.env.STRAVA_ENCRYPTION_KEY = 'test-strava-lifecycle-key';
process.env.STRAVA_CLIENT_ID = 'test-client';
process.env.STRAVA_CLIENT_SECRET = 'test-secret';
process.env.STRAVA_REDIRECT_URI = 'https://example.test/integrations/strava/callback';
process.env.STRAVA_PRIVATE_VIEWER_ENABLED = 'true';

const StravaConnection = require('../src/models/StravaConnection');
const StravaRevocationJob = require('../src/models/StravaRevocationJob');
const StravaDeletionReceipt = require('../src/models/StravaDeletionReceipt');
const { encryptToken, decryptToken } = require('../src/services/token-encryption.service');
const strava = require('../src/services/strava.service');

const originalFetch = globalThis.fetch;
const userIds = [];
const seconds = () => Math.floor(Date.now() / 1000);
const json = (payload, status = 200) => new Response(JSON.stringify(payload), { status });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function connect(overrides = {}) {
  const userId = new mongoose.Types.ObjectId();
  userIds.push(userId);
  return StravaConnection.create({
    userId,
    stravaAthleteId: 9_000_000_000 + Math.floor(Math.random() * 1e9),
    accessTokenEncrypted: encryptToken('old-access'),
    refreshTokenEncrypted: encryptToken('old-refresh'),
    expiresAt: seconds() - 10,
    scope: 'activity:read,read',
    ...overrides
  });
}

test.before(async () => { await mongoose.connect(process.env.MONGODB_URI); });
test.afterEach(() => { globalThis.fetch = originalFetch; strava._private.resetProviderThrottleForTests(); });
test.after(async () => {
  for (const Model of [StravaConnection, StravaRevocationJob, StravaDeletionReceipt]) await Model.deleteMany({ userId: { $in: userIds } });
  await mongoose.disconnect();
});

test('parallel requests refresh once and share the new token', async () => {
  const connection = await connect();
  let refreshes = 0;
  globalThis.fetch = async (_url, init) => {
    refreshes += 1;
    assert.equal(JSON.parse(init.body).refresh_token, 'old-refresh');
    await wait(80);
    return json({ access_token: 'new-access', refresh_token: 'new-refresh', expires_at: seconds() + 21600 });
  };
  const copies = await Promise.all(Array.from({ length: 6 }, () => StravaConnection.findById(connection._id)));
  const tokens = await Promise.all(copies.map((copy) => strava._private.refreshAccessToken(copy, { pollMs: 20 })));
  assert.equal(refreshes, 1);
  assert.deepEqual([...new Set(tokens)], ['new-access']);
  const saved = await StravaConnection.findById(connection._id);
  assert.equal(decryptToken(saved.refreshTokenEncrypted), 'new-refresh');
  assert.equal(saved.refreshLeaseUntil, null);
});

test('an outage or bad app credentials keep the connection and release the lease', async () => {
  const connection = await connect();
  const failures = [
    async () => json({}, 503),
    async () => json({}, 429),
    async () => { throw new Error('network'); },
    async () => json({ errors: [{ resource: 'Application', field: 'client_secret', code: 'invalid' }] }, 401)
  ];
  for (const failure of failures) {
    globalThis.fetch = failure;
    await assert.rejects(strava._private.refreshAccessToken(connection));
    const saved = await StravaConnection.findById(connection._id);
    assert.equal(saved.status, 'connected');
    assert.equal(saved.refreshLeaseUntil, null);
    assert.equal(decryptToken(saved.refreshTokenEncrypted), 'old-refresh');
  }
});

test('a rejected refresh token marks the connection as needing reconnection', async () => {
  const connection = await connect();
  globalThis.fetch = async () => json({ errors: [{ resource: 'RefreshToken', field: 'refresh_token', code: 'invalid' }] }, 400);
  await assert.rejects(strava._private.refreshAccessToken(connection), { code: 'strava_reconnect_required', status: 409 });
  assert.equal((await StravaConnection.findById(connection._id)).status, 'revoked');
});

test('a crashed refresh is taken over once its lease expires, and a live one is not', async () => {
  const live = await connect({ refreshLeaseId: 'other', refreshLeaseUntil: new Date(Date.now() + 30_000) });
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return json({ access_token: 'a', refresh_token: 'r', expires_at: seconds() + 21600 }); };
  await assert.rejects(strava._private.refreshAccessToken(live, { waitMs: 50, pollMs: 10 }), { code: 'strava_refresh_busy', status: 503 });
  assert.equal(calls, 0);
  const stale = await connect({ refreshLeaseId: 'other', refreshLeaseUntil: new Date(Date.now() - 1) });
  assert.equal(await strava._private.refreshAccessToken(stale), 'a');
});

test('disconnecting during a refresh revokes the token that arrives afterwards', async () => {
  const connection = await connect();
  const revoked = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith('/oauth/revoke')) { revoked.push(new URLSearchParams(init.body).get('token')); return new Response(''); }
    await StravaConnection.deleteOne({ _id: connection._id });
    return json({ access_token: 'late-access', refresh_token: 'late-refresh', expires_at: seconds() + 21600 });
  };
  await assert.rejects(strava._private.refreshAccessToken(connection), { code: 'strava_reconnect_required' });
  assert.deepEqual(revoked, ['late-refresh']);
  assert.equal(await StravaConnection.exists({ _id: connection._id }), null);
});

test('viewing activities needs the granted scope and stores no activity', async () => {
  const activity = { id: 5, name: 'Secret morning run', distance: 5000, moving_time: 1500 };
  globalThis.fetch = async () => json([activity]);
  const connection = await connect({ expiresAt: seconds() + 21600 });
  const result = await strava.fetchRecentActivities(connection.userId);
  assert.equal(result.activities.length, 1);
  const stored = await StravaConnection.findById(connection._id).lean();
  assert.ok(stored.lastSyncAt);
  assert.doesNotMatch(JSON.stringify(stored), /Secret morning run|5000/);

  const limited = await connect({ expiresAt: seconds() + 21600, scope: 'read' });
  await assert.rejects(strava.fetchRecentActivities(limited.userId), { code: 'external_use_blocked', reason: 'missing_scope' });
});

test('disconnect never reports a refused revocation as completed', async () => {
  const connection = await connect();
  globalThis.fetch = async () => json({}, 401);
  const receipt = await strava.disconnect(connection.userId);
  assert.equal(receipt.remoteRevocationStatus, 'queued');
  assert.equal(await StravaConnection.exists({ _id: connection._id }), null);
  assert.equal(await StravaRevocationJob.countDocuments({ deletionReceiptId: receipt._id }), 1);
});

test('deleting accounts removes tokens and queues provider revocation', async () => {
  const [first, second, other] = await Promise.all([connect(), connect({ status: 'revoked' }), connect()]);
  globalThis.fetch = async () => assert.fail('account deletion must not wait on Strava');
  assert.equal(await strava.removeConnectionsForDeletedUsers([first.userId, second.userId]), 2);
  assert.equal(await StravaConnection.countDocuments({ _id: { $in: [first._id, second._id] } }), 0);
  assert.ok(await StravaConnection.exists({ _id: other._id }));
  const jobs = await StravaRevocationJob.find({ userId: { $in: [first.userId, second.userId] } });
  assert.equal(jobs.length, 2);
  assert.equal(decryptToken(jobs[0].encryptedToken), 'old-refresh');
  const receipts = await StravaDeletionReceipt.find({ userId: first.userId });
  assert.deepEqual(receipts.map((item) => [item.reason, item.remoteRevocationStatus]), [['account_deletion', 'queued']]);
});

test('admin health returns counts without identities, tokens or activities', async () => {
  const { getIntegrationHealth } = require('../src/services/provider-monitoring.service');
  const connection = await connect({ athleteName: 'Private Athlete', status: 'revoked' });
  const health = await getIntegrationHealth();
  assert.ok(health.connections.revoked >= 1);
  const text = JSON.stringify(health);
  for (const secret of ['Private Athlete', String(connection.stravaAthleteId), String(connection.userId), String(connection._id), connection.accessTokenEncrypted, 'test-secret', 'test-client']) {
    assert.equal(text.includes(secret), false);
  }
});

test('a refused connection is summarised for reconnection without its details', async () => {
  const connection = await connect({ status: 'revoked', athleteName: 'Private Athlete' });
  assert.deepEqual(await strava.getConnectionSummary(connection.userId), { connected: false, needsReconnect: true });
});

test('the orphan audit counts connections without an account', async () => {
  const { countOrphans } = require('../src/scripts/audit-strava-orphan-connections');
  const before = await countOrphans(StravaConnection);
  await connect();
  const after = await countOrphans(StravaConnection);
  assert.deepEqual([after.total - before.total, after.orphaned - before.orphaned], [1, 1]);
});
