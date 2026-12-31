'use strict';

// Notices for suggested edits. These are transactional, so they are not on the runner
// opt-out list. A failed notice is logged and never undoes a suggestion or a response.

const Event = require('../models/Event');
const User = require('../models/User');
const logger = require('../utils/logger');
const { notifyWithRetry } = require('./reliable-communication.service');

function formatDeadline(value) {
  return new Intl.DateTimeFormat('en-PH', {
    timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
  }).format(new Date(value));
}

function changeLines(suggestion) {
  // Loaded here because the correction service also loads the review services.
  return require('./submission-correction.service').describeChanges(suggestion.changes);
}

function reviewHref(suggestion, recipientId) {
  if (suggestion.proposerRole === 'annotator' && String(recipientId) === String(suggestion.proposedBy)) {
    return `/annotator/submissions/${String(suggestion.submissionId)}`;
  }
  return `/organizer/events/${String(suggestion.eventId)}/submissions/${String(suggestion.submissionId)}/review`;
}

function metadataFor(suggestion, event) {
  return {
    submissionId: String(suggestion.submissionId),
    suggestionId: String(suggestion._id),
    eventId: String(suggestion.eventId),
    eventTitle: event?.title || 'your event'
  };
}

async function sendToRunner(suggestion, { eventKey, title, lead, dedupeSuffix }) {
  const [runner, event] = await Promise.all([
    User.findById(suggestion.runnerId).select('email firstName').lean(),
    Event.findById(suggestion.eventId).select('title').lean()
  ]);
  if (!runner) return;
  const eventTitle = event?.title || 'your event';
  const lines = changeLines(suggestion);
  const deadline = formatDeadline(suggestion.expiresAt);
  const href = `/runner/submissions/${String(suggestion.submissionId)}`;
  const metadata = metadataFor(suggestion, event);

  await notifyWithRetry(eventKey, {
    notification: {
      userId: suggestion.runnerId,
      type: eventKey.replace('.', '_'),
      title,
      message: `${lead} ${eventTitle}. ${lines.join('; ')}. Answer by ${deadline}.`.slice(0, 600),
      href,
      dedupeKey: `edit-suggestion:${String(suggestion._id)}:${dedupeSuffix}`,
      metadata
    },
    email: runner.email ? {
      to: runner.email,
      firstName: runner.firstName || 'Runner',
      eventTitle,
      lead,
      changeLines: lines,
      note: suggestion.note,
      deadline,
      href,
      recipientUserId: suggestion.runnerId,
      metadata
    } : null
  }, { source: eventKey });
}

const OUTCOME_TEXT = {
  accepted: { title: 'Runner accepted your suggested edit', lead: 'The runner accepted the suggested edit for' },
  declined: { title: 'Runner kept their value', lead: 'The runner declined the suggested edit for' },
  expired: { title: 'Suggested edit expired', lead: 'The runner did not answer the suggested edit for' }
};

/** Tells the proposer and the event organizer how a suggestion ended. */
async function sendResponse(suggestion, outcome) {
  const text = OUTCOME_TEXT[outcome];
  if (!text) return;
  const event = await Event.findById(suggestion.eventId).select('title organizerId').lean();
  if (!event) return;
  const recipientIds = [...new Set([suggestion.proposedBy, event.organizerId].filter(Boolean).map(String))];
  const lines = changeLines(suggestion);
  const metadata = metadataFor(suggestion, event);

  for (const recipientId of recipientIds) {
    const recipient = await User.findById(recipientId).select('email firstName').lean();
    if (!recipient) continue;
    const href = reviewHref(suggestion, recipientId);
    const reply = outcome === 'declined' ? suggestion.runnerReply : '';
    await notifyWithRetry('result.edit_responded', {
      notification: {
        userId: recipient._id,
        type: 'result_edit_responded',
        title: text.title,
        message: `${text.lead} ${event.title}. ${lines.join('; ')}.${reply ? ` Runner's reason: ${reply}` : ''}`.slice(0, 600),
        href,
        dedupeKey: `edit-suggestion:${String(suggestion._id)}:${outcome}`,
        metadata
      },
      email: recipient.email ? {
        to: recipient.email,
        firstName: recipient.firstName || 'Reviewer',
        eventTitle: event.title,
        heading: text.title,
        lead: text.lead,
        changeLines: lines,
        reply,
        href,
        recipientUserId: recipient._id,
        metadata
      } : null
    }, { source: 'result.edit_responded' });
  }
}

async function quietly(task, suggestion) {
  try {
    await task();
  } catch (error) {
    logger.error('Suggested-edit notification failed:', {
      suggestionId: String(suggestion._id),
      error: error.message
    });
  }
}

const notifySuggested = (suggestion) => quietly(() => sendToRunner(suggestion, {
  eventKey: 'result.edit_suggested',
  title: 'Check a suggested edit to your entry',
  lead: 'A reviewer suggested a change to your entry for',
  dedupeSuffix: 'suggested'
}), suggestion);

const notifyReminder = (suggestion, day) => quietly(() => sendToRunner(suggestion, {
  eventKey: 'result.edit_reminder',
  title: 'Reminder: a suggested edit is waiting',
  lead: 'A suggested change is still waiting for your answer on your entry for',
  dedupeSuffix: `reminder-${day}`
}), suggestion);

const notifyResponded = (suggestion, outcome) => quietly(() => sendResponse(suggestion, outcome), suggestion);

module.exports = { formatDeadline, notifySuggested, notifyReminder, notifyResponded };
