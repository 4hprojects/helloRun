'use strict';

// Reminders and expiry for suggested edits. Expiry never changes an entry: it only returns
// the decision to the reviewer.

const SubmissionEditSuggestion = require('../models/SubmissionEditSuggestion');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const logger = require('../utils/logger');
const { isEditSuggestionsEnabled } = require('../utils/edit-suggestion-flag');
const { RESPONSE_DEADLINE_MS, audit } = require('./submission-edit-suggestion.service');
const notifications = require('./edit-suggestion-notification.service');

const DAY_MS = 24 * 60 * 60 * 1000;
const REMINDER_DAYS = [2, 4];
const BATCH_LIMIT = 200;

async function isEntryStillOpen(suggestion) {
  const Model = suggestion.submissionKind === 'accumulated' ? AccumulatedActivitySubmission : Submission;
  return Boolean(await Model.exists({ _id: suggestion.submissionId, status: { $in: ['submitted', 'approved'] } }));
}

/** One update per suggestion, so two processes cannot both act on it. */
function claim(filter, update) {
  return SubmissionEditSuggestion.findOneAndUpdate(filter, update, { new: true });
}

async function processOne(suggestion, now, summary) {
  if (!await isEntryStillOpen(suggestion)) {
    if (await claim({ _id: suggestion._id, status: 'pending' }, { $set: { status: 'superseded', respondedAt: now } })) {
      summary.superseded += 1;
    }
    return;
  }

  if (suggestion.expiresAt <= now) {
    const expired = await claim(
      { _id: suggestion._id, status: 'pending', expiresAt: { $lte: now } },
      { $set: { status: 'expired', respondedAt: now } }
    );
    if (!expired) return;
    summary.expired += 1;
    audit('submission.edit_expired', expired, { occurredAt: now });
    await notifications.notifyResponded(expired, 'expired');
    return;
  }

  const startedAt = suggestion.expiresAt.getTime() - RESPONSE_DEADLINE_MS;
  const due = REMINDER_DAYS.filter((day) => now.getTime() >= startedAt + day * DAY_MS);
  const sent = suggestion.remindersSentAt?.length || 0;
  if (due.length <= sent) return;
  // A delayed run marks every reminder now due and sends one.
  const reminded = await claim(
    { _id: suggestion._id, status: 'pending', remindersSentAt: { $size: sent } },
    { $push: { remindersSentAt: { $each: Array(due.length - sent).fill(now) } } }
  );
  if (!reminded) return;
  summary.reminded += 1;
  await notifications.notifyReminder(reminded, due[due.length - 1]);
}

async function processEditSuggestions({ now = new Date() } = {}) {
  const summary = { reminded: 0, expired: 0, superseded: 0, failed: 0 };
  if (!isEditSuggestionsEnabled()) return summary;

  const firstReminderCutoff = new Date(now.getTime() + RESPONSE_DEADLINE_MS - REMINDER_DAYS[0] * DAY_MS);
  const pending = await SubmissionEditSuggestion.find({ status: 'pending', expiresAt: { $lte: firstReminderCutoff } })
    .sort({ expiresAt: 1 })
    .limit(BATCH_LIMIT);

  for (const suggestion of pending) {
    try {
      await processOne(suggestion, now, summary);
    } catch (error) {
      summary.failed += 1;
      logger.error('[edit-suggestion] Scheduled step failed:', {
        suggestionId: String(suggestion._id),
        error: error.message
      });
    }
  }
  return summary;
}

module.exports = { processEditSuggestions };
