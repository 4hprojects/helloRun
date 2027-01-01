'use strict';

const mongoose = require('mongoose');

// One counter shared by all instances. Cached leaderboard data is only served while the
// revision it was built under is still current.
const leaderboardRevisionSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    revision: { type: Number, default: 0 }
  },
  { versionKey: false }
);

module.exports = mongoose.models.LeaderboardRevision
  || mongoose.model('LeaderboardRevision', leaderboardRevisionSchema);
