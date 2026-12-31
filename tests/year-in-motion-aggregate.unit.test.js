'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { aggregateYear, formatMetric, calendarDate } = require('../src/services/year-in-motion-aggregate.service');
const { identityFields, legacyIdentityId } = require('../src/utils/year-in-motion-identity');
const run = (id, extra = {}) => ({ _id: id, runnerId: 'runner-a', source: 'manual_upload', status: 'approved', runType: 'run', distanceKm: 7,
  elapsedMs: 2100000, activityTiming: 'elapsed', runDate: '2026-06-01T00:00:00.000Z', ...extra });
const summary = (rows, extra = {}) => aggregateYear({ owner: 'runner-a', year: 2026, rows, ...extra });

test('one physical run credited twice plus distinct same-day run is 14 km', () => {
  const result = summary([run('a', { canonicalActivityId: 'one' }), run('b', { canonicalActivityId: 'one' }), run('c')]);
  assert.equal(result.metrics.distanceMeters, 14000);
  assert.equal(result.metrics.runs, 2);
  assert.equal(result.months.length, 12);
  assert.equal(summary([run('a', { status: 'rejected', canonicalActivityId: 'one' }), run('b', { canonicalActivityId: 'one' })]).metrics.runs, 1);
});
test('provenance residues, other owners and unapproved/flagged/non-running data cannot contribute', () => {
  const result = summary([run('a', { distanceKm: 5 }), run('b', { status: 'submitted' }), run('c', { source: 'strava' }),
    run('d', { stravaActivity: { id: 123 } }), run('e', { runnerId: 'other' }), run('f', { runType: 'walk' }), run('g', { suspiciousFlag: true }),
    run('stripped-id', { stravaActivity: { distanceMeters: 7000 } }), run('copied-origin', { activityProvenance: { origin: 'provider_api' } })]);
  assert.equal(result.metrics.distanceMeters, 5000);
});
test('conflicts and suspected reuse produce incomplete summaries and block export', () => {
  assert.equal(summary([run('a', { canonicalActivityId: 'same' }), run('b', { canonicalActivityId: 'same', distanceKm: 8 })]).status, 'incomplete');
  assert.equal(summary([run('a', { duplicateSignals: [{ sameRunner: true, otherEntryId: 'b' }] })]).allowedActions.export, false);
});
test('weighted timed cohort and rounding match contract; unknown time is unavailable', () => {
  const result = summary([run('a', { distanceKm: 5, elapsedMs: 1800000 }), run('b', { distanceKm: 10, elapsedMs: 4200000 })]);
  assert.equal(result.metrics.paceSecondsPerKm, 400);
  assert.equal(formatMetric(result.metrics.paceSecondsPerKm, 'paceSecondsPerKm'), '6:40/km');
  assert.equal(formatMetric(359.8, 'paceSecondsPerKm'), '6:00/km');
  assert.equal(summary([run('a', { activityTiming: 'unknown' })]).metrics.timeSeconds, null);
  for (const distanceKm of [0, -1, NaN, Infinity, '7']) assert.equal(summary([run('invalid-distance', { distanceKm })]).metrics.runs, 0);
  for (const elapsedMs of [null, 0, -1, NaN, Infinity]) {
    const partial = summary([run('invalid-time', { elapsedMs })]);
    assert.equal(partial.metrics.distanceMeters, 7000);
    assert.equal(partial.metrics.timeSeconds, null);
  }
});
test('date-only dates never shift; explicit instants use runner timezone and leap days work', () => {
  assert.equal(calendarDate(run('a', { runDate: '2026-01-01T00:00:00.000Z' }), 'America/Los_Angeles'), '2026-01-01');
  assert.equal(calendarDate(run('a', { runDate: '2025-12-31T20:00:00Z', activityAttribution: { strategy: 'instant' } }), 'Asia/Manila'), '2026-01-01');
  assert.equal(calendarDate(run('a', { runDate: '2024-02-29T00:00:00Z' }), 'Asia/Manila'), '2024-02-29');
  assert.equal(calendarDate(run('a', { runDate: '2026-03-08T07:30:00Z', activityAttribution: { strategy: 'instant' } }), 'America/New_York'), '2026-03-08');
  assert.equal(calendarDate(run('a', { runDate: '2026-11-01T06:30:00Z', activityAttribution: { strategy: 'instant' } }), 'America/New_York'), '2026-11-01');
});
test('identity uses owner and stored proof; restricted rows get no first-party provenance', () => {
  const row = run('a', { proof: { key: 'stored-proof', hash: 'a'.repeat(64) } });
  assert.equal(identityFields(row).canonicalActivityId, identityFields({ ...row, _id: 'b' }).canonicalActivityId);
  assert.notEqual(identityFields(row).canonicalActivityId, identityFields({ ...row, runnerId: 'other' }).canonicalActivityId);
  assert.deepEqual(identityFields({ ...row, source: 'strava' }), {});
});
test('awards deduplicate IDs, completion counts remain separate and unavailable awards stay null', () => {
  const result = summary([run('a')], { completions: [{ key: 'event-a', year: 2026 }, { key: 'event-b', year: 2026 }], awards: [{ id: 'badge', year: 2026 }, { id: 'badge', year: 2026 }] });
  assert.equal(result.metrics.completedEvents, 2);
  assert.equal(result.metrics.badges, 1);
  assert.equal(summary([]).metrics.badges, null);
});
test('cross-year conflicts do not let two versions of one activity count separately', () => {
  const result = summary([run('a', { canonicalActivityId: 'same' }), run('b', { canonicalActivityId: 'same', runDate: '2027-01-01T00:00:00Z' })]);
  assert.equal(result.metrics.runs, 0);
  assert.equal(result.status, 'incomplete');
});
test('partially migrated linked siblings remain one activity and different legacy attempts never auto-merge', () => {
  const first = run('a', { submissionAttemptId: 'attempt-one', proof: { key: 'stored', hash: 'b'.repeat(64) } });
  const second = { ...first, _id: 'b', canonicalActivityId: legacyIdentityId(first) };
  assert.equal(summary([first, second]).metrics.runs, 1);
  assert.equal(summary([first, { ...first, _id: 'c', submissionAttemptId: 'attempt-two' }]).metrics.runs, 2);
});
test('manual file identities deduplicate proven siblings and preserve uncertain timing', () => {
  const row = run('file-a', { activityFile: { hash: 'c'.repeat(64), elapsedMs: 2200000 }, submissionAttemptId: 'file-attempt', activityTiming: 'unknown' });
  const fields = identityFields(row);
  assert.ok(fields.canonicalActivityId);
  assert.equal(fields.activityTiming, 'unknown');
  assert.equal(summary([row, { ...row, _id: 'file-b', canonicalActivityId: legacyIdentityId(row) }]).metrics.runs, 1);
  assert.equal(summary([row]).metrics.timeSeconds, null);
});
test('activity links and provider copies cannot launder connected content', () => {
  const file = { hash: 'd'.repeat(64) };
  assert.equal(summary([run('strava-link', { activityUrl: { provider: 'strava', providerActivityId: '123' } })]).metrics.runs, 0);
  assert.equal(summary([run('api-copy', { activityUrlVerification: { method: 'authorized_api' }, activityFile: file })]).metrics.runs, 0);
  assert.equal(summary([run('link-only', { activityUrl: { provider: 'coros', providerActivityId: '123' } })]).status, 'incomplete');
  assert.deepEqual(identityFields(run('unknown', { source: 'unknown_api' })), {});
  assert.deepEqual(identityFields(run('connected', { source: 'coros_mcp', activityFile: file })), {});
});

test('running and walking stay separate across duplicate entries, months, timing and goals', () => {
  const result = summary([
    run('running', { distanceKm: 5, elapsedMs: 1800000 }),
    run('walk-a', { runType: 'walk', distanceKm: 3, elapsedMs: 3600000, canonicalActivityId: 'same-walk', runDate: '2026-07-01T00:00:00Z' }),
    run('walk-b', { runType: 'walk', distanceKm: 3, elapsedMs: 3600000, canonicalActivityId: 'same-walk', runDate: '2026-07-01T00:00:00Z' }),
    run('pending-walk', { runType: 'walk', status: 'submitted' }),
    run('restricted-walk', { runType: 'walk', source: 'strava' }),
    run('hike', { runType: 'hike' })
  ]);
  assert.equal(result.metrics.distanceMeters, 5000);
  assert.equal(result.metrics.runs, 1);
  assert.equal(result.metrics.walkingDistanceMeters, 3000);
  assert.equal(result.metrics.walks, 1);
  assert.equal(result.metrics.paceSecondsPerKm, 360);
  assert.equal(result.metrics.activeMonths, 1);
  assert.equal(result.metrics.walkingActiveMonths, 1);
  assert.equal(result.months[5].distanceMeters, 5000);
  assert.equal(result.months[6].distanceMeters, 0);
  assert.equal(result.months[6].walkingDistanceMeters, 3000);
  assert.equal(result.months[6].walks, 1);
  assert.equal(result.highlights.longest.id, 'running');
  assert.equal(result.coverage.eligibleWalks, 1);
});
test('walking-only years can export, while ambiguous or conflicting walks still fail closed', () => {
  const walk = run('walk', { runType: 'walk' });
  assert.equal(summary([walk]).status, 'ready');
  assert.equal(summary([walk]).allowedActions.export, true);
  assert.equal(summary([walk]).metrics.runs, 0);
  assert.equal(summary([walk]).metrics.walks, 1);
  assert.equal(summary([walk, { ...walk, _id: 'copy', canonicalActivityId: 'mixed', distanceKm: 4 }, { ...walk, _id: 'run-copy', canonicalActivityId: 'mixed', runType: 'run', distanceKm: 4 }]).status, 'incomplete');
  assert.equal(summary([{ ...walk, runDate: '2026-07-01T12:00:00Z' }]).allowedActions.export, false);
});
test('unresolved awards do not hide confirmed badges and coverage is scoped to the selected year', () => {
  const result = summary([run('a')], { awards: [{ id: 'confirmed', year: 2026 }, { id: 'milestone', year: 2026, unavailable: true }, { id: 'older', year: 2025, unavailable: true }] });
  assert.equal(result.metrics.badges, 1);
  assert.equal(result.coverage.unresolvedBadges, 1);
  assert.equal(result.coverage.awardsComplete, false);
  assert.equal(result.allowedActions.export, true);
  assert.equal(summary([], { awards: [] }).coverage.awardsComplete, true);
  assert.equal(summary([], { awards: null }).metrics.badges, null);
});
