'use strict';

// A reviewer's proposed correction to a submitted entry, which the runner accepts or
// declines. It is separate from the entry so no new submission status is needed.

const mongoose = require('mongoose');
const { applySmokeTestSchema } = require('../utils/smoke-test-schema');

const SUGGESTION_STATUSES = ['pending', 'accepted', 'declined', 'withdrawn', 'expired', 'superseded'];
const SUGGESTABLE_FIELDS = ['distanceKm', 'elapsedMs', 'runDate'];

const changeSchema = new mongoose.Schema({
  field: { type: String, enum: SUGGESTABLE_FIELDS, required: true },
  from: { type: mongoose.Schema.Types.Mixed, default: null },
  to: { type: mongoose.Schema.Types.Mixed, required: true }
}, { _id: false });

const schema = new mongoose.Schema({
  submissionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  submissionKind: { type: String, enum: ['standard', 'accumulated'], required: true },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  registrationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Registration', required: true },
  runnerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  proposerRole: { type: String, enum: ['admin', 'organiser', 'co_organizer', 'annotator'], required: true },
  changes: { type: [changeSchema], required: true },
  note: { type: String, trim: true, required: true, minlength: 5, maxlength: 500 },
  status: { type: String, enum: SUGGESTION_STATUSES, default: 'pending' },
  runnerReply: { type: String, trim: true, default: '', maxlength: 500 },
  respondedAt: { type: Date, default: null },
  // Set once an accepted change is saved on the entry. Until then reviews stay blocked.
  appliedAt: { type: Date, default: null },
  // Set when a reviewer has acted on a declined, expired or accepted outcome.
  resolvedAt: { type: Date, default: null },
  expiresAt: { type: Date, required: true },
  remindersSentAt: { type: [Date], default: [] }
}, { timestamps: true });

schema.index({ submissionId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
schema.index({ status: 1, expiresAt: 1 });
schema.index({ registrationId: 1, status: 1 });
schema.index({ eventId: 1, status: 1 });
applySmokeTestSchema(schema);

module.exports = mongoose.models.SubmissionEditSuggestion
  || mongoose.model('SubmissionEditSuggestion', schema);
module.exports.SUGGESTION_STATUSES = SUGGESTION_STATUSES;
module.exports.SUGGESTABLE_FIELDS = SUGGESTABLE_FIELDS;
