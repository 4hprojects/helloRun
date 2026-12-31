'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readAwards } = require('../src/services/year-in-motion-source.service');
const row = { _id: 'activity', runnerId: 'owner', registrationId: 'registration', eventId: 'event', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 5 };
const registrations = [{ _id: 'registration', status: 'confirmed', eventId: { _id: 'event' } }];
const valid = { id: 'confirmed', earned_at: '2026-06-01T00:00:00Z', mongo_submission_id: 'activity', mongo_registration_id: 'registration' };
test('badge source validates awards individually and keeps missing, restricted and rejected evidence unresolved', async () => {
  const awards = [valid,
    { ...valid, id: 'global', mongo_submission_id: '', mongo_registration_id: '' },
    { ...valid, id: 'missing', mongo_submission_id: 'missing' },
    { ...valid, id: 'restricted', mongo_submission_id: 'restricted' },
    { ...valid, id: 'rejected', mongo_submission_id: 'rejected' },
    { ...valid, id: 'wrong-registration', mongo_registration_id: 'other' },
    { ...valid, id: 'invalid-date', earned_at: null }];
  const result = await readAwards('owner', [row, { ...row, _id: 'restricted', source: 'strava' }, { ...row, _id: 'rejected', status: 'rejected' }], registrations, 'Asia/Manila', { sql: async () => awards });
  assert.equal(result.length, awards.length);
  assert.equal(result[0].id, 'confirmed');
  assert.equal(result[0].year, 2026);
  assert.equal(result[0].name, 'HelloRun badge');
  assert.equal(result[0].unavailable, undefined);
  assert.ok(result.slice(1).every(award => award.unavailable === true));
  assert.equal(result.at(-1).year, null);
});
test('badge source outages still return unavailable instead of a fabricated count', async () => {
  assert.equal(await readAwards('owner', [row], registrations, 'Asia/Manila', { sql: async () => { throw new Error('isolated outage'); } }), null);
});
