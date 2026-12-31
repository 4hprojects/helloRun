'use strict';

// The part of the suggested-edit feature the review paths depend on. It imports no review
// service, so those services can require it without a cycle. With the flag off it never
// queries and never blocks.

const SubmissionEditSuggestion = require('../models/SubmissionEditSuggestion');
const logger = require('../utils/logger');
const { isEditSuggestionsEnabled } = require('../utils/edit-suggestion-flag');

// An accepted suggestion blocks reviews until its values are saved. The limit stops a
// crashed request from blocking the entry for good.
const APPLY_GRACE_MS = 2 * 60 * 1000;

const PENDING_SUGGESTION_MESSAGE = 'This entry has a suggested edit waiting for the runner. Withdraw it before reviewing the entry.';

async function hasPendingSuggestion(entryId, now = new Date()) {
  if (!isEditSuggestionsEnabled()) return false;
  return Boolean(await SubmissionEditSuggestion.exists({
    submissionId: entryId,
    $or: [
      { status: 'pending' },
      { status: 'accepted', appliedAt: null, respondedAt: { $gt: new Date(now.getTime() - APPLY_GRACE_MS) } }
    ]
  }));
}

/** Only a submitted entry is held. An approved one stays approved and can be reversed. */
async function assertNoPendingSuggestion(entry) {
  if (String(entry?.status || '') !== 'submitted') return;
  if (!await hasPendingSuggestion(entry._id)) return;
  const error = new Error(PENDING_SUGGESTION_MESSAGE);
  error.code = 'edit_suggestion_pending';
  throw error;
}

async function isHeldForSuggestion(entry) {
  if (String(entry?.status || '') !== 'submitted') return false;
  return hasPendingSuggestion(entry._id);
}

async function countPendingSuggestionsForRegistration(registrationId) {
  if (!isEditSuggestionsEnabled()) return 0;
  return SubmissionEditSuggestion.countDocuments({ registrationId, status: 'pending' });
}

/**
 * Closes a pending suggestion whose entry changed some other way, and clears earlier
 * outcomes from the reviewer queue. Never throws: the change that caused it is already saved.
 */
async function supersedeSuggestions(entryId) {
  if (!isEditSuggestionsEnabled()) return;
  try {
    const now = new Date();
    await SubmissionEditSuggestion.updateMany(
      { submissionId: entryId, status: 'pending' },
      { $set: { status: 'superseded', respondedAt: now } }
    );
    await SubmissionEditSuggestion.updateMany(
      { submissionId: entryId, status: { $in: ['accepted', 'declined', 'expired'] }, resolvedAt: null },
      { $set: { resolvedAt: now } }
    );
  } catch (error) {
    logger.error('Could not close suggested edits for an entry:', {
      submissionId: String(entryId),
      error: error.message
    });
  }
}

module.exports = {
  APPLY_GRACE_MS,
  PENDING_SUGGESTION_MESSAGE,
  hasPendingSuggestion,
  assertNoPendingSuggestion,
  isHeldForSuggestion,
  countPendingSuggestionsForRegistration,
  supersedeSuggestions
};
