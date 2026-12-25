'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseActivityFile, ActivityFileError } = require('../src/services/activity-file.service');
const { sanitizeActivityEvidence } = require('../src/utils/ocr/activity-evidence');
const { isAutoApprovableSubmission } = require('../src/services/submission-validation.service');
const {
  compareEntryWithActivityFile,
  eventRequiresScreenshot,
  hasActivityFileMismatch
} = require('../src/utils/activity-file-evidence');

const NOW = new Date('2026-12-25T12:00:00Z');
// 16:30 UTC is 00:30 the next day in Manila.
const START = new Date('2026-12-24T16:30:00Z');

async function buildFit({ sessions = [{}], fileId = {}, records = 1 } = {}) {
  const { Encoder, Profile } = await import('@garmin/fitsdk');
  const encoder = new Encoder();
  encoder.onMesg(Profile.MesgNum.FILE_ID, { type: 'activity', manufacturer: 'coros', product: 1, timeCreated: START, ...fileId });
  for (let index = 0; index < records; index += 1) {
    encoder.onMesg(Profile.MesgNum.RECORD, { timestamp: START, positionLat: 195000000, positionLong: 1438000000 });
  }
  sessions.forEach((session) => encoder.onMesg(Profile.MesgNum.SESSION, {
    timestamp: START, startTime: START, sport: 'running', subSport: 'generic',
    totalDistance: 10020, totalTimerTime: 3600, totalElapsedTime: 3660, totalAscent: 85, ...session
  }));
  return Buffer.from(encoder.close());
}

function buildTcx({ sport = 'Running', laps = 2, prefix = '', extra = '', steps = true } = {}) {
  const lap = (index) => `<Lap StartTime="${new Date(START.getTime() + index * 1800000).toISOString()}">
    <TotalTimeSeconds>1800</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters>
    <Track><Trackpoint><Time>${new Date(START.getTime() + (index + 1) * 1830000).toISOString()}</Time>
    <Position><LatitudeDegrees>16.4</LatitudeDegrees><LongitudeDegrees>120.6</LongitudeDegrees></Position></Trackpoint></Track>
    ${steps ? '<Extensions><ns3:LX><ns3:Steps>4500</ns3:Steps></ns3:LX></Extensions>' : ''}</Lap>`;
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>${prefix}
    <TrainingCenterDatabase xmlns:ns3="x"><Activities><Activity Sport="${sport}"><Id>${START.toISOString()}</Id>
    ${Array.from({ length: laps }, (_, index) => lap(index)).join('')}
    <Creator><Name>COROS PACE 3</Name></Creator></Activity>${extra}</Activities></TrainingCenterDatabase>`);
}

const rejects = (buffer, code) => assert.rejects(
  parseActivityFile(buffer, { now: NOW }),
  (error) => error instanceof ActivityFileError && error.code === code
);

test('reads a COROS FIT file and uses the Manila date for a run after midnight', async () => {
  const result = await parseActivityFile(await buildFit(), { now: NOW });
  assert.equal(result.format, 'fit');
  assert.equal(result.device, 'COROS');
  assert.equal(result.runDate, '2026-12-25');
  assert.equal(result.distanceKm, 10.02);
  assert.equal(result.elapsedMs, 3660000);
  assert.equal(result.activeMs, 3600000);
  assert.equal(result.elevationGain, 85);
  assert.equal(result.steps, null);
  assert.equal(result.runType, 'run');
  assert.match(result.hash, /^[a-f0-9]{64}$/);
});

test('the runner time zone decides the run date', async () => {
  const result = await parseActivityFile(await buildFit(), { timeZone: 'Europe/London', now: NOW });
  assert.equal(result.runDate, '2026-12-24');
});

test('maps FIT trail and treadmill runs', async () => {
  for (const [subSport, runType] of [['trail', 'trail_run'], ['treadmill', 'treadmill']]) {
    const result = await parseActivityFile(await buildFit({ sessions: [{ subSport }] }), { now: NOW });
    assert.equal(result.runType, runType);
  }
});

test('reads TCX laps, and steps only when every lap states them', async () => {
  const result = await parseActivityFile(buildTcx(), { now: NOW });
  assert.equal(result.format, 'tcx');
  assert.equal(result.device, 'COROS PACE 3');
  assert.equal(result.distanceKm, 10);
  assert.equal(result.activeMs, 3600000);
  assert.equal(result.elapsedMs, 3660000);
  assert.equal(result.steps, 9000);
  assert.equal(result.elevationGain, null);
  assert.equal((await parseActivityFile(buildTcx({ steps: false }), { now: NOW })).steps, null);
});

test('the summary never carries GPS data', async () => {
  for (const buffer of [await buildFit(), buildTcx()]) {
    const result = await parseActivityFile(buffer, { now: NOW });
    assert.deepEqual(Object.keys(result).sort(), [
      'activeMs', 'device', 'distanceKm', 'elapsedMs', 'elevationGain', 'format', 'hash', 'runDate', 'runType', 'startedAt', 'steps'
    ]);
  }
});

test('rejects files that are not one readable run', async () => {
  const fit = await buildFit();
  const corrupt = Buffer.from(fit);
  corrupt[40] ^= 0xff;
  await rejects(Buffer.alloc(0), 'unsupported_file');
  await rejects(Buffer.from('hello'), 'unsupported_file');
  await rejects(Buffer.from('<gpx></gpx>'), 'unsupported_file');
  await rejects(corrupt, 'unreadable_file');
  await rejects(fit.subarray(0, fit.length - 20), 'unreadable_file');
  await rejects(await buildFit({ fileId: { type: 'workout' } }), 'unreadable_file');
  await rejects(await buildFit({ sessions: [{}, {}] }), 'multiple_activities');
  await rejects(await buildFit({ sessions: [{ sport: 'cycling' }] }), 'unsupported_sport');
  await rejects(buildTcx({ sport: 'Biking' }), 'unsupported_sport');
  await rejects(buildTcx({ laps: 0 }), 'missing_values');
  await rejects(buildTcx({ extra: '<Activity Sport="Running"></Activity>' }), 'multiple_activities');
  await rejects(Buffer.from('<TrainingCenterDatabase><Activities>'), 'unreadable_file');
});

test('rejects XML document types before parsing', async () => {
  await rejects(buildTcx({ prefix: '<!DOCTYPE x [<!ENTITY a "b">]>' }), 'unreadable_file');
});

test('rejects implausible values', async () => {
  await rejects(await buildFit({ sessions: [{ totalDistance: 90000 }] }), 'implausible_values');
  await rejects(await buildFit({ sessions: [{ totalDistance: 50 }] }), 'implausible_values');
  await rejects(await buildFit({ sessions: [{ startTime: new Date('2026-12-26T12:00:00Z') }] }), 'implausible_values');
});

test('stops decoding a FIT file with an unreasonable number of messages', async () => {
  await rejects(await buildFit({ records: 200_001 }), 'unreadable_file');
});

test('stored evidence keeps the summary and an activity file always needs a person', async () => {
  const activityFile = await parseActivityFile(await buildFit(), { now: NOW });
  const stored = sanitizeActivityEvidence({ activityFile, duplicateSignals: [{ kind: 'activity_file' }] });
  assert.equal(stored.activityFile.hash, activityFile.hash);
  assert.equal(stored.duplicateSignals.length, 1);
  assert.equal('activityUrl' in stored, false);
  assert.equal(isAutoApprovableSubmission({ status: 'submitted', source: 'strava', activityFile }), false);
});

test('entry payloads and both models accept a file without a proof image', async () => {
  const { buildSubmissionPayload } = require('../src/services/submission.service');
  const activityFile = await parseActivityFile(await buildFit(), { now: NOW });
  const id = 'a'.repeat(24);
  const input = {
    distanceKm: 10, elapsedMs: 3600000, runDate: new Date('2026-12-25T00:00:00Z'), runLocation: 'Baguio',
    runType: 'run', proofType: 'gps', proof: { url: '' }, activityEvidence: { activityFile, duplicateSignals: [] }
  };
  const registration = { _id: id, eventId: id, userId: id, raceDistance: '10K' };
  const payload = buildSubmissionPayload(registration, input);
  assert.equal(payload.source, 'manual_upload');
  assert.equal(payload.validation.reviewRequired, true);
  for (const name of ['Submission', 'AccumulatedActivitySubmission']) {
    const Model = require(`../src/models/${name}`);
    const entry = new Model(payload);
    assert.equal(entry.validateSync(), undefined, name);
    assert.equal(entry.activityFile.hash, activityFile.hash, name);
  }
  assert.throws(() => buildSubmissionPayload(registration, { ...input, activityEvidence: undefined }), /evidence URL is required/);
});

test('compares an entry with its file, accepting either duration', async () => {
  const activityFile = await parseActivityFile(await buildFit(), { now: NOW });
  const entry = { activityFile, distanceKm: 10, elapsedMs: 3600000, runDate: new Date('2026-12-25T00:00:00Z'), runType: 'run' };
  assert.equal(hasActivityFileMismatch(entry), false);
  assert.equal(hasActivityFileMismatch({ ...entry, elapsedMs: 3660000 }), false);
  assert.equal(compareEntryWithActivityFile({ ...entry, distanceKm: 12 }).distance, true);
  assert.equal(compareEntryWithActivityFile({ ...entry, elapsedMs: 3000000 }).duration, true);
  assert.equal(compareEntryWithActivityFile({ ...entry, runDate: new Date('2026-12-24T00:00:00Z') }).date, true);
  assert.equal(compareEntryWithActivityFile({}), null);
});

test('photo-only events still require a screenshot', () => {
  assert.equal(eventRequiresScreenshot({ requireActivityScreenshot: true }), true);
  assert.equal(eventRequiresScreenshot({ proofTypesAllowed: ['photo'] }), true);
  assert.equal(eventRequiresScreenshot({ proofTypesAllowed: ['photo', 'manual'] }), false);
  assert.equal(eventRequiresScreenshot({}), false);
});
