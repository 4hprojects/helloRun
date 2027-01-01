'use strict';

const mongoose = require('mongoose');

// The per-event manifest and summary. Replacing `generation` in this one document is what
// publishes a new set of standings.
const leaderboardPublicationSchema = new mongoose.Schema(
  {
    _id: { type: mongoose.Schema.Types.ObjectId, required: true },
    generation: { type: String, required: true },
    previousGeneration: { type: String, default: '' },
    publishedAt: { type: Date, required: true },
    eventUpdatedAt: { type: Date, default: null },
    // Fingerprint of the source records this generation was built from.
    sourceStamp: { type: String, default: '' },
    // Last time the sources were confirmed to still match, by a build or reconciliation.
    checkedAt: { type: Date, default: null },
    rowCount: { type: Number, default: 0 },
    // [{ key, groups: [{ key, label, ..., stats }] }] in display order.
    variants: { type: [mongoose.Schema.Types.Mixed], default: [] },
    // Directory counts, computed with the directory's own rules.
    discovery: { type: mongoose.Schema.Types.Mixed, default: () => ({}) }
  },
  { versionKey: false, minimize: false }
);

module.exports = mongoose.models.LeaderboardPublication
  || mongoose.model('LeaderboardPublication', leaderboardPublicationSchema);
