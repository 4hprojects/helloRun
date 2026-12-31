const mongoose = require('mongoose');

// A person invited to check run proofs on one event and suggest edits. Kept apart from
// EventCoOrganizer on purpose: an active co-organizer record grants full event management.
const EVENT_ANNOTATOR_STATUSES = Object.freeze(['pending', 'active', 'declined', 'cancelled', 'expired', 'revoked']);

const eventAnnotatorSchema = new mongoose.Schema({
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  invitedEmail: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
  status: { type: String, enum: EVENT_ANNOTATOR_STATUSES, default: 'pending', index: true },
  tokenHash: { type: String, default: '', select: false },
  expiresAt: { type: Date, default: null },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  invitedAt: { type: Date, default: Date.now },
  acceptedAt: { type: Date, default: null },
  declinedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  revokedAt: { type: Date, default: null },
  revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

eventAnnotatorSchema.index({ eventId: 1, userId: 1 }, { unique: true });
eventAnnotatorSchema.index({ userId: 1, status: 1, eventId: 1 });

module.exports = mongoose.models.EventAnnotator || mongoose.model('EventAnnotator', eventAnnotatorSchema);
module.exports.EVENT_ANNOTATOR_STATUSES = EVENT_ANNOTATOR_STATUSES;
