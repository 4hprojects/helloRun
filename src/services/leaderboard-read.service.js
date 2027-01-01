'use strict';

// Shared in-process read cache for public leaderboard data.
//
// Every lookup carries a stamp: a revision counter stored in MongoDB, bumped by
// invalidateLeaderboardCache, plus whatever the caller adds (event updatedAt). An entry is
// only served while its stamp still matches, so a consent or visibility change made on
// another instance is picked up on the next read and not after the TTL.

const mongoose = require('mongoose');
const logger = require('../utils/logger');
const LeaderboardRevision = require('../models/LeaderboardRevision');

const TTL_MS = 60 * 1000;
const MAX_ENTRIES = 200;
const MAX_BYTES = 32 * 1024 * 1024;

const entries = new Map();
const inflight = new Map();
const stats = { hits: 0, misses: 0, coalesced: 0, bypassed: 0, evictions: 0 };
let totalBytes = 0;

function isSharedCacheEnabled(env = process.env) {
  return ['1', 'true'].includes(String(env.LEADERBOARD_SHARED_CACHE_ENABLED || '').trim().toLowerCase());
}

async function readRevision() {
  const row = await LeaderboardRevision.findById('global').lean();
  return row?.revision || 0;
}

function drop(key) {
  const entry = entries.get(key);
  if (!entry) return;
  totalBytes -= entry.bytes;
  entries.delete(key);
}

function store(key, stamp, value, now) {
  const bytes = Buffer.byteLength(JSON.stringify(value) || '');
  drop(key);
  if (bytes > MAX_BYTES) return;
  entries.set(key, { stamp, value: structuredClone(value), bytes, expiresAt: now + TTL_MS });
  totalBytes += bytes;
  for (const oldest of entries.keys()) {
    if (entries.size <= MAX_ENTRIES && totalBytes <= MAX_BYTES) break;
    drop(oldest);
    stats.evictions += 1;
  }
}

/**
 * Return the cached value for `key`, or build it once however many callers are waiting.
 * If the stamp cannot be read the cache is not trusted and `load` runs directly.
 */
async function readThrough({ key, stamp: getStamp, load, isCacheable = () => true, deps = {} }) {
  let stamp;
  try {
    const revision = await (deps.readRevision || readRevision)();
    stamp = `${revision}|${getStamp ? await getStamp() : ''}`;
  } catch (error) {
    stats.bypassed += 1;
    logger.warn('Leaderboard cache bypassed: its stamp could not be read.', { key, error: error.message });
    return load();
  }

  const now = (deps.now || Date.now)();
  const cached = entries.get(key);
  if (cached && cached.stamp === stamp && cached.expiresAt > now) {
    stats.hits += 1;
    entries.delete(key);
    entries.set(key, cached);
    return structuredClone(cached.value);
  }

  const flightKey = `${key}|${stamp}`;
  let pending = inflight.get(flightKey);
  if (pending) {
    stats.coalesced += 1;
  } else {
    stats.misses += 1;
    pending = (async () => {
      const value = await load();
      if (isCacheable(value)) store(key, stamp, value, now);
      return value;
    })().finally(() => inflight.delete(flightKey));
    inflight.set(flightKey, pending);
  }
  return structuredClone(await pending);
}

/** Drop local entries and tell other instances. Never throws: callers are mutation paths. */
function bumpLeaderboardRevision() {
  clearLocalCache();
  if (mongoose.connection.readyState !== 1) return Promise.resolve();
  return LeaderboardRevision.updateOne({ _id: 'global' }, { $inc: { revision: 1 } }, { upsert: true })
    .then(() => {})
    .catch((error) => logger.error('Leaderboard revision was not advanced:', { error: error.message }));
}

function clearLocalCache() {
  entries.clear();
  totalBytes = 0;
}

function getCacheStats() {
  return { ...stats, entries: entries.size, bytes: totalBytes };
}

module.exports = {
  readRevision,
  isSharedCacheEnabled,
  readThrough,
  bumpLeaderboardRevision,
  clearLocalCache,
  getCacheStats
};
