'use strict';

// Records which events have changed since their standings were published.

const mongoose = require('mongoose');
const LeaderboardUpdateJob = require('../models/LeaderboardUpdateJob');
const { bumpLeaderboardRevision } = require('./leaderboard-read.service');

const DEBOUNCE_MS = 5000;
const MAX_WAIT_MS = 30000;

function isReadModelEnabled(env = process.env) {
  return ['1', 'true'].includes(String(env.LEADERBOARD_READ_MODEL_ENABLED || '').trim().toLowerCase());
}

/**
 * Mark events dirty. Changes within five seconds share one rebuild, and a steady stream of
 * changes cannot push the rebuild more than thirty seconds past the first one.
 */
async function markEventsDirty(eventIds = [], now = new Date()) {
  const ids = [...new Set([].concat(eventIds).filter(Boolean).map(String))]
    .filter((id) => mongoose.Types.ObjectId.isValid(id));
  if (!ids.length) return 0;
  const idle = { $lte: [{ $ifNull: ['$requestedRevision', 0] }, { $ifNull: ['$processedRevision', 0] }] };
  await LeaderboardUpdateJob.bulkWrite(ids.map((id) => ({
    updateOne: {
      filter: { _id: new mongoose.Types.ObjectId(id) },
      update: [
        { $set: { firstRequestedAt: { $cond: [idle, now, '$firstRequestedAt'] } } },
        {
          $set: {
            requestedRevision: { $add: [{ $ifNull: ['$requestedRevision', 0] }, 1] },
            processedRevision: { $ifNull: ['$processedRevision', 0] },
            attempts: { $ifNull: ['$attempts', 0] },
            runAfter: { $min: [new Date(now.getTime() + DEBOUNCE_MS), { $add: ['$firstRequestedAt', MAX_WAIT_MS] }] }
          }
        }
      ],
      upsert: true
    }
  })), { ordered: false });
  await bumpLeaderboardRevision();
  return ids.length;
}

module.exports = { isReadModelEnabled, markEventsDirty, DEBOUNCE_MS, MAX_WAIT_MS };
