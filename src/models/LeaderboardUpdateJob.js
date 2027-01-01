'use strict';

const mongoose = require('mongoose');

// One row per event. It is dirty while requestedRevision is ahead of processedRevision.
const leaderboardUpdateJobSchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, required: true },
    requestedRevision: { type: Number, default: 0 },
    processedRevision: { type: Number, default: 0 },
    firstRequestedAt: { type: Date, default: null },
    runAfter: { type: Date, default: null },
    leaseToken: { type: String, default: '' },
    leaseExpiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: '' },
    processedAt: { type: Date, default: null }
  },
  { versionKey: false }
);

leaderboardUpdateJobSchema.index({ runAfter: 1, leaseExpiresAt: 1 });

module.exports = mongoose.models.LeaderboardUpdateJob
  || mongoose.model('LeaderboardUpdateJob', leaderboardUpdateJobSchema);
