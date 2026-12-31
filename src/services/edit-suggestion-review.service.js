'use strict';

// Read models for the reviewer screens: the panel on the review page, queue filters and
// badges, and who may still change values directly.

const SubmissionEditSuggestion = require('../models/SubmissionEditSuggestion');
const { isEditSuggestionsEnabled } = require('../utils/edit-suggestion-flag');
const { resolveOcrSource } = require('../utils/ocr/reviewer-verification');

const SUGGESTION_QUEUES = Object.freeze({
  'awaiting-runner': { label: 'Awaiting runner', query: { status: 'pending' } },
  'runner-confirmed': { label: 'Runner confirmed', query: { status: 'accepted', resolvedAt: null } },
  declined: { label: 'Declined or expired', query: { status: { $in: ['declined', 'expired'] }, resolvedAt: null } }
});

const BADGE_LABELS = Object.freeze({
  pending: 'Awaiting runner', accepted: 'Runner confirmed', declined: 'Runner declined', expired: 'No answer'
});

function isSuggestionQueue(key) {
  return Object.prototype.hasOwnProperty.call(SUGGESTION_QUEUES, String(key || ''));
}

/** With the flag on, only a full admin changes values without the runner's consent. */
function canEditValuesDirectly(user) {
  if (!isEditSuggestionsEnabled()) return true;
  return user?.role === 'admin' && user.adminTier !== 'support';
}

async function listEntryIdsForQueue(key, { eventIds } = {}) {
  if (!isEditSuggestionsEnabled() || !isSuggestionQueue(key)) return [];
  const rows = await SubmissionEditSuggestion.find({
    ...SUGGESTION_QUEUES[key].query,
    ...(eventIds ? { eventId: { $in: eventIds } } : {})
  }).select('submissionId').lean();
  return rows.map((row) => row.submissionId);
}

async function countSuggestionQueues({ eventIds } = {}) {
  const counts = {};
  for (const key of Object.keys(SUGGESTION_QUEUES)) {
    counts[key] = (await listEntryIdsForQueue(key, { eventIds })).length;
  }
  return counts;
}

/** Adds `suggestionBadge` to each row that has an open outcome. Rows need an `id`. */
async function addSuggestionBadges(rows = []) {
  if (!isEditSuggestionsEnabled() || !rows.length) return rows;
  const suggestions = await SubmissionEditSuggestion.find({
    submissionId: { $in: rows.map((row) => row.id) },
    status: { $in: Object.keys(BADGE_LABELS) },
    resolvedAt: null
  }).sort({ createdAt: -1 }).select('submissionId status').lean();
  const labels = new Map();
  for (const suggestion of suggestions) {
    const key = String(suggestion.submissionId);
    if (!labels.has(key)) labels.set(key, BADGE_LABELS[suggestion.status]);
  }
  return rows.map((row) => ({ ...row, suggestionBadge: labels.get(String(row.id)) || '' }));
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((part) => String(part).padStart(2, '0')).join(':');
}

function dateKey(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

/**
 * The form values, starting from the OCR reading wherever it differs from what the runner
 * submitted. Any difference counts: a 36 second misread raises no mismatch flag.
 */
function buildPrefill(entry) {
  const reading = resolveOcrSource(entry)?.values || {};
  const submitted = {
    distanceKm: entry.distanceKm === null || entry.distanceKm === undefined ? '' : Number(entry.distanceKm).toFixed(2),
    elapsed: Number(entry.elapsedMs || 0) > 0 ? formatElapsed(entry.elapsedMs) : '',
    runDate: dateKey(entry.runDate)
  };
  const read = {
    distanceKm: Number(reading.extractedDistanceKm) > 0 ? Number(reading.extractedDistanceKm).toFixed(2) : '',
    elapsed: Number(reading.extractedTimeMs) > 0 ? formatElapsed(reading.extractedTimeMs) : '',
    runDate: dateKey(reading.extractedRunDate)
  };
  const values = {};
  const fromReading = [];
  for (const [field, label] of [['distanceKm', 'distance'], ['elapsed', 'duration'], ['runDate', 'run date']]) {
    const differs = Boolean(read[field]) && read[field] !== submitted[field];
    values[field] = differs ? read[field] : submitted[field];
    if (differs) fromReading.push(label);
  }
  return { values, fromReading };
}

/** What the review page shows. `describeChanges` is passed in to keep this module light. */
async function buildReviewerPanel(entry, { viewerId, describeChanges }) {
  if (!isEditSuggestionsEnabled() || !entry) return null;
  const latest = await SubmissionEditSuggestion.findOne({ submissionId: entry._id }).sort({ createdAt: -1 }).lean();
  const runnerId = entry.runnerId?._id || entry.runnerId;
  const isPending = latest?.status === 'pending';
  const open = ['submitted', 'approved'].includes(entry.status);
  let blockedReason = '';
  if (!runnerId) blockedReason = 'This entry has no runner account, so it cannot receive a suggestion.';
  else if (String(runnerId) === String(viewerId)) blockedReason = 'You cannot suggest an edit on your own entry.';
  return {
    canSuggest: open && !isPending && !blockedReason,
    blockedReason: open && !isPending ? blockedReason : '',
    blocksDecision: isPending && entry.status === 'submitted',
    prefill: buildPrefill(entry),
    latest: latest ? {
      id: String(latest._id),
      proposedBy: String(latest.proposedBy),
      canWithdraw: true,
      status: latest.status,
      label: BADGE_LABELS[latest.status] || latest.status,
      lines: describeChanges(latest.changes),
      note: latest.note,
      runnerReply: latest.runnerReply,
      expiresAt: latest.expiresAt
    } : null
  };
}

module.exports = {
  SUGGESTION_QUEUES,
  isSuggestionQueue,
  canEditValuesDirectly,
  listEntryIdsForQueue,
  countSuggestionQueues,
  addSuggestionBadges,
  buildPrefill,
  buildReviewerPanel
};
