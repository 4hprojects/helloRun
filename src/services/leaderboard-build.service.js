'use strict';

// Builds and reads the persisted leaderboard read model. Ranking is not reimplemented here:
// every population comes from leaderboard.service.

const crypto = require('crypto');
const mongoose = require('mongoose');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const Registration = require('../models/Registration');
const Submission = require('../models/Submission');
const Event = require('../models/Event');
const LeaderboardPublication = require('../models/LeaderboardPublication');
const LeaderboardStanding = require('../models/LeaderboardStanding');
const engine = require('./leaderboard.service');
const { getPublicEventVisibilityQuery } = require('../utils/public-event-visibility');

const WRITE_BATCH = 1000;
const EVENT_WIDE_METRICS = ['steps', 'elevation', 'consistency'];

function variantKey(settings) {
  return `${settings.primaryMetric}:${settings.trackedMetrics.join('+')}:${settings.hideFlagged ? 'clean' : 'all'}`;
}

/**
 * Changes whenever a source record of the event is added, removed or edited. This is how a
 * write that marked nothing is still found.
 */
async function computeSourceStamp(event) {
  const parts = await Promise.all([Submission, AccumulatedActivitySubmission, Registration].map(async (Model) => {
    const [row] = await Model.aggregate([
      { $match: { eventId: event._id } },
      { $group: { _id: null, count: { $sum: 1 }, latest: { $max: '$updatedAt' } } }
    ]);
    return `${row?.count || 0}:${new Date(row?.latest || 0).getTime()}`;
  }));
  parts.push(String(new Date(event.updatedAt || 0).getTime()));
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex');
}

/** Every ranked population the event's leaderboard pages can ask for. */
function listVariants(event) {
  const primary = engine.resolveEventLeaderboardSettings(event);
  const accumulated = primary.type === 'accumulated_challenge';
  const metrics = [...new Set([primary.primaryMetric, ...primary.trackedMetrics])];
  const variants = new Map();
  for (const metric of metrics) {
    const settings = engine.resolveEventLeaderboardSettings(event, metric);
    const eventWide = accumulated && EVENT_WIDE_METRICS.includes(settings.primaryMetric);
    const querySettings = eventWide ? { ...settings, hideFlagged: true } : settings;
    variants.set(variantKey(querySettings), {
      key: variantKey(querySettings),
      load: () => engine.loadEventBaseGroups(event, querySettings),
      eventWideMetric: eventWide ? settings.primaryMetric : ''
    });
  }
  const cards = (key, load) => variants.set(key, { key, load, eventWideMetric: '' });
  if (accumulated) {
    const groups = async (entries) => engine.buildEventLeaderboardGroups(await entries, event, { includeConfiguredDistances: true });
    cards('recognition', () => groups(engine.getAccumulatedEventEntries(event, { ...primary, primaryMetric: 'distance', hideFlagged: true })));
    if (primary.showMostConsistentCard) {
      cards('consistency', () => groups(engine.getAccumulatedConsistencyEntries(event, { ...primary, hideFlagged: true })));
    }
  }
  return [...variants.values()];
}

async function computeEvent(event) {
  const settings = engine.resolveEventLeaderboardSettings(event);
  const variants = [];
  for (const variant of listVariants(event)) {
    const groups = await variant.load();
    // Event-wide ranks differ from category ranks, so they are stored as a group of their own.
    if (variant.eventWideMetric) {
      groups.push(engine.buildEventWideLeaderboardGroup(groups, variant.eventWideMetric));
    }
    variants.push({ key: variant.key, groups });
  }
  const stats = settings.type === 'accumulated_challenge'
    ? await engine.getAccumulatedDiscoveryStats([event._id])
    : await engine.getSubmissionDiscoveryStats([event._id]);
  return { variants, discovery: stats.get(String(event._id)) || { verifiedCount: 0, pendingCount: 0, lastUpdatedAt: null } };
}

function toRows(eventId, generation, variants, calculatedAt) {
  return variants.flatMap((variant) => variant.groups.flatMap((group) => group.entries.map((entry, position) => ({
    eventId,
    generation,
    variant: variant.key,
    groupKey: group.key,
    entryKey: `${entry.status}:${entry.submissionId}`,
    position,
    rank: entry.rank,
    status: entry.status,
    registrationId: entry.registrationId,
    runnerId: entry.userId,
    entry,
    calculatedAt
  }))));
}

/**
 * Build a new generation and publish it only if no other build published meanwhile.
 * A failed or superseded build removes its own rows and leaves the current generation.
 */
async function buildEventReadModel(eventSlug, { apply = true, deps = {} } = {}) {
  const event = await engine.getLeaderboardEventBySlug(eventSlug);
  if (!event || !engine.resolveEventLeaderboardSettings(event).enabled) return { status: 'skipped' };

  const before = await LeaderboardPublication.findById(event._id).select('generation previousGeneration').lean();
  // Taken before reading the sources: a change during the build leaves the stamp behind.
  const sourceStamp = await computeSourceStamp(event);
  const { variants, discovery } = await (deps.computeEvent || computeEvent)(event);
  const generation = new mongoose.Types.ObjectId().toString();
  const publishedAt = new Date();
  const rows = toRows(event._id, generation, variants, publishedAt);
  const summary = { status: 'dry-run', rowCount: rows.length, bytes: Buffer.byteLength(JSON.stringify(rows)) };
  if (!apply) return summary;

  const discard = () => LeaderboardStanding.deleteMany({ eventId: event._id, generation });
  try {
    for (let offset = 0; offset < rows.length; offset += WRITE_BATCH) {
      await LeaderboardStanding.insertMany(rows.slice(offset, offset + WRITE_BATCH), { lean: true });
    }
    const written = await LeaderboardStanding.countDocuments({ eventId: event._id, generation });
    if (written !== rows.length) throw new Error(`Wrote ${written} of ${rows.length} standings.`);

    if (deps.beforePublish) await deps.beforePublish();
    const manifest = {
      generation,
      previousGeneration: before?.generation || '',
      publishedAt,
      eventUpdatedAt: event.updatedAt || null,
      sourceStamp,
      checkedAt: publishedAt,
      rowCount: rows.length,
      variants: variants.map((variant) => ({
        key: variant.key,
        groups: variant.groups.map(({ entries, ...group }) => ({ ...group, lastUpdatedAt: engine.getLastUpdatedAt(entries) }))
      })),
      discovery
    };
    if (before) {
      const result = await LeaderboardPublication.updateOne({ _id: event._id, generation: before.generation }, { $set: manifest });
      if (result.matchedCount !== 1) {
        await discard();
        return { ...summary, status: 'superseded' };
      }
    } else {
      await LeaderboardPublication.create({ _id: event._id, ...manifest });
    }
  } catch (error) {
    await discard();
    if (error.code === 11000) return { ...summary, status: 'superseded' };
    throw error;
  }

  // Readers may still hold the generation just replaced, so only the one before it goes.
  if (before?.previousGeneration) {
    await LeaderboardStanding.deleteMany({ eventId: event._id, generation: before.previousGeneration });
  }
  return { ...summary, status: 'published', generation };
}

/** Rebuild one variant's base groups from a published generation, in the engine's order. */
async function readBaseGroups(publication, key) {
  const variant = publication?.variants?.find((item) => item.key === key);
  if (!variant) return null;
  const rows = await LeaderboardStanding.find({
    eventId: publication._id,
    generation: publication.generation,
    variant: key,
    groupKey: { $ne: 'all-categories' }
  }).sort({ groupKey: 1, position: 1 }).select('groupKey entry').lean();
  // A generation deleted by a later rebuild while being read would come back short.
  const expected = variant.groups
    .filter((group) => group.key !== 'all-categories')
    .reduce((total, group) => total + group.stats.totalEntries, 0);
  if (rows.length !== expected) return null;
  const byGroup = new Map();
  for (const row of rows) {
    if (!byGroup.has(row.groupKey)) byGroup.set(row.groupKey, []);
    byGroup.get(row.groupKey).push(row.entry);
  }
  return variant.groups
    .filter((group) => group.key !== 'all-categories')
    .map(({ lastUpdatedAt, ...group }) => ({ ...group, entries: byGroup.get(group.key) || [] }));
}

async function listPublishableSlugs() {
  // The same rule the leaderboard pages use, so reconciliation does not keep marking events
  // that can never be published.
  const events = await Event.find(getPublicEventVisibilityQuery()).select('slug').sort({ _id: 1 }).lean();
  return events.map((event) => event.slug).filter(Boolean);
}

module.exports = {
  buildEventReadModel,
  readBaseGroups,
  computeEvent,
  listVariants,
  computeSourceStamp,
  listPublishableSlugs,
  variantKey
};
