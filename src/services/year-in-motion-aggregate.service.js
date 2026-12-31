'use strict';

const { POLICY_VERSION, hash, legacyIdentityId, hasRestrictedResidue } = require('../utils/year-in-motion-identity');
const { normalizeTimeZone, BUSINESS_TIME_ZONE } = require('../utils/timezone');

const RUN_TYPES = new Set(['run', 'trail_run', 'treadmill']);
function calendarDate(row, timezone) {
  const date = new Date(row.runDate);
  if (!row.runDate || !Number.isFinite(date.getTime())) return null;
  const attribution = row.activityAttribution;
  if (attribution?.strategy === 'calendar_date') {
    const key = attribution.localDate;
    return /^\d{4}-\d{2}-\d{2}$/.test(key || '') && key === date.toISOString().slice(0, 10) ? key : null;
  }
  if (!attribution?.strategy) {
    // The legacy screenshot writer stored date-only values at UTC midnight.
    return date.toISOString().endsWith('T00:00:00.000Z') ? date.toISOString().slice(0, 10) : null;
  }
  if (attribution.strategy !== 'instant') return null;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date).reduce((out, part) => ({ ...out, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function exclusionReason(row, owner, context = {}) {
  if (String(row.runnerId || '') !== String(owner)) return 'ownership';
  if (context.eventId && String(row.eventId || '') !== context.eventId) return 'event_scope';
  if (hasRestrictedResidue(row)) return 'restricted_provider';
  if (row.activityProvenance?.origin && row.activityProvenance.origin !== 'first_party_submission') return 'unknown_provenance';
  if (row.activityUrl?.providerActivityId && !row.proof?.key && !row.activityFile?.hash) return 'unknown_provenance';
  if (row.source !== 'manual_upload' && row.activityProvenance?.origin !== 'first_party_submission') return 'unknown_provenance';
  if (row.isSmokeTest || row.testRunId || row.createdByTest || row.isTestData || context.fixture) return 'fixture';
  if (row.isDeleted || row.deletedAt || context.cancelled) return 'deleted_or_cancelled';
  if (row.status !== 'approved') return 'not_approved';
  if (row.suspiciousFlag || row.validation?.reviewRequired && !row.reviewedAt) return 'unverified';
  if (!RUN_TYPES.has(row.runType) && row.runType !== 'walk') return 'not_running';
  if (typeof row.distanceKm !== 'number' || !Number.isFinite(row.distanceKm) || row.distanceKm <= 0) return 'invalid_distance';
  return null;
}

function activityKey(row) {
  if (row.canonicalActivityId) return `canonical:${row.canonicalActivityId}`;
  const legacy = legacyIdentityId(row);
  if (legacy) return `canonical:${legacy}`;
  return `${row.kind || 'submission'}:${row._id}`;
}

function aggregateYear({ owner, year, timezone, rows = [], contextByRegistration = {}, now = new Date(), completions = [], awards = null }) {
  const zone = normalizeTimeZone(timezone) || BUSINESS_TIME_ZONE;
  const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, distanceMeters: 0, runs: 0, walkingDistanceMeters: 0, walks: 0, timedRuns: 0, timeSeconds: null }));
  const exclusions = {};
  const groups = new Map();
  const exclude = (reason) => { exclusions[reason] = (exclusions[reason] || 0) + 1; };
  for (const row of rows) {
    const reason = exclusionReason(row, owner, contextByRegistration[String(row.registrationId)]);
    if (reason) { exclude(reason); continue; }
    const date = calendarDate(row, zone);
    if (!date) { exclude('ambiguous_date'); continue; }
    const key = activityKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...row, date });
  }
  const activities = [];
  for (const [key, group] of groups) {
    if (!group.some((row) => Number(row.date.slice(0, 4)) === year)) continue;
    const signatures = new Set(group.map((row) => hash([row.date, row.distanceKm, row.elapsedMs, row.runType, row.activityTiming || 'unknown'])));
    if (signatures.size > 1) { exclude('identity_conflict'); continue; }
    const row = group.slice().sort((a, b) => String(a._id).localeCompare(String(b._id)))[0];
    const unresolved = group.some((entry) => (entry.duplicateSignals || []).some((signal) => signal.sameRunner
      && !(entry.activityIdentityReview?.resolvedWith || []).some((id) => String(id) === String(signal.otherEntryId))
      && !group.some((sibling) => String(sibling._id) === String(signal.otherEntryId))));
    if (unresolved) { exclude('identity_review'); continue; }
    const seconds = row.activityTiming === 'elapsed' && Number.isFinite(row.elapsedMs) && row.elapsedMs > 0 ? Math.round(row.elapsedMs / 1000) : null;
    activities.push({ key, id: String(row._id), date: row.date, runType: row.runType, distanceMeters: Math.round(row.distanceKm * 1000), timeSeconds: seconds });
  }
  activities.sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const running = activities.filter((row) => RUN_TYPES.has(row.runType));
  const walking = activities.filter((row) => row.runType === 'walk');
  const timed = running.filter((row) => row.timeSeconds !== null);
  for (const row of activities) {
    const month = months[Number(row.date.slice(5, 7)) - 1];
    if (row.runType === 'walk') { month.walkingDistanceMeters += row.distanceMeters; month.walks += 1; continue; }
    month.distanceMeters += row.distanceMeters;
    month.runs += 1;
    if (row.timeSeconds !== null) { month.timedRuns += 1; month.timeSeconds = (month.timeSeconds || 0) + row.timeSeconds; }
  }
  const distanceMeters = running.reduce((sum, row) => sum + row.distanceMeters, 0);
  const timeSeconds = timed.length ? timed.reduce((sum, row) => sum + row.timeSeconds, 0) : null;
  const timedDistance = timed.reduce((sum, row) => sum + row.distanceMeters, 0);
  const longest = running.slice().sort((a, b) => b.distanceMeters - a.distanceMeters || a.date.localeCompare(b.date) || a.key.localeCompare(b.key))[0] || null;
  const longestWalk = walking.slice().sort((a, b) => b.distanceMeters - a.distanceMeters || a.date.localeCompare(b.date) || a.key.localeCompare(b.key))[0] || null;
  const bestMonth = months.filter((month) => month.runs).sort((a, b) => b.distanceMeters - a.distanceMeters || a.month - b.month)[0] || null;
  const completedEvents = new Set(completions.filter((entry) => entry.year === year).map((entry) => entry.key)).size;
  const unresolvedBadges = awards === null ? null : new Set(awards.filter((entry) => entry.unavailable && (entry.year === year || entry.year === null)).map((entry) => entry.id)).size;
  const badges = awards === null ? null : new Set(awards.filter((entry) => entry.year === year && !entry.unavailable).map((entry) => entry.id)).size;
  const incomplete = ['identity_conflict', 'identity_review', 'ambiguous_date', 'unknown_provenance'].some((reason) => exclusions[reason]);
  return {
    year, timezone: zone, asOf: now.toISOString(), status: incomplete ? 'incomplete' : activities.length ? 'ready' : 'empty', policyVersion: POLICY_VERSION,
    revision: hash([owner, year, zone, activities, completions, awards, exclusions]),
    metrics: { distanceMeters, runs: running.length, averageDistanceMeters: running.length ? distanceMeters / running.length : null,
      timeSeconds, averageTimeSeconds: timed.length ? timeSeconds / timed.length : null, paceSecondsPerKm: timedDistance ? timeSeconds / (timedDistance / 1000) : null,
      activeDays: new Set(running.map((row) => row.date)).size, activeMonths: months.filter((month) => month.runs).length,
      walkingDistanceMeters: walking.reduce((sum, row) => sum + row.distanceMeters, 0), walks: walking.length,
      activityActiveDays: new Set(activities.map((row) => row.date)).size, activityActiveMonths: new Set(activities.map((row) => row.date.slice(0, 7))).size,
      walkingActiveDays: new Set(walking.map((row) => row.date)).size, walkingActiveMonths: months.filter((month) => month.walks).length, completedEvents, badges },
    months, highlights: { longest, longestWalk, bestMonth, firstActivity: activities[0] || null },
    achievements: {
      badges: (awards || []).filter((entry) => entry.year === year && !entry.unavailable).sort((a, b) => String(b.earnedAt || '').localeCompare(String(a.earnedAt || '')) || String(a.id).localeCompare(String(b.id))).slice(0, 3).map((entry) => ({ id: String(entry.id), name: String(entry.name || 'HelloRun badge').slice(0, 160), imageUrl: entry.imageUrl || '', badgeCode: entry.badgeCode || '', date: entry.earnedAt || '' })),
      events: completions.filter((entry) => entry.year === year).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(a.key).localeCompare(String(b.key))).slice(0, 3).map((entry) => ({ id: String(entry.key), name: String(entry.title || 'Completed event').slice(0, 160), date: entry.date || '', href: entry.href || '/my-registrations' }))
    }, coverage: { exclusions, timedRuns: timed.length, eligibleRuns: running.length, eligibleWalks: walking.length, awardsAvailable: awards !== null, awardsComplete: awards !== null && unresolvedBadges === 0, unresolvedBadges },
    allowedActions: { export: activities.length > 0 && !incomplete }
  };
}

function formatMetric(value, key) {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
  if (/Meters$/.test(key)) return `${(value / 1000).toLocaleString('en-PH', { maximumFractionDigits: 2 })} km`;
  if (key === 'paceSecondsPerKm') { const seconds = Math.round(value); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}/km`; }
  if (/Seconds$/.test(key)) return `${Math.round(value / 60).toLocaleString('en-PH')} min`;
  return value.toLocaleString('en-PH', { maximumFractionDigits: 1 });
}

module.exports = { calendarDate, exclusionReason, activityKey, aggregateYear, formatMetric };
