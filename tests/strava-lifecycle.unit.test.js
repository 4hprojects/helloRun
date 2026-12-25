'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const webhook = require('../src/services/strava-webhook.service');
const { _private, closeStrandedReceipts, StravaApiError } = require('../src/services/strava.service');

const read = (relative) => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8');
const deauthorization = (authorized) => ({ object_type: 'athlete', aspect_type: 'update', owner_id: 7, object_id: 7, event_time: 9, updates: { authorized } });

test('deauthorization is recognised as the documented string and as a boolean', () => {
  for (const value of ['false', 'False', false]) assert.equal(webhook._private.normalizeWebhookPayload(deauthorization(value)).authorized, false);
  for (const value of ['true', true, undefined]) assert.equal(webhook._private.normalizeWebhookPayload(deauthorization(value)).authorized, true);
});

test('webhook posts for another subscription are refused once an id is recorded', async () => {
  const saved = [];
  const JobModel = { async updateOne(filter) { saved.push(filter); } };
  const send = (payload, env) => webhook.enqueueWebhookEvent(payload, { JobModel, env });
  const env = { STRAVA_WEBHOOK_SUBSCRIPTION_ID: '120475' };
  await assert.rejects(send(deauthorization('false'), env), /Unexpected Strava webhook subscription/);
  await assert.rejects(send({ ...deauthorization('false'), subscription_id: 120476 }, env), /Unexpected/);
  assert.equal(saved.length, 0);
  await send({ ...deauthorization('false'), subscription_id: 120475 }, env);
  await send(deauthorization('false'), {});
  assert.equal(saved.length, 2);
});

test('only a rejected refresh token counts as revoked', () => {
  const rejected = (status, rejectedResources) => _private.isRefreshTokenRejected(new StravaApiError('x', { status, rejectedResources }));
  assert.equal(rejected(400, ['refreshtoken']), true);
  assert.equal(rejected(401, []), true);
  assert.equal(rejected(401, ['application']), false);
  assert.equal(rejected(400, ['application']), false);
  for (const status of [429, 500, 502, 503, 504]) assert.equal(rejected(status, []), false);
  assert.equal(_private.isRefreshTokenRejected(new Error('socket hang up')), false);
  const built = _private.buildApiError({ status: 401, headers: new Headers() }, { message: 'Authorization Error', errors: [{ resource: 'Application', field: 'client_id', code: 'invalid' }] }, 'x');
  assert.deepEqual(built.rejectedResources, ['application']);
});

test('receipts whose revocation job has expired stop saying queued', async () => {
  const now = new Date('2026-12-25T00:00:00Z');
  let call;
  const count = await closeStrandedReceipts({ now, ReceiptModel: { async updateMany(...args) { call = args; return { modifiedCount: 2 }; } } });
  assert.equal(count, 2);
  assert.equal(call[0].remoteRevocationStatus, 'queued');
  assert.equal(call[0].createdAt.$lte.toISOString(), '2026-12-23T23:00:00.000Z');
  assert.equal(call[1].$set.remoteRevocationStatus, 'exhausted');
});

test('admin deletion removes Strava access before the accounts', () => {
  assert.match(read('src/controllers/admin/users.controller.js'), /removeConnectionsForDeletedUsers\(deletableIds\)[\s\S]*User\.deleteMany/);
});

test('Google sign-in does not use the connected-provider flow', () => {
  for (const file of ['src/services/google-oauth.service.js', 'src/routes/authRoutes.js']) {
    assert.doesNotMatch(read(file), /oauth-flow|provider-policy|provider-http/);
  }
});
