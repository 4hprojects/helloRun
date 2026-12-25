'use strict';

/** Pure helpers for the activity-file summary stored on a run-proof entry. */

const DISTANCE_TOLERANCE_KM = 0.05;
const DISTANCE_TOLERANCE_RATIO = 0.01;
const DURATION_TOLERANCE_MS = 5000;

function sanitizeActivityFile(file) {
  if (!file || !/^[a-f0-9]{64}$/.test(String(file.hash || ''))) return undefined;
  return {
    format: file.format,
    hash: file.hash,
    startedAt: file.startedAt,
    runDate: file.runDate,
    distanceKm: file.distanceKm,
    elapsedMs: file.elapsedMs,
    activeMs: file.activeMs,
    elevationGain: file.elevationGain ?? null,
    steps: file.steps ?? null,
    runType: file.runType || '',
    device: String(file.device || '').slice(0, 80)
  };
}

/** A file cannot stand in for the image when the event asks for one, or accepts photos only. */
function eventRequiresScreenshot(event) {
  if (event?.requireActivityScreenshot) return true;
  const types = Array.isArray(event?.proofTypesAllowed) ? event.proofTypesAllowed : [];
  return types.length > 0 && types.every((type) => type === 'photo');
}

function toDateKey(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

/**
 * Compared when shown, not when stored: a runner or organiser can correct the entry later,
 * and a saved result would then be wrong.
 */
function compareEntryWithActivityFile(entry) {
  const file = entry?.activityFile;
  if (!file?.hash) return null;
  const distanceGap = Math.abs(Number(entry.distanceKm || 0) - Number(file.distanceKm || 0));
  const elapsedMs = Number(entry.elapsedMs || 0);
  // Apps differ on whether pauses count, so either duration in the file is a match.
  const durationGap = Math.min(...[file.elapsedMs, file.activeMs].map((value) => Math.abs(elapsedMs - Number(value || 0))));
  return {
    distance: distanceGap > Math.max(DISTANCE_TOLERANCE_KM, Number(file.distanceKm || 0) * DISTANCE_TOLERANCE_RATIO),
    duration: durationGap > DURATION_TOLERANCE_MS,
    date: toDateKey(entry.runDate) !== file.runDate,
    runType: Boolean(file.runType && entry.runType && file.runType !== entry.runType)
  };
}

function hasActivityFileMismatch(entry) {
  return Object.values(compareEntryWithActivityFile(entry) || {}).some(Boolean);
}

module.exports = {
  DISTANCE_TOLERANCE_KM,
  DISTANCE_TOLERANCE_RATIO,
  DURATION_TOLERANCE_MS,
  toDateKey,
  hasActivityFileMismatch,
  eventRequiresScreenshot,
  sanitizeActivityFile,
  compareEntryWithActivityFile
};
