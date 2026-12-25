'use strict';

/**
 * Pure helpers for checking an activity link. A person opens the link and enters what the
 * page shows; HelloRun never requests the page. The values are normalized to the units the
 * entry uses, so they can be compared the way screenshot readings are.
 */

const {
  DISTANCE_TOLERANCE_KM,
  DISTANCE_TOLERANCE_RATIO,
  DURATION_TOLERANCE_MS,
  toDateKey
} = require('./activity-file-evidence');

const KM_PER_MILE = 1.609344;
const METRES_PER_FOOT = 0.3048;
const RUN_TYPES = Object.freeze(['run', 'walk', 'hike', 'trail_run', 'treadmill']);

function invalid(message) {
  const error = new Error(message);
  error.code = 'invalid_reading';
  return error;
}

function parseClockToMs(value) {
  const match = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!match) return null;
  const [hours, minutes, seconds] = [Number(match[1] || 0), Number(match[2]), Number(match[3])];
  if (minutes > 59 || seconds > 59) return null;
  return ((hours * 3600) + (minutes * 60) + seconds) * 1000 || null;
}

function parseDateKey(value) {
  const key = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '';
  return toDateKey(`${key}T00:00:00.000Z`) === key ? key : '';
}

/** @throws an error with code `invalid_reading` and a message the reviewer can act on. */
function normalizeLinkReading({ distance, units = 'metric', time, date, runType = '', elevation = '' } = {}) {
  if (!['metric', 'imperial'].includes(units)) throw invalid('Choose the units shown on the page.');
  const imperial = units === 'imperial';
  const rawDistance = String(distance ?? '').trim();
  const distanceKm = Number(rawDistance) * (imperial ? KM_PER_MILE : 1);
  if (!rawDistance || !(distanceKm > 0 && distanceKm <= 500)) throw invalid('Enter the distance shown on the page.');
  const elapsedMs = parseClockToMs(time);
  if (!elapsedMs) throw invalid('Enter the time shown on the page as h:mm:ss or mm:ss.');
  const runDate = parseDateKey(date);
  if (!runDate) throw invalid('Enter the activity date shown on the page.');
  if (runType && !RUN_TYPES.includes(runType)) throw invalid('Choose an activity type from the list.');
  const rawElevation = String(elevation ?? '').trim();
  const elevationGain = rawElevation ? Math.round(Number(rawElevation) * (imperial ? METRES_PER_FOOT : 1)) : null;
  if (elevationGain !== null && !(elevationGain >= 0 && elevationGain <= 20000)) throw invalid('Check the elevation gain.');
  return { distanceKm: Math.round(distanceKm * 1000) / 1000, elapsedMs, runDate, runType, elevationGain };
}

/** Compared when shown, not when stored, because an entry can be corrected later. */
function compareEntryWithLinkReading(entry, observed = entry?.activityUrlVerification?.observed) {
  if (!observed?.runDate) return null;
  const distanceGap = Math.abs(Number(entry.distanceKm || 0) - observed.distanceKm);
  const allowedGap = Math.max(DISTANCE_TOLERANCE_KM, observed.distanceKm * DISTANCE_TOLERANCE_RATIO);
  return {
    distance: distanceGap > allowedGap + 1e-9,
    duration: Math.abs(Number(entry.elapsedMs || 0) - observed.elapsedMs) > DURATION_TOLERANCE_MS,
    date: toDateKey(entry.runDate) !== observed.runDate,
    runType: Boolean(observed.runType && entry.runType && observed.runType !== entry.runType)
  };
}

/** The link is the only evidence: there is no screenshot and no activity file. */
function isLinkOnlyEntry(entry) {
  return Boolean(entry?.activityUrl?.providerActivityId)
    && !entry.proof?.url && !entry.proof?.key && !entry.activityFile?.hash;
}

/** Why a link-only entry cannot be approved yet, or '' when it can. */
function getLinkApprovalBlock(entry, reviewNotes = '') {
  if (!isLinkOnlyEntry(entry)) return '';
  const check = entry.activityUrlVerification;
  if (check?.status === 'inaccessible') {
    return 'The activity link could not be opened. Reject this entry and ask the runner for a screenshot.';
  }
  const differs = compareEntryWithLinkReading(entry);
  if (!differs) return 'Open the activity link and save what it shows before approving this entry.';
  const explained = String(check.notes || '').trim() || String(reviewNotes || '').trim();
  if (Object.values(differs).some(Boolean) && !explained) {
    return 'The activity link does not match this entry. Add a review note that explains why you are approving it.';
  }
  return '';
}

function assertLinkCheckedForApproval(entry, reviewNotes) {
  const message = getLinkApprovalBlock(entry, reviewNotes);
  if (!message) return;
  const error = new Error(message);
  error.code = 'activity_link_check_required';
  throw error;
}

module.exports = {
  RUN_TYPES,
  assertLinkCheckedForApproval,
  compareEntryWithLinkReading,
  getLinkApprovalBlock,
  isLinkOnlyEntry,
  normalizeLinkReading
};
