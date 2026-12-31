'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { findDrift } = require('../src/scripts/repair-submission-shadow-values');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('the shadow upsert updates the correctable run values', () => {
  const source = read('src/services/submission-shadow.service.js');
  const update = source.slice(source.indexOf('ON CONFLICT (mongo_submission_id)'), source.indexOf('RETURNING *'));
  assert.match(update, /elapsed_ms = EXCLUDED\.elapsed_ms/);
  assert.match(update, /run_date = COALESCE\(/);
  assert.match(update, /run_type = EXCLUDED\.run_type/);
});

test('accumulated corrections sync and their failures can be retried', () => {
  assert.match(read('src/services/submission-correction.service.js'), /syncActivityShadowInBackground\(record\)/);
  assert.match(read('src/workers/pg-sync-worker.js'), /AccumulatedActivitySubmission\.findById/);
});

test('drift is found per column, and a missing Mongo date is not drift', () => {
  const row = { elapsed_ms: '1804000', run_date: '2026-12-01', run_type: 'run' };
  const same = { elapsedMs: 1804000, runDate: new Date('2026-12-01T00:00:00.000Z'), runType: 'run' };
  assert.deepEqual(findDrift(same, row), []);
  assert.deepEqual(findDrift({ ...same, elapsedMs: 1840000 }, row), ['elapsed_ms']);
  assert.deepEqual(findDrift({ ...same, runDate: null }, row), []);
});
