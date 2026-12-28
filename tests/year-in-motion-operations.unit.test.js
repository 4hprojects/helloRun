'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/services/year-in-motion.service');
const { completionRecords } = require('../src/services/year-in-motion-source.service');
const { track, campaignCode } = require('../src/services/year-in-motion-campaign.service');
const { Telemetry } = require('../src/models/YearInMotion');
const rows = [{ _id: 'a', registrationId: 'registration', eventId: 'event', runnerId: 'owner', status: 'approved', source: 'manual_upload', runType: 'run', distanceKm: 5, steps: 1000, elapsedMs: 1800000, activityTiming: 'elapsed', runDate: new Date('2026-06-01T00:00:00Z'), reviewedAt: new Date('2026-06-02T00:00:00Z') }];
test('read-through cache checks source revision on every read and survives Redis outage', async (t) => {
  t.mock.method(service.Goal, 'findOne', () => ({ lean: async () => null }));
  let data = rows;
  const stored = new Map();
  const redis = { status: 'ready', get: async (key) => stored.get(key), set: async (key, value) => stored.set(key, value) };
  const dependencies = { runner: async () => ({ timezone: 'Asia/Manila' }), loadSources: async () => ({ rows: data, registrations: [], contextByRegistration: {}, awards: [], completions: [] }), redis };
  const first = await service.getSummary('owner', 2026, dependencies);
  const second = await service.getSummary('owner', 2026, dependencies);
  assert.equal(first.revision, second.revision);
  data = [{ ...rows[0], status: 'rejected' }];
  const reversed = await service.getSummary('owner', 2026, dependencies);
  assert.equal(reversed.metrics.runs, 0);
  assert.notEqual(reversed.revision, first.revision);
  dependencies.redis = { status: 'ready', get: async () => { throw new Error('offline'); }, set: async () => { throw new Error('offline'); } };
  assert.equal((await service.getSummary('owner', 2026, dependencies)).metrics.runs, 0);
  dependencies.redis = redis;
  data = [{ ...rows[0], runDate: new Date('2025-12-31T00:00:00Z') }];
  const corrected = await service.getSummary('owner', 2026, dependencies);
  assert.equal(corrected.metrics.runs, 0);
  assert.notEqual(corrected.revision, reversed.revision);
  dependencies.loadSources = async () => ({ rows, registrations: [], contextByRegistration: {}, awards: [{ id: 'verified-award', year: 2026 }], completions: [] });
  const awarded = await service.getSummary('owner', 2026, dependencies);
  assert.equal(awarded.metrics.badges, 1);
  dependencies.loadSources = async () => ({ rows, registrations: [], contextByRegistration: {}, awards: [], completions: [] });
  const revoked = await service.getSummary('owner', 2026, dependencies);
  assert.equal(revoked.metrics.badges, 0);
  assert.notEqual(revoked.revision, awarded.revision);
  assert.equal((await service.getSummary('other-owner', 2026, dependencies)).metrics.runs, 0);
});
test('dual-target completion date waits for both targets and pending rows never complete it', () => {
  const registration = { _id: 'registration', status: 'confirmed', raceDistance: '5K', eventId: { _id: 'event', virtualCompletionMode: 'accumulated_distance', targetSteps: 10000 } };
  const second = { ...rows[0], _id: 'b', distanceKm: 1, steps: 9000, reviewedAt: new Date('2027-01-02T00:00:00Z') };
  assert.equal(completionRecords(rows, [registration], 'owner').length, 0);
  const completed = completionRecords([...rows, second], [registration], 'owner');
  assert.equal(completed[0].year, 2027);
  assert.equal(completionRecords([...rows, { ...second, status: 'submitted' }], [registration], 'owner').length, 0);
});
test('telemetry is consent gated, minimal, deduplicated and honors first touch', async (t) => {
  const oldFlag = process.env.YEAR_IN_MOTION_ENABLED;
  process.env.YEAR_IN_MOTION_ENABLED = 'true';
  t.after(() => { if (oldFlag === undefined) delete process.env.YEAR_IN_MOTION_ENABLED; else process.env.YEAR_IN_MOTION_ENABLED = oldFlag; });
  const writes = [];
  t.mock.method(Telemetry, 'updateOne', async (filter, update) => writes.push({ filter, update }));
  const req = { session: {}, cookiePreferences: { analytics: false }, get: () => 'normal-browser' };
  const options = { settings: { enabled: true, analyticsEnabled: true }, campaign: 'yim-2026' };
  assert.equal((await track(req, 'campaign_landing_view', options)).tracked, false);
  assert.equal(writes.length, 0);
  req.cookiePreferences.analytics = true;
  await track(req, 'campaign_landing_view', options);
  await track(req, 'campaign_landing_view', options);
  assert.equal(writes[0].filter.key, writes[1].filter.key);
  assert.equal(JSON.stringify(writes).includes('runnerId'), false);
  assert.equal(JSON.stringify(writes).includes('alias'), false);
  assert.equal(campaignCode('https://evil.example'), null);
  t.mock.method(Telemetry, 'updateOne', async () => { throw new Error('telemetry unavailable'); });
  assert.deepEqual(await track(req, 'signup_completed', options), { tracked: false });
  req.session.yimCampaign.at = 0;
  assert.equal((await track(req, 'dashboard_opened', { settings: options.settings })).tracked, false);
});
test('slow earlier jobs do not shorten later recompute leases', async () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const path = require('node:path');
  let clock = 0;
  const claims = [];
  const pending = ['first', 'second'];
  const module = { exports: {} };
  const jobs = {
    updateMany: async () => {}, updateOne: async () => {},
    findOneAndUpdate: async (_filter, update) => {
      const id = pending.shift(); if (!id) return null;
      claims.push({ at: clock, until: update.$set.leaseUntil.getTime() });
      return { _id: id, runnerId: 'synthetic', year: 2026, attempts: 1, leaseUntil: update.$set.leaseUntil };
    }
  };
  class ClockDate extends Date { constructor(value) { super(value === undefined ? clock : value); } static now() { return clock; } }
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/workers/year-in-motion-worker.js'), 'utf8'), {
    module, Date: ClockDate, setInterval, clearInterval,
    require: (name) => name.endsWith('YearInMotion') ? { Job: jobs } : {
      getSettings: async () => ({ enabled: true }), operatorEnabled: () => true,
      getSummary: async () => { clock += 35000; }
    }
  });
  await module.exports.processBatch();
  assert.deepEqual(claims.map((claim) => claim.until - claim.at), [60000, 60000]);
});
test('production boot retains index definitions without automatic feature DDL', () => {
  const { execFileSync } = require('node:child_process');
  const source = "const models=[require('./src/models/Submission'),require('./src/models/AccumulatedActivitySubmission'),...Object.values(require('./src/models/YearInMotion'))]; console.log(JSON.stringify(models.map(model=>({name:model.modelName,autoIndex:model.schema.options.autoIndex,autoCreate:model.schema.options.autoCreate,indexes:model.schema.indexes().length}))));";
  const result = JSON.parse(execFileSync(process.execPath, ['-e', source], { cwd: require('node:path').resolve(__dirname, '..'), env: { ...process.env, NODE_ENV: 'production', DATABASE_URL: '', REDIS_URL: '' }, encoding: 'utf8' }));
  assert.equal(result.length, 7);
  for (const model of result) { assert.equal(model.autoIndex, false, model.name); assert.equal(model.autoCreate, false, model.name); assert.ok(model.indexes > 0, model.name); }
});
