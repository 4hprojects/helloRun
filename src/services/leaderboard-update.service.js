'use strict';

// Rebuilds dirty events, finds changes nothing marked, and tells readers when a published
// generation may be trusted.

const crypto = require('crypto');
const Event = require('../models/Event');
const LeaderboardPublication = require('../models/LeaderboardPublication');
const LeaderboardStanding = require('../models/LeaderboardStanding');
const LeaderboardUpdateJob = require('../models/LeaderboardUpdateJob');
const logger = require('../utils/logger');
const build = require('./leaderboard-build.service');
const { bumpLeaderboardRevision } = require('./leaderboard-read.service');
const { isReadModelEnabled, markEventsDirty } = require('./leaderboard-dirty.service');

const LEASE_MS = 2 * 60 * 1000;
const MAX_BACKOFF_MS = 15 * 60 * 1000;
const ORPHAN_AGE_MS = 60 * 60 * 1000;
// Process start, not module load: this module can be required late.
const STARTED_AT = new Date(Date.now() - process.uptime() * 1000);

const dirtyFilter = { $expr: { $gt: ['$requestedRevision', '$processedRevision'] } };

/** Atomically take one due job. An expired lease can be taken over. */
async function claimJob(now = new Date()) {
  return LeaderboardUpdateJob.findOneAndUpdate(
    {
      ...dirtyFilter,
      runAfter: { $lte: now },
      $or: [{ leaseExpiresAt: null }, { leaseExpiresAt: { $lte: now } }]
    },
    { $set: { leaseToken: crypto.randomUUID(), leaseExpiresAt: new Date(now.getTime() + LEASE_MS) } },
    { sort: { runAfter: 1 }, new: true }
  ).lean();
}

async function removeEventReadModel(eventId) {
  await LeaderboardPublication.deleteOne({ _id: eventId });
  await LeaderboardStanding.deleteMany({ eventId });
}

/** Process one claimed job. Every write back is fenced by the lease token. */
async function processJob(job, { deps = {}, now = () => new Date() } = {}) {
  const owned = { _id: job._id, leaseToken: job.leaseToken };
  const release = { leaseToken: '', leaseExpiresAt: null };
  try {
    const event = await Event.findById(job._id).select('slug').lean();
    const result = event?.slug
      ? await (deps.build || build.buildEventReadModel)(event.slug)
      : { status: 'skipped' };

    if (result.status === 'superseded') {
      await LeaderboardUpdateJob.updateOne(owned, { $set: release });
      return result;
    }
    // Not public or leaderboard disabled: it must not keep a published copy.
    if (result.status === 'skipped') await removeEventReadModel(job._id);

    // Only the revision seen at claim time is done. Later marks keep the job dirty.
    await LeaderboardUpdateJob.updateOne(owned, {
      $set: { ...release, processedRevision: job.requestedRevision, processedAt: now(), attempts: 0, lastError: '' }
    });
    await bumpLeaderboardRevision();
    return result;
  } catch (error) {
    const attempts = (job.attempts || 0) + 1;
    await LeaderboardUpdateJob.updateOne(owned, {
      $set: {
        ...release,
        attempts,
        lastError: String(error.message || error).slice(0, 300),
        runAfter: new Date(now().getTime() + Math.min(MAX_BACKOFF_MS, 5000 * 2 ** attempts))
      }
    });
    logger.error('Leaderboard rebuild failed:', { eventId: String(job._id), attempts, error: error.message });
    return { status: 'failed' };
  }
}

async function processDueJobs({ limit = 20, deps = {} } = {}) {
  const results = [];
  while (results.length < limit) {
    const job = await claimJob();
    if (!job) break;
    results.push(await processJob(job, { deps }));
  }
  return results;
}

/** Mark every publishable event whose sources differ from what is published. */
async function reconcile(now = new Date()) {
  const slugs = await build.listPublishableSlugs();
  const summary = { checked: 0, dirtied: 0, removed: 0 };
  const seen = new Set();
  for (const slug of slugs) {
    const event = await Event.findOne({ slug }).select('_id updatedAt').lean();
    if (!event) continue;
    seen.add(String(event._id));
    const publication = await LeaderboardPublication.findById(event._id).select('sourceStamp generation').lean();
    summary.checked += 1;
    if (publication && publication.sourceStamp === await build.computeSourceStamp(event)) {
      await LeaderboardPublication.updateOne({ _id: event._id, generation: publication.generation }, { $set: { checkedAt: now } });
    } else {
      summary.dirtied += await markEventsDirty(event._id, now);
    }
    if (publication) {
      // Replaced generations and rows left by a build that died. After an hour no request is
      // still reading them, and they can hold names a runner has since withdrawn.
      await LeaderboardStanding.deleteMany({
        eventId: event._id,
        generation: { $ne: publication.generation },
        calculatedAt: { $lt: new Date(now.getTime() - ORPHAN_AGE_MS) }
      });
    }
  }
  const publications = await LeaderboardPublication.find().select('_id').lean();
  for (const publication of publications) {
    if (seen.has(String(publication._id))) continue;
    await removeEventReadModel(publication._id);
    summary.removed += 1;
  }
  return summary;
}

/**
 * The publication readers may serve for this event, or null. Null means "use the live
 * engine": something is waiting to be rebuilt, the event was edited, or the sources have
 * not been confirmed since this process started.
 */
async function getCurrentPublication(event, { startedAt = STARTED_AT, env = process.env } = {}) {
  if (!isReadModelEnabled(env) || !event?._id) return null;
  try {
    const [publication, job] = await Promise.all([
      LeaderboardPublication.findById(event._id).lean(),
      LeaderboardUpdateJob.findById(event._id).select('requestedRevision processedRevision').lean()
    ]);
    if (!publication?.checkedAt || publication.checkedAt < startedAt) return null;
    if (job && job.requestedRevision > job.processedRevision) return null;
    if (new Date(publication.eventUpdatedAt || 0).getTime() !== new Date(event.updatedAt || 0).getTime()) return null;
    return publication;
  } catch (error) {
    logger.warn('Published standings could not be verified.', { eventId: String(event._id), error: error.message });
    return null;
  }
}

/**
 * getCurrentPublication for many events in two queries, without the standings manifest.
 * Returns a Map of event id to publication; events missing from it need the live engine.
 */
async function getCurrentPublicationSummaries(events = [], { startedAt = STARTED_AT, env = process.env } = {}) {
  const current = new Map();
  if (!isReadModelEnabled(env) || !events.length) return current;
  try {
    const ids = events.map((event) => event._id);
    const [publications, jobs] = await Promise.all([
      LeaderboardPublication.find({ _id: { $in: ids } }).select('_id discovery checkedAt eventUpdatedAt').lean(),
      LeaderboardUpdateJob.find({ _id: { $in: ids } }).select('_id requestedRevision processedRevision').lean()
    ]);
    const dirty = new Set(jobs.filter((job) => job.requestedRevision > job.processedRevision).map((job) => String(job._id)));
    const editedAt = new Map(events.map((event) => [String(event._id), new Date(event.updatedAt || 0).getTime()]));
    for (const publication of publications) {
      const id = String(publication._id);
      if (!publication.checkedAt || publication.checkedAt < startedAt || dirty.has(id)) continue;
      if (new Date(publication.eventUpdatedAt || 0).getTime() !== editedAt.get(id)) continue;
      current.set(id, publication);
    }
  } catch (error) {
    logger.warn('Published summaries could not be verified.', { error: error.message });
    current.clear();
  }
  return current;
}

module.exports = {
  getCurrentPublicationSummaries,
  claimJob,
  processJob,
  processDueJobs,
  reconcile,
  getCurrentPublication,
  removeEventReadModel,
  LEASE_MS
};
