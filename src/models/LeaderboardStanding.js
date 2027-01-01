'use strict';

const mongoose = require('mongoose');

// Derived rows only: safe to delete and rebuild from submissions and registrations.
const leaderboardStandingSchema = new mongoose.Schema(
  {
    eventId: { type: mongoose.Schema.Types.ObjectId, required: true },
    generation: { type: String, required: true },
    variant: { type: String, required: true },
    groupKey: { type: String, required: true },
    // One registration can hold a verified and a pending entry, and a race can hold several.
    entryKey: { type: String, required: true },
    position: { type: Number, required: true },
    rank: { type: Number, default: null },
    status: { type: String, required: true },
    registrationId: { type: String, default: '' },
    runnerId: { type: String, default: '' },
    // The engine's formatted entry, including its search text. Never serve it unfiltered.
    entry: { type: mongoose.Schema.Types.Mixed, required: true },
    calculatedAt: { type: Date, required: true }
  },
  { versionKey: false, minimize: false }
);

leaderboardStandingSchema.index({ eventId: 1, generation: 1, variant: 1, groupKey: 1, entryKey: 1 }, { unique: true });
leaderboardStandingSchema.index({ eventId: 1, generation: 1, variant: 1, groupKey: 1, position: 1 });
leaderboardStandingSchema.index({ runnerId: 1, eventId: 1, generation: 1 });

module.exports = mongoose.models.LeaderboardStanding
  || mongoose.model('LeaderboardStanding', leaderboardStandingSchema);
