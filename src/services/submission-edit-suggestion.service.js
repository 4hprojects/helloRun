'use strict';

// A reviewer suggests a correction; the runner accepts or declines it. Nothing changes on
// the entry until the runner accepts, and accepting never approves a submitted entry.

const mongoose = require('mongoose');
const SubmissionEditSuggestion = require('../models/SubmissionEditSuggestion');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const Event = require('../models/Event');
const { canAnnotateEvent } = require('./event-annotator.service');
const logger = require('../utils/logger');
const { isEditSuggestionsEnabled } = require('../utils/edit-suggestion-flag');
const { isRunDateAlignedWithEvent } = require('../utils/submission-window');
const { isManualSubmissionReview } = require('../utils/submission-review-mode');
const { resolveEventAccess } = require('./event-access.service');
const { findEntry, buildCorrection, applyCorrection } = require('./submission-correction.service');
const { findLinkedEntries } = require('./linked-entry-review.service');
const { hasPendingSuggestion } = require('./edit-suggestion-gate.service');
const { recordCriticalAuditEventInBackground } = require('./critical-audit.service');
const notifications = require('./edit-suggestion-notification.service');

const { SUGGESTABLE_FIELDS } = SubmissionEditSuggestion;
const DAY_MS = 24 * 60 * 60 * 1000;
const RESPONSE_DEADLINE_MS = 5 * DAY_MS;
const MIN_TEXT_LENGTH = 5;
const MAX_TEXT_LENGTH = 500;
const OPEN_ENTRY_STATUSES = new Set(['submitted', 'approved']);

function assertEnabled() {
  if (!isEditSuggestionsEnabled()) throw new Error('Suggested edits are not available.');
}

function cleanText(value) {
  return String(value || '').trim().slice(0, MAX_TEXT_LENGTH);
}

function sameId(left, right) {
  return Boolean(left) && String(left) === String(right || '');
}

function pickSuggestable(input = {}) {
  return Object.fromEntries(SUGGESTABLE_FIELDS
    .filter((field) => input[field] !== undefined)
    .map((field) => [field, input[field]]));
}

function toDateKey(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : '';
}

/** Whether the entry still holds the value the suggestion was made against. */
function matchesFrom(record, change) {
  const current = record[change.field];
  if (change.field === 'distanceKm') {
    if (change.from === null) return current === null || current === undefined;
    return Math.round(Number(current) * 100) === Math.round(Number(change.from) * 100);
  }
  if (change.field === 'elapsedMs') {
    return Math.floor(Number(current || 0) / 1000) === Math.floor(Number(change.from || 0) / 1000);
  }
  return toDateKey(current) === String(change.from || '');
}

function toValues(changes) {
  return Object.fromEntries(changes.map((change) => (
    [change.field, change.field === 'runDate' ? new Date(`${change.to}T00:00:00.000Z`) : Number(change.to)]
  )));
}

function isDateOutsideEvent(changes, event) {
  const change = changes.find((item) => item.field === 'runDate');
  return Boolean(change) && !isRunDateAlignedWithEvent({ event, runDate: new Date(`${change.to}T00:00:00.000Z`) });
}

function audit(action, suggestion, { actorUserId = '', notes = '', ipAddress, userAgent, occurredAt }) {
  recordCriticalAuditEventInBackground({
    actorMongoUserId: actorUserId ? String(actorUserId) : '',
    action,
    targetType: suggestion.submissionKind === 'accumulated' ? 'accumulated_activity_submission' : 'submission',
    targetId: String(suggestion.submissionId),
    statusFrom: '',
    statusTo: suggestion.status,
    notes: String(notes).slice(0, 1000),
    ipAddress,
    userAgent,
    occurredAt: occurredAt || new Date()
  });
}

/** How this user may review the event, or null. */
async function resolveReviewerRole({ eventId, userId, userRole }) {
  if (userRole === 'admin') return 'admin';
  const access = await resolveEventAccess({ eventId, userId, userRole });
  if (!access) return null;
  return access.level === 'co_organizer' ? 'co_organizer' : 'organiser';
}

async function propose({
  submissionId, actorUserId, actorRole, changes: input, note, ipAddress, userAgent, now = new Date(), asAnnotator = false
}) {
  assertEnabled();
  const safeNote = cleanText(note);
  if (safeNote.length < MIN_TEXT_LENGTH) throw new Error('Explain the suggested edit in at least 5 characters.');

  const found = await findEntry(submissionId);
  if (!found) throw new Error('Entry not found.');
  const { record, submissionKind } = found;

  const event = record.eventId ? await Event.findById(record.eventId) : null;
  if (!event) throw new Error('Entry not found or inaccessible.');
  // An annotator is checked against the platform flag or this event's annotator list.
  const proposerRole = asAnnotator
    ? (await canAnnotateEvent(actorUserId, event._id) && ['published', 'closed'].includes(event.status) ? 'annotator' : null)
    : await resolveReviewerRole({
      eventId: event._id,
      userId: actorUserId,
      userRole: String(actorRole || '').trim().toLowerCase()
    });
  if (!proposerRole) throw new Error('Entry not found or inaccessible.');
  if (!record.runnerId) throw new Error('This entry has no runner account, so it cannot receive a suggestion.');
  if (sameId(record.runnerId, actorUserId)) throw new Error('You cannot suggest an edit on your own entry.');
  if (!OPEN_ENTRY_STATUSES.has(record.status)) {
    throw new Error('Only submitted or approved entries can receive a suggestion.');
  }

  const { changes } = buildCorrection(record, pickSuggestable(input));
  if (isDateOutsideEvent(changes, event)) throw new Error('The suggested run date is outside the event window.');

  let suggestion;
  try {
    suggestion = await SubmissionEditSuggestion.create({
      submissionId: record._id,
      submissionKind,
      eventId: event._id,
      registrationId: record.registrationId,
      runnerId: record.runnerId,
      proposedBy: actorUserId,
      proposerRole,
      changes,
      note: safeNote,
      expiresAt: new Date(now.getTime() + RESPONSE_DEADLINE_MS)
    });
  } catch (error) {
    if (error?.code === 11000) throw new Error('This entry already has a suggestion waiting for the runner.');
    throw error;
  }

  // A newer suggestion answers whatever the reviewer queue was still showing for this entry.
  await SubmissionEditSuggestion.updateMany(
    { submissionId: record._id, _id: { $ne: suggestion._id }, resolvedAt: null },
    { $set: { resolvedAt: now } }
  );

  audit('submission.edit_suggested', suggestion, {
    actorUserId, notes: safeNote, ipAddress, userAgent, occurredAt: now
  });
  await notifications.notifySuggested(suggestion);
  return suggestion;
}

async function markSuperseded(suggestion) {
  await SubmissionEditSuggestion.updateOne(
    { _id: suggestion._id },
    { $set: { status: 'superseded' } }
  );
  return { outcome: 'superseded', suggestion };
}

/** Applies the accepted change to one entry. Reports whether the entry was saved. */
async function applyToEntry({ suggestion, record, submissionKind, event, onSaved }) {
  await applyCorrection({
    record,
    submissionKind,
    event,
    changes: suggestion.changes.map((change) => ({ field: change.field, from: change.from, to: change.to })),
    values: toValues(suggestion.changes),
    actorUserId: suggestion.proposedBy,
    reason: suggestion.note,
    suggestionId: suggestion._id,
    acceptedBy: suggestion.runnerId,
    onSaved
  });
}

/**
 * Carries an accepted edit to entries submitted with the same proof. Only entries that
 * still hold the old values follow, and an event that reviews every entry keeps its own.
 */
async function applyToLinkedEntries(suggestion, sourceRecord) {
  let applied = 0;
  let linked = [];
  try {
    linked = await findLinkedEntries(sourceRecord);
  } catch (error) {
    logger.error('Linked entry lookup failed after an accepted edit:', {
      submissionId: String(sourceRecord._id), error: error.message
    });
    return applied;
  }

  for (const sibling of linked) {
    try {
      if (!OPEN_ENTRY_STATUSES.has(sibling.status)) continue;
      const submissionKind = sibling.kind === 'accumulated_activity' ? 'accumulated' : 'standard';
      const Model = submissionKind === 'accumulated' ? AccumulatedActivitySubmission : Submission;
      const record = await Model.findById(sibling._id);
      if (!record || !suggestion.changes.every((change) => matchesFrom(record, change))) continue;
      if (await hasPendingSuggestion(record._id)) continue;
      const event = await Event.findById(record.eventId);
      if (!event || isManualSubmissionReview(event) || isDateOutsideEvent(suggestion.changes, event)) continue;
      await applyToEntry({ suggestion, record, submissionKind, event });
      applied += 1;
    } catch (error) {
      logger.error('Accepted edit was not applied to a linked entry:', {
        sourceId: String(sourceRecord._id), siblingId: String(sibling._id), error: error.message
      });
    }
  }
  return applied;
}

async function respond({
  suggestionId, submissionId, runnerId, decision, reply, ipAddress, userAgent, now = new Date()
}) {
  assertEnabled();
  const safeDecision = String(decision || '').trim().toLowerCase();
  if (safeDecision !== 'accept' && safeDecision !== 'decline') throw new Error('Choose to accept or keep your value.');
  const safeReply = cleanText(reply);
  if (safeDecision === 'decline' && safeReply.length < MIN_TEXT_LENGTH) {
    throw new Error('Give a reason of at least 5 characters for keeping your value.');
  }
  const closed = 'This suggestion is no longer open.';
  if (!mongoose.Types.ObjectId.isValid(String(suggestionId || ''))) throw new Error(closed);

  // The conditional claim is what stops a second response, or one after the deadline.
  const suggestion = await SubmissionEditSuggestion.findOneAndUpdate(
    { _id: suggestionId, submissionId, runnerId, status: 'pending', expiresAt: { $gt: now } },
    { $set: { status: safeDecision === 'accept' ? 'accepted' : 'declined', respondedAt: now, runnerReply: safeReply } },
    { new: true }
  );
  if (!suggestion) throw new Error(closed);
  const auditContext = { actorUserId: runnerId, notes: safeReply, ipAddress, userAgent, occurredAt: now };

  if (safeDecision === 'decline') {
    audit('submission.edit_declined', suggestion, auditContext);
    await notifications.notifyResponded(suggestion, 'declined');
    return { outcome: 'declined', suggestion };
  }

  let saved = false;
  let record;
  try {
    const found = await findEntry(suggestion.submissionId);
    if (!found || !OPEN_ENTRY_STATUSES.has(found.record.status)) return markSuperseded(suggestion);
    record = found.record;
    if (!suggestion.changes.every((change) => matchesFrom(record, change))) return markSuperseded(suggestion);
    const event = await Event.findById(record.eventId);
    if (!event || isDateOutsideEvent(suggestion.changes, event)) return markSuperseded(suggestion);

    await applyToEntry({
      suggestion,
      record,
      submissionKind: found.submissionKind,
      event,
      onSaved: async () => {
        saved = true;
        await SubmissionEditSuggestion.updateOne({ _id: suggestion._id }, { $set: { appliedAt: now } });
      }
    });
  } catch (error) {
    if (!saved) {
      await SubmissionEditSuggestion.updateOne(
        { _id: suggestion._id },
        { $set: { status: 'pending', respondedAt: null, runnerReply: '' } }
      );
      throw error;
    }
    logger.error('Accepted edit was saved but a follow-up step failed:', {
      submissionId: String(suggestion.submissionId), error: error.message
    });
  }

  audit('submission.edit_accepted', suggestion, auditContext);
  const linkedApplied = await applyToLinkedEntries(suggestion, record);
  await notifications.notifyResponded(suggestion, 'accepted');
  return { outcome: 'accepted', suggestion, linkedApplied };
}

async function withdraw({
  suggestionId, submissionId = null, actorUserId, actorRole, ownOnly = false, ipAddress, userAgent, now = new Date()
}) {
  assertEnabled();
  const closed = 'This suggestion is no longer open.';
  if (!mongoose.Types.ObjectId.isValid(String(suggestionId || ''))) throw new Error(closed);
  const existing = await SubmissionEditSuggestion.findById(suggestionId).lean();
  if (!existing || (submissionId && !sameId(existing.submissionId, submissionId))) throw new Error(closed);
  if (!sameId(existing.proposedBy, actorUserId)) {
    if (ownOnly) throw new Error('Only the person who sent this suggestion can withdraw it here.');
    const role = await resolveReviewerRole({
      eventId: existing.eventId,
      userId: actorUserId,
      userRole: String(actorRole || '').trim().toLowerCase()
    });
    if (!role) throw new Error('Entry not found or inaccessible.');
  }
  const suggestion = await SubmissionEditSuggestion.findOneAndUpdate(
    { _id: suggestionId, status: 'pending' },
    { $set: { status: 'withdrawn', respondedAt: now } },
    { new: true }
  );
  if (!suggestion) throw new Error(closed);
  audit('submission.edit_withdrawn', suggestion, { actorUserId, ipAddress, userAgent, occurredAt: now });
  return suggestion;
}

/** The newest suggestion for each entry, for queue and detail screens. */
async function getLatestByEntryIds(entryIds = []) {
  const latest = new Map();
  if (!isEditSuggestionsEnabled() || !entryIds.length) return latest;
  const rows = await SubmissionEditSuggestion.find({ submissionId: { $in: entryIds } })
    .sort({ createdAt: -1 })
    .lean();
  for (const row of rows) {
    const key = String(row.submissionId);
    if (!latest.has(key)) latest.set(key, row);
  }
  return latest;
}

module.exports = {
  RESPONSE_DEADLINE_MS,
  propose,
  respond,
  withdraw,
  getLatestByEntryIds,
  resolveReviewerRole,
  matchesFrom,
  audit
};
