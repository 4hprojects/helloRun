const crypto = require('crypto');
const mongoose = require('mongoose');
const { roundKm } = require('../utils/round-distance');
const Submission = require('../models/Submission');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const { getHeldRegistrationIds } = require('./payment-hold.service');
const User = require('../models/User');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const { getAccumulatedLeaderboardRows } = require('./accumulated-activity.service');
const { resolveAccumulatedTargetDistanceKm, resolveAccumulatedTargetSteps } = require('./accumulated-target.service');
const { getPublicEventVisibilityQuery, isPublicEventVisible } = require('../utils/public-event-visibility');
const { getRedisClient } = require('../config/redis');
const { formatPlatformDate } = require('../utils/platform-date');
const logger = require('../utils/logger');
const { isSharedCacheEnabled, readThrough, readRevision, bumpLeaderboardRevision } = require('./leaderboard-read.service');
const { getEventCardDisplayState } = require('./public-event-list.service');
const { isAccumulatedChallenge, resolveChallengeConfig } = require('../utils/challenge-metrics');

const LEADERBOARD_CACHE_TTL_SECONDS = 60;

const ALLOWED_EVENT_LEADERBOARD_COLUMNS = ['rank', 'runner', 'category', 'department', 'distance', 'elevation', 'activities', 'steps', 'time', 'pace', 'status'];
const DEFAULT_EVENT_LEADERBOARD_COLUMNS = ['rank', 'runner', 'category', 'distance', 'time', 'pace', 'status'];
const DEFAULT_EVENT_IMAGE_URL = '/images/helloRun-icon.webp';

async function getLeaderboardDiscoveryData(rawFilters = {}) {
  const filters = normalizeLeaderboardDiscoveryFilters(rawFilters);
  const now = rawFilters.now instanceof Date ? rawFilters.now : new Date();
  const query = {
    ...getPublicEventVisibilityQuery(now),
    leaderboardRecognitionEnabled: { $ne: false },
    'leaderboardSettings.enabled': { $ne: false }
  };

  if (rawFilters.visibility === 'public') {
    query['leaderboardSettings.visibility'] = 'public';
  }
  if (rawFilters.explicitlyEnabled === true) {
    query.leaderboardRecognitionEnabled = true;
    query['leaderboardSettings.enabled'] = true;
  }
  if (rawFilters.activeOnly === true) {
    query.$and = [
      ...(query.$and || []),
      { $or: [{ eventEndAt: { $exists: false } }, { eventEndAt: null }, { eventEndAt: { $gte: now } }] }
    ];
  }

  if (filters.q) {
    const safePattern = new RegExp(escapeRegex(filters.q), 'i');
    query.$and = query.$and || [];
    query.$and.push({
      $or: [
        { title: safePattern },
        { organiserName: safePattern },
        { description: safePattern }
      ]
    });
  }
  if (filters.distance) {
    query.raceDistances = filters.distance;
  }
  if (filters.mode) {
    query.$or = [
      { eventType: filters.mode },
      { eventTypesAllowed: filters.mode }
    ];
  }

  const events = await Event.find(query)
    .select('title slug description organiserName eventType eventTypesAllowed raceDistances eventStartAt eventEndAt registrationOpenAt registrationCloseAt bannerImageUrl leaderboardRecognitionEnabled leaderboardSettings virtualCompletionMode challengeMetrics primaryChallengeMetric targetSteps targetDistanceKm createdAt updatedAt')
    .sort({ eventStartAt: -1, updatedAt: -1, createdAt: -1 })
    .lean();

  const filteredEvents = events
    .map((event) => ({ event, settings: resolveEventLeaderboardSettings(event) }))
    .filter((item) => item.settings.enabled)
    .filter((item) => !filters.type || item.settings.type === filters.type);
  const eventIds = filteredEvents.map((item) => item.event._id).filter(Boolean);
  const [submissionStats, accumulatedStats] = await getDirectoryStats(filteredEvents);

  const allCards = filteredEvents
    .map(({ event, settings }) => formatLeaderboardDiscoveryCard({
      event,
      settings,
      submissionStats: submissionStats.get(String(event._id)),
      accumulatedStats: accumulatedStats.get(String(event._id)),
      now
    }))
    .sort((a, b) => compareLeaderboardDiscoveryCards(a, b, filters));
  const totalPages = Math.max(1, Math.ceil(allCards.length / filters.limit));
  const currentPage = Math.min(filters.page, totalPages);
  const offset = (currentPage - 1) * filters.limit;
  const cards = allCards.slice(offset, offset + filters.limit);
  const normalizedFilters = { ...filters, page: currentPage };
  const activeFilters = getLeaderboardDiscoveryActiveFilters(normalizedFilters);

  return {
    filters: normalizedFilters,
    cards,
    options: {
      types: [
        { value: 'race_result', label: 'Race Result' },
        { value: 'accumulated_challenge', label: 'Accumulated Challenge' }
      ],
      distances: getUniqueEventDistances(events),
      modes: ['virtual', 'onsite']
    },
    stats: {
      totalEvents: filteredEvents.length,
      totalShown: cards.length,
      totalVerifiedResults: allCards.reduce((sum, card) => sum + card.verifiedCount, 0),
      totalPendingResults: allCards.reduce((sum, card) => sum + card.pendingCount, 0)
    },
    filterMeta: {
      activeFilters,
      activeFilterCount: activeFilters.length,
      hasActiveFilters: activeFilters.length > 0,
      clearFiltersUrl: buildLeaderboardDiscoveryUrl(getClearedLeaderboardDiscoveryFilters(normalizedFilters))
    },
    pagination: {
      page: currentPage,
      limit: filters.limit,
      total: allCards.length,
      totalPages,
      from: allCards.length ? offset + 1 : 0,
      to: Math.min(offset + filters.limit, allCards.length),
      getPageUrl: (page) => `${buildLeaderboardDiscoveryUrl(normalizedFilters, page)}#leaderboard-results`
    },
    seo: {
      canonicalUrl: buildLeaderboardDiscoveryCanonicalUrl(normalizedFilters, currentPage, rawFilters.baseUrl)
    }
  };
}

// Top ten and the signed-in runner's own row on the homepage.
function isHomepageTopTenEnabled(env = process.env) {
  return ['1', 'true'].includes(String(env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED || '').trim().toLowerCase());
}

function getHomepageEntryLimit() {
  return isHomepageTopTenEnabled() ? 10 : 5;
}

function isDirectorySummaryEnabled(env = process.env) {
  return ['1', 'true'].includes(String(env.LEADERBOARD_DIRECTORY_SUMMARY_ENABLED || '').trim().toLowerCase());
}

// Counts for the directory: from each event's published summary where it is current, and
// from the source records only for the events where it is not.
async function getDirectoryStats(items = []) {
  const eventIds = items.map((item) => item.event._id).filter(Boolean);
  if (!isDirectorySummaryEnabled()) return getDiscoveryStats(eventIds);
  // Required late: the update service depends on this module through the builder.
  const { getCurrentPublicationSummaries } = require('./leaderboard-update.service');
  const published = await getCurrentPublicationSummaries(items.map((item) => item.event));
  const missing = eventIds.filter((id) => !published.has(String(id)));
  const [submissionStats, accumulatedStats] = await getDiscoveryStats(missing);
  for (const { event, settings } of items) {
    const summary = published.get(String(event._id))?.discovery;
    if (!summary) continue;
    const target = settings.type === 'accumulated_challenge' ? accumulatedStats : submissionStats;
    target.set(String(event._id), summary);
  }
  return [submissionStats, accumulatedStats];
}

// Polling is only offered with the shared cache, which keeps a poll to a couple of small reads.
function isLiveRefreshEnabled(env = process.env) {
  return isSharedCacheEnabled(env)
    && ['1', 'true'].includes(String(env.LEADERBOARD_LIVE_REFRESH_ENABLED || '').trim().toLowerCase());
}

/**
 * The public part of the homepage boards. `version` also moves when a ranking changes below
 * the listed rows, so a signed-in page knows to ask for its own standing again.
 */
async function getPublicHomepageStandings() {
  const [slides, revision] = await Promise.all([getHomepageLeaderboardSlides(), readRevision()]);
  const body = {
    events: slides.map((slide) => slide.eventSlug),
    standings: slides.filter((slide) => slide.type === 'standings').map((slide) => ({
      eventSlug: slide.eventSlug,
      categoryKey: slide.categoryKey,
      entries: slide.entries,
      lastUpdatedAt: slide.lastUpdatedAt,
      lastUpdatedLabel: slide.lastUpdatedLabel
    }))
  };
  const version = crypto.createHash('sha1').update(`${revision}|${JSON.stringify(body)}`).digest('hex');
  return { version, ...body };
}

function getDiscoveryStats(eventIds = []) {
  const load = () => Promise.all([
    getSubmissionDiscoveryStats(eventIds),
    getAccumulatedDiscoveryStats(eventIds)
  ]);
  if (!isSharedCacheEnabled() || !eventIds.length) return load();
  // Keyed by the exact event set, so search text never creates new keys on its own.
  const key = `discovery-stats:${crypto.createHash('sha1').update(eventIds.map(String).sort().join(',')).digest('hex')}`;
  return readThrough({ key, load });
}

// Changes when any public event is added, removed or edited, including its settings.
async function getPublicEventStamp(now) {
  const events = await Event.find(getPublicEventVisibilityQuery(now)).select('_id updatedAt').lean();
  return crypto.createHash('sha1')
    .update(events.map((event) => `${event._id}:${new Date(event.updatedAt || 0).getTime()}`).sort().join(','))
    .digest('hex');
}

async function getHomepageLeaderboardSlides(options = {}) {
  const injected = Array.isArray(options.candidates) || typeof options.loadLeaderboard === 'function';
  if (injected || !isSharedCacheEnabled()) return (await buildHomepageLeaderboardSlides(options)).slides;
  const now = options.now instanceof Date ? options.now : new Date();
  const result = await readThrough({
    key: `homepage:${clampInt(options.slideLimit, 1, 12, 6)}:${clampInt(options.entryLimit, 1, 10, getHomepageEntryLimit())}`,
    stamp: () => getPublicEventStamp(now),
    load: () => buildHomepageLeaderboardSlides({ ...options, now }),
    // A slide dropped by a passing error must not stay missing for the whole TTL.
    isCacheable: (value) => value.complete
  });
  return result.slides;
}

async function buildHomepageLeaderboardSlides(options = {}) {
  const now = options.now instanceof Date ? options.now : new Date();
  const slideLimit = clampInt(options.slideLimit, 1, 12, 6);
  const entryLimit = clampInt(options.entryLimit, 1, 10, getHomepageEntryLimit());
  const loadLeaderboard = typeof options.loadLeaderboard === 'function'
    ? options.loadLeaderboard
    : getEventLeaderboard;
  const cards = Array.isArray(options.candidates)
    ? options.candidates
    : (await getLeaderboardDiscoveryData({
      now,
      limit: 200,
      visibility: 'public',
      explicitlyEnabled: true,
      activeOnly: true
    })).cards;

  const candidates = cards
    .filter((card) => (
      card.slug && card.leaderboardVisibility === 'public' && isEventActiveOrUpcoming(card, now)
    ))
    .sort((a, b) => compareHomepageLeaderboardCards(a, b, now))
    .slice(0, slideLimit);

  const slides = await Promise.all(candidates.map(async (card) => {
    try {
      return await buildHomepageLeaderboardSlide(card, { now, entryLimit, loadLeaderboard });
    } catch (error) {
      // Drop only this event. Showing it as "no results yet" would be untrue.
      logger.warn('Homepage leaderboard slide unavailable.', {
        eventSlug: card.slug,
        error: error?.message || String(error)
      });
      return undefined;
    }
  }));
  const complete = !slides.includes(undefined);
  return { complete, slides: slides.filter(Boolean) };
}

async function buildHomepageLeaderboardSlide(card, { now, entryLimit, loadLeaderboard }) {
  const registration = getEventCardDisplayState(card, now);
  const isUpcoming = isEventUpcoming(card, now);
  const hasVerifiedResults = Number(card.verifiedCount || 0) > 0;
  const startLabel = formatPlatformDate(card.eventStartAt, 'Start date not listed');
  const endLabel = formatPlatformDate(card.eventEndAt, '');
  const base = {
    eventTitle: card.title,
    eventSlug: card.slug,
    eventHref: `/events/${card.slug}`,
    lifecycle: isUpcoming ? 'upcoming' : 'active',
    lifecycleLabel: isUpcoming ? 'Upcoming' : 'Active',
    dateLabel: endLabel && endLabel !== startLabel ? `${startLabel} – ${endLabel}` : startLabel,
    modeLabel: card.modeLabel || '',
    distanceLabel: card.distanceLabel || '',
    registrationHelper: registration.helper,
    isRegistrationOpen: registration.key === 'open',
    isRegistrationClosed: registration.key === 'closed'
  };
  const bannerUrl = card.imageUrl && card.imageUrl !== DEFAULT_EVENT_IMAGE_URL ? card.imageUrl : '';
  const eventSlide = { ...base, type: 'event', hasVerifiedResults, bannerUrl };
  if (!hasVerifiedResults) return eventSlide;

  const leaderboard = await loadLeaderboard(card.slug, { page: 1, limit: 500 });
  // Visibility can change between discovery and load.
  if (!leaderboard || leaderboard.settings.visibility !== 'public') return null;

  const group = selectHomepageLeaderboardGroup(leaderboard.groups);
  const entries = (group?.entries || [])
    .filter((entry) => entry.status === 'verified' && Number.isInteger(entry.rank))
    .slice(0, entryLimit)
    .map((entry) => formatHomepageLeaderboardEntry(entry, leaderboard.settings.type));
  if (!entries.length) return eventSlide;

  const lastUpdatedAt = getLastUpdatedAt(group.entries);
  return {
    ...base,
    type: 'standings',
    href: `/events/${card.slug}/leaderboard?distance=${encodeURIComponent(group.key)}`,
    leaderboardType: leaderboard.settings.type,
    categoryKey: group.key,
    categoryLabel: group.label,
    rankingExplanation: leaderboard.rankingExplanation,
    lastUpdatedAt,
    lastUpdatedLabel: formatDateTimeLabel(lastUpdatedAt),
    entries
  };
}

/**
 * One runner's place in their registered category, ranked over the whole eligible population
 * and never limited by page size. The public cutoff applies to the listed rows, not to the
 * runner's own rank. Callers must already have authorized the viewer for this event.
 */
async function findRunnerStanding(eventSlug, userId, { entryLimit = 10 } = {}) {
  const safeUserId = normalizeObjectId(userId);
  if (!safeUserId) return null;
  const board = await getEventLeaderboard(eventSlug, {
    includeUnpublishedRanks: true,
    includeFullGroups: true,
    currentUserId: safeUserId
  });
  if (!board) return null;
  const registration = await Registration.findOne({
    eventId: board.event.id,
    userId: safeUserId,
    status: { $nin: ['cancelled', 'refunded'] }
  }).select('raceDistance consentToLeaderboard leaderboardDisplayPreference').lean();
  const base = { eventSlug, settings: board.settings, eventId: board.event.id, generation: board.generation || null };
  if (!registration) return { ...base, state: 'not_registered' };

  const groupKey = getEventLeaderboardGroupKey(registration.raceDistance);
  const group = board.fullGroups.find((item) => item.key === groupKey);
  const verified = (group?.entries || []).filter((entry) => entry.status === 'verified');
  const ownIndex = verified.findIndex((entry) => entry.userId === safeUserId);
  const cutoff = Number(board.settings.publicRankCutoff || 0);
  const listed = verified.filter((entry) => !cutoff || entry.rank <= cutoff).slice(0, entryLimit);
  const result = {
    ...base,
    groupKey,
    groupLabel: group?.label || registration.raceDistance || '',
    population: verified.length,
    entries: listed.map((entry) => ({
      ...formatHomepageLeaderboardEntry(entry, board.settings.type),
      isCurrentUser: entry.userId === safeUserId
    }))
  };
  if (ownIndex >= 0) {
    return { ...result, state: 'ranked', own: formatHomepageLeaderboardEntry(verified[ownIndex], board.settings.type) };
  }
  if (!isRegistrationPublicOnLeaderboard(registration)) return { ...result, state: 'not_listed' };

  const accumulated = board.settings.type === 'accumulated_challenge';
  const pending = accumulated
    ? await getRunnerPendingAccumulatedStanding(board.event, safeUserId, board.settings, registration.raceDistance)
    : await getRunnerPendingStanding(board.event.id, safeUserId, board.settings, registration.raceDistance);
  if (pending && pending.status === 'pending_review') {
    return { ...result, state: 'pending', own: formatHomepageLeaderboardEntry(pending, board.settings.type) };
  }
  return { ...result, state: 'unranked' };
}

// Active events with results, then active events without, then upcoming by start date.
function compareHomepageLeaderboardCards(a, b, now) {
  const group = (card) => {
    if (isEventUpcoming(card, now)) return 2;
    return Number(card.verifiedCount || 0) > 0 ? 0 : 1;
  };
  return compareNumbers(group(a), group(b))
    || compareNumbers(getTimeValue(a.eventStartAt), getTimeValue(b.eventStartAt))
    || compareStrings(a.slug, b.slug);
}

function isEventUpcoming(event, now = new Date()) {
  return getTimeValue(event?.eventStartAt) > now.getTime();
}

function selectHomepageLeaderboardGroup(groups = []) {
  return groups.reduce((selected, group) => {
    const verifiedEntries = Number(group?.stats?.verifiedEntries || 0);
    if (verifiedEntries <= 0) return selected;
    if (!selected || verifiedEntries > Number(selected.stats?.verifiedEntries || 0)) return group;
    return selected;
  }, null);
}

function formatHomepageLeaderboardEntry(entry, leaderboardType) {
  const common = {
    rank: entry.rank,
    runnerName: entry.runnerName || 'Runner',
    participationMode: entry.participationMode || '',
    statusLabel: entry.statusLabel || 'Verified'
  };
  if (leaderboardType === 'accumulated_challenge') {
    return {
      ...common,
      primaryMetric: entry.primaryMetricLabel || entry.distanceLabel || '',
      secondaryMetric: `${Number(entry.activityCount || 0).toLocaleString('en-US')} ${Number(entry.activityCount || 0) === 1 ? 'activity' : 'activities'}`
    };
  }
  return {
    ...common,
    primaryMetric: entry.timeLabel || '',
    secondaryMetric: entry.paceLabel || ''
  };
}

async function getLeaderboardData(rawFilters = {}) {
  const filters = normalizeLeaderboardFilters(rawFilters);
  const query = buildLeaderboardQuery(filters);

  const rows = await Submission.find(query)
    .sort({ elapsedMs: 1, submittedAt: 1, createdAt: 1 })
    .limit(filters.limit)
    .populate({ path: 'runnerId', select: 'firstName lastName displayName email' })
    .populate({ path: 'eventId', select: 'title slug status isDeleted isPersonalRecord publicListingAvailableAt' })
    .select('eventId runnerId raceDistance participationMode elapsedMs submittedAt')
    .lean();

  const visibleRows = rows.filter((item) => isPublicEventVisible(item.eventId));
  const singleEntries = visibleRows.map((item) => ({
    rank: 0,
    submissionId: String(item._id),
    runnerName: getRunnerDisplayName(item.runnerId),
    eventTitle: item.eventId?.title || 'Event unavailable',
    eventSlug: item.eventId?.slug || '',
    raceDistance: item.raceDistance || 'N/A',
    participationMode: item.participationMode || 'N/A',
    elapsedMs: Number(item.elapsedMs || 0),
    elapsedLabel: formatElapsedMs(item.elapsedMs),
    submittedAt: item.submittedAt || null,
    leaderboardType: 'single_activity'
  }));

  const accumulatedRows = await getAccumulatedLeaderboardRows({
    eventId: filters.eventId ? new mongoose.Types.ObjectId(filters.eventId) : null,
    distance: filters.distance,
    mode: filters.mode,
    submittedAt: query.submittedAt,
    limit: filters.limit
  });
  const accumulatedEntries = await hydrateAccumulatedLeaderboardRows(accumulatedRows);
  const entries = [...singleEntries, ...accumulatedEntries]
    .sort((a, b) => {
      if (a.leaderboardType === 'accumulated' || b.leaderboardType === 'accumulated') {
        return Number(b.primaryTotal || b.approvedDistanceKm || 0) - Number(a.primaryTotal || a.approvedDistanceKm || 0);
      }
      return Number(a.elapsedMs || 0) - Number(b.elapsedMs || 0);
    })
    .slice(0, filters.limit)
    .map((item, index) => ({ ...item, rank: index + 1 }));

  const [totalApproved, events, distances, modes] = await Promise.all([
    Submission.countDocuments({ status: 'approved', isPersonalRecord: { $ne: true } }),
    getLeaderboardEvents(),
    Submission.distinct('raceDistance', { status: 'approved', isPersonalRecord: { $ne: true } }),
    Submission.distinct('participationMode', { status: 'approved', isPersonalRecord: { $ne: true } })
  ]);

  return {
    filters,
    entries,
    options: {
      events,
      distances: distances
        .map((item) => String(item || '').trim())
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b)),
      modes: modes
        .map((item) => String(item || '').trim())
        .filter((item) => item === 'virtual' || item === 'onsite')
        .sort()
    },
    stats: {
      totalApproved,
      totalShown: entries.length
    }
  };
}

function isDetailSnapshotEnabled(env = process.env) {
  return ['1', 'true'].includes(String(env.LEADERBOARD_DETAIL_SNAPSHOT_ENABLED || '').trim().toLowerCase());
}

// Required late in both: these services depend on this module.
async function getPinnedPublication(event) {
  if (!isDetailSnapshotEnabled()) return null;
  return require('./leaderboard-update.service').getCurrentPublication(event);
}

async function readPublishedGroups(publication, variantKey) {
  try {
    return await require('./leaderboard-build.service').readBaseGroups(publication, variantKey);
  } catch (error) {
    logger.warn('Published standings could not be read.', { eventId: String(publication._id), error: error.message });
    return null;
  }
}

// Recognition cards need their own clean population alongside the main table.
async function readRecognitionGroups(event, kind, publication, load) {
  const loadGroups = async () => (publication && await readPublishedGroups(publication, kind)) || load();
  if (!isSharedCacheEnabled()) return loadGroups();
  return readThrough({
    key: `${kind}:${event.slug}`,
    stamp: () => getEventCacheStamp(event, publication),
    load: loadGroups
  });
}

function getEventCacheStamp(event, publication) {
  return `${new Date(event.updatedAt || 0).getTime()}:${publication?.generation || ''}`;
}

// Ranked groups before filtering and cutoff, from Redis when it is configured.
// Without a cacheKey it always reads the source records, which is what the read-model builder needs.
async function loadEventBaseGroups(event, querySettings, cacheKey = '') {
  // The shared cache replaces Redis: a Redis entry carries no revision stamp.
  const redis = !cacheKey || isSharedCacheEnabled() ? null : getRedisClient();
  if (redis) {
    try {
      const raw = await redis.get(cacheKey);
      if (raw) return JSON.parse(raw);
    } catch (_) { /* ignore cache errors */ }
  }

  const officialEntries = querySettings.primaryMetric === 'consistency'
    ? await getAccumulatedConsistencyEntries(event, querySettings)
    : querySettings.type === 'accumulated_challenge'
      ? await getAccumulatedEventEntries(event, querySettings)
      : await getRaceResultEventEntries(event, querySettings);
  // Consistency ranking only reflects fully-qualified, approved history —
  // there's no meaningful "pending consistency" standing to show alongside it.
  const pendingEntries = querySettings.showPending && querySettings.primaryMetric !== 'consistency'
    ? await getPendingEventEntries(event, querySettings)
    : [];

  const baseGroups = buildEventLeaderboardGroups([...officialEntries, ...pendingEntries], event, { includeConfiguredDistances: true });

  if (redis) {
    redis.set(cacheKey, JSON.stringify(baseGroups), 'EX', LEADERBOARD_CACHE_TTL_SECONDS).catch(() => {});
  }
  return baseGroups;
}

async function getEventLeaderboard(eventSlug, rawOptions = {}) {
  const event = await getLeaderboardEventBySlug(eventSlug);
  if (!event) return null;
  const settings = resolveEventLeaderboardSettings(event, rawOptions.metric);
  if (!settings.enabled) return null;

  const options = normalizeEventLeaderboardOptions(rawOptions);
  const includeUnpublishedRanks = rawOptions.includeUnpublishedRanks === true;
  const isEventWideMetricView = settings.type === 'accumulated_challenge'
    && ['steps', 'elevation', 'consistency'].includes(options.metric);
  const querySettings = isEventWideMetricView ? { ...settings, hideFlagged: true } : settings;

  const metricCacheKey = `${settings.primaryMetric}:${settings.trackedMetrics.join('+')}:${querySettings.hideFlagged ? 'clean' : 'all'}`;
  // One publication for the whole request, so every table on the page is the same generation.
  const publication = await getPinnedPublication(event);
  const loadBaseGroups = async () => (publication && await readPublishedGroups(publication, metricCacheKey))
    || loadEventBaseGroups(event, querySettings, `leaderboard:v7:${eventSlug}:${metricCacheKey}`);
  const baseGroups = isSharedCacheEnabled()
    ? await readThrough({
      key: `event:${eventSlug}:${metricCacheKey}`,
      stamp: () => getEventCacheStamp(event, publication),
      load: loadBaseGroups
    })
    : await loadBaseGroups();

  // Category leaders and recognition cards use a stable, clean population even
  // while the detailed table is showing consistency or organizer-visible flags.
  let recognitionGroups = baseGroups;
  if (settings.type === 'accumulated_challenge' && (settings.primaryMetric === 'consistency' || settings.hideFlagged === false)) {
    recognitionGroups = await readRecognitionGroups(event, 'recognition', publication, async () => buildEventLeaderboardGroups(
      await getAccumulatedEventEntries(event, { ...settings, primaryMetric: 'distance', hideFlagged: true }),
      event,
      { includeConfiguredDistances: true }
    ));
  }

  let consistencyGroups = settings.primaryMetric === 'consistency' && settings.hideFlagged !== false
    ? baseGroups
    : [];
  if (settings.type === 'accumulated_challenge' && settings.showMostConsistentCard && !consistencyGroups.length) {
    consistencyGroups = await readRecognitionGroups(event, 'consistency', publication, async () => buildEventLeaderboardGroups(
      await getAccumulatedConsistencyEntries(event, { ...settings, hideFlagged: true }),
      event,
      { includeConfiguredDistances: true }
    ));
  }

  const effectiveOptions = {
    ...options,
    distance: isEventWideMetricView ? '' : options.distance,
    category: isEventWideMetricView ? '' : options.category
  };
  // Rank the complete eligible population first. The public cutoff is then
  // applied before search or pagination so neither interface can discover a
  // lower-ranked participant. Internal personal-standing lookups may opt into
  // the complete set without exposing it in the public response.
  const rankedGroups = isEventWideMetricView
    ? [buildEventWideLeaderboardGroup(baseGroups, settings.primaryMetric)]
    : baseGroups;
  const publishedGroups = includeUnpublishedRanks
    ? rankedGroups
    : applyPublicRankCutoff(rankedGroups, settings.publicRankCutoff);
  const publishedCategoryGroups = includeUnpublishedRanks
    ? baseGroups
    : applyPublicRankCutoff(baseGroups, settings.publicRankCutoff);
  const groups = isEventWideMetricView
    ? [filterEventWideLeaderboardGroup(publishedGroups[0], effectiveOptions)]
    : filterEventLeaderboardGroups(publishedGroups, event, effectiveOptions);

  const runnerDistance = options.distance || isEventWideMetricView
    ? ''
    : await getRunnerRegisteredDistance(event._id, rawOptions.currentUserId);
  const activeDistance = isEventWideMetricView
    ? { key: 'all-categories', label: 'All categories', value: 'All categories', categoryId: '', goalLabel: 'Event-wide standings', distanceKm: null, targetSteps: null }
    : resolveActiveDistance({ groups, requestedDistance: options.distance, runnerDistance });
  const activeGroup = groups.find((group) => group.key === activeDistance.key) || createEmptyLeaderboardGroup(activeDistance);
  const activeEntries = activeGroup.entries || [];
  const officialEntries = activeEntries.filter((entry) => entry.status === 'verified');
  const pendingEntries = activeEntries.filter((entry) => entry.status === 'pending_review');
  const primaryEntries = options.status === 'pending_review' ? pendingEntries : officialEntries;
  const isPublicOfficialRankLimited = !includeUnpublishedRanks
    && Number(settings.publicRankCutoff || 0) > 0
    && options.status !== 'pending_review';
  const resultTotalPages = isPublicOfficialRankLimited
    ? 1
    : Math.max(1, Math.ceil(primaryEntries.length / options.limit));
  const resultPage = isPublicOfficialRankLimited ? 1 : Math.min(options.page, resultTotalPages);
  const resultOffset = (resultPage - 1) * options.limit;
  const responseLimit = isPublicOfficialRankLimited
    ? Math.max(Number(settings.publicRankCutoff || 0), primaryEntries.length, 1)
    : options.limit;
  const paged = options.status === 'pending_review'
    ? pendingEntries.slice(resultOffset, resultOffset + options.limit)
    : officialEntries.slice(resultOffset, resultOffset + responseLimit);
  const distanceOptions = publishedCategoryGroups.map((group) => ({
    key: group.key,
    label: group.label,
    value: group.value,
    categoryId: group.categoryId,
    goalLabel: group.goalLabel,
    distanceKm: group.distanceKm,
    targetSteps: group.targetSteps,
    totalEntries: group.stats.totalEntries,
    verifiedEntries: group.stats.verifiedEntries,
    pendingEntries: group.stats.pendingEntries
  }));
  const categoryCards = buildLeaderboardCategoryCards(recognitionGroups);
  const overviewStats = {
    categoryCount: categoryCards.length,
    totalEntries: categoryCards.reduce((total, card) => total + card.stats.totalEntries, 0),
    verifiedEntries: categoryCards.reduce((total, card) => total + card.stats.verifiedEntries, 0),
    pendingEntries: categoryCards.reduce((total, card) => total + card.stats.pendingEntries, 0),
    lastUpdatedAt: getLastUpdatedAt(baseGroups.flatMap((group) => group.entries || []))
  };
  const highestSteps = buildHighestStepsHighlight(recognitionGroups, settings);
  const highestElevation = buildHighestElevationHighlight(recognitionGroups, settings);
  const mostConsistent = buildMostConsistentHighlight(consistencyGroups, settings);
  const filters = {
    ...effectiveOptions,
    page: resultPage,
    limit: responseLimit,
    distance: isEventWideMetricView ? '' : activeDistance.key,
    category: isEventWideMetricView ? '' : activeDistance.key
  };

  return {
    // Whole ranked population, for server-side own-rank lookups only.
    ...(rawOptions.includeFullGroups ? { fullGroups: rankedGroups, generation: publication?.generation || null } : {}),
    event: formatLeaderboardEvent(event),
    settings,
    filters,
    entries: paged,
    officialEntries: options.status === 'pending_review' ? [] : officialEntries.slice(resultOffset, resultOffset + responseLimit),
    pendingEntries: options.status === 'verified' || resultPage > 1 ? [] : pendingEntries.slice(0, options.limit),
    groups,
    distanceOptions,
    categoryCards,
    highlights: { highestSteps, highestElevation, mostConsistent },
    isEventWideMetricView,
    overviewStats,
    activeDistance,
    pagination: {
      page: resultPage,
      limit: responseLimit,
      total: primaryEntries.length,
      totalPages: resultTotalPages
    },
    stats: {
      totalEntries: activeGroup.stats.totalEntries,
      verifiedEntries: activeGroup.stats.verifiedEntries,
      pendingEntries: activeGroup.stats.pendingEntries,
      lastUpdatedAt: getLastUpdatedAt(activeEntries)
    },
    rankingExplanation: settings.type === 'accumulated_challenge'
      ? (settings.primaryMetric === 'consistency'
        ? `Ranked by most active days (minimum ${MIN_CONSISTENCY_ACTIVE_DAYS}), tie-broken by total steps, then distance, then elevation. Only approved submissions count.`
        : settings.primaryMetric === 'elevation'
          ? 'Ranked by highest verified elevation gain. Only approved submissions count.'
          : `Ranked by highest verified ${settings.primaryMetric}. Official rankings include approved submissions only.`)
      : 'Ranked by fastest verified time. Official rankings include approved submissions only.'
  };
}

function invalidateLeaderboardCache(eventSlug) {
  const revised = bumpLeaderboardRevision();
  const redis = getRedisClient();
  if (!redis || !eventSlug) return revised;
  const legacyKeys = [
    `leaderboard:${eventSlug}`,
    `leaderboard:v2:${eventSlug}`,
    `leaderboard:v3:${eventSlug}:distance:distance`,
    `leaderboard:v3:${eventSlug}:steps:steps`,
    `leaderboard:v3:${eventSlug}:distance:distance+steps`,
    `leaderboard:v3:${eventSlug}:steps:distance+steps`
  ];
  redis.del(...legacyKeys).catch(() => {});
  if (typeof redis.scanStream !== 'function') return revised;
  const stream = redis.scanStream({ match: `leaderboard:v*:${eventSlug}:*`, count: 25 });
  stream.on('data', (keys) => {
    if (keys.length) redis.del(...keys).catch(() => {});
  });
  stream.on('error', () => {});
  return revised;
}

// The active group of a board built with every rank, never a page of it.
function getActiveGroupEntries(data, status = 'verified') {
  const group = data.groups.find((item) => item.key === data.activeDistance.key);
  return (group?.entries || []).filter((entry) => entry.status === status);
}

function getNearbyFrom(official, userId) {
  const index = official.findIndex((item) => String(item.userId || '') === userId);
  if (index < 0) return [];
  return official.slice(Math.max(0, index - 2), index + 3).map((item) => ({
    ...item,
    isCurrentUser: String(item.userId || '') === userId
  }));
}

async function getMyStanding(eventSlug, userId, rawOptions = {}) {
  const safeUserId = normalizeObjectId(userId);
  if (!safeUserId) return null;
  const published = await getPublishedMyStanding(eventSlug, safeUserId, rawOptions);
  if (published !== undefined) return published;

  const data = await getEventLeaderboard(eventSlug, {
    ...rawOptions,
    currentUserId: safeUserId,
    includeUnpublishedRanks: true
  });
  if (!data) return null;
  const primaryStatus = normalizePublicStatus(rawOptions.status) === 'pending_review' ? 'pending_review' : 'verified';
  const entry = getActiveGroupEntries(data, primaryStatus).find((item) => String(item.userId || '') === safeUserId) || null;
  const pendingProgress = data.settings.type === 'accumulated_challenge'
    ? await getRunnerPendingAccumulatedStanding(
        data.event,
        safeUserId,
        data.settings,
        data.isEventWideMetricView ? '' : (data.activeDistance?.value || data.activeDistance?.label)
      )
    : null;
  if (entry) {
    const isBelowPublicCutoff = Number(data.settings.publicRankCutoff || 0) > 0
      && Number.isInteger(entry.rank)
      && entry.rank > Number(data.settings.publicRankCutoff);
    return {
      event: data.event,
      settings: data.settings,
      stats: data.stats,
      standing: entry,
      pendingProgress,
      nearby: isBelowPublicCutoff ? [] : await getNearbyRunners(eventSlug, userId, rawOptions, data)
    };
  }

  const pending = pendingProgress || await getRunnerPendingStanding(
    data.event.id,
    safeUserId,
    data.settings,
    data.activeDistance?.value || data.activeDistance?.label
  );
  return {
    event: data.event,
    settings: data.settings,
    stats: data.stats,
    standing: pending,
    pendingProgress,
    nearby: []
  };
}

// Two ranks either side, among published ranks only. `board` avoids building it twice.
async function getNearbyRunners(eventSlug, userId, rawOptions = {}, board = null) {
  const safeUserId = normalizeObjectId(userId);
  if (!safeUserId) return [];
  const data = board || await getEventLeaderboard(eventSlug, { ...rawOptions, currentUserId: safeUserId });
  if (!data) return [];
  const cutoff = Number(data.settings.publicRankCutoff || 0);
  const official = getActiveGroupEntries(data)
    .filter((item) => Number.isInteger(item.rank) && (!cutoff || item.rank <= cutoff));
  return getNearbyFrom(official, safeUserId);
}

/**
 * A ranked runner's standing read straight from a published generation: their row, the two
 * either side and the group totals, without loading the rest of the board. Returns undefined
 * whenever that is not possible, so the caller uses the full path.
 */
async function getPublishedMyStanding(eventSlug, userId, rawOptions = {}) {
  if (!isDetailSnapshotEnabled()) return undefined;
  const options = normalizeEventLeaderboardOptions(rawOptions);
  if (options.mode || options.status || options.search) return undefined;
  try {
    const event = await getLeaderboardEventBySlug(eventSlug);
    if (!event) return undefined;
    const settings = resolveEventLeaderboardSettings(event, options.metric);
    const eventWide = settings.type === 'accumulated_challenge'
      && ['steps', 'elevation', 'consistency'].includes(options.metric);
    if (!settings.enabled || eventWide) return undefined;

    const publication = await getPinnedPublication(event);
    const variantKey = `${settings.primaryMetric}:${settings.trackedMetrics.join('+')}:${settings.hideFlagged ? 'clean' : 'all'}`;
    const variant = publication?.variants.find((item) => item.key === variantKey);
    if (!variant) return undefined;

    // Without a category the full path picks a default group, so leave that case to it.
    const distance = options.distance || await getRunnerRegisteredDistance(event._id, userId);
    if (!distance) return undefined;
    const groupKey = getEventLeaderboardGroupKey(distance);
    const group = variant.groups.find((item) => item.key === groupKey);
    if (!group) return undefined;

    const LeaderboardStanding = require('../models/LeaderboardStanding');
    const where = { eventId: event._id, generation: publication.generation, variant: variantKey, groupKey };
    const own = await LeaderboardStanding.findOne({ ...where, runnerId: userId, status: 'verified' })
      .sort({ position: 1 }).select('position entry').lean();
    if (!own) return undefined;

    const cutoff = Number(settings.publicRankCutoff || 0);
    const { searchableText, ...standing } = own.entry;
    const isBelowPublicCutoff = cutoff > 0 && standing.rank > cutoff;
    // Verified entries hold the first positions of a group, so positions are a rank range.
    const neighbours = isBelowPublicCutoff ? [] : await LeaderboardStanding.find({
      ...where,
      status: 'verified',
      position: { $gte: own.position - 2, $lte: own.position + 2 },
      ...(cutoff ? { rank: { $lte: cutoff } } : {})
    }).sort({ position: 1 }).select('entry').lean();
    const formattedEvent = formatLeaderboardEvent(event);
    return {
      event: formattedEvent,
      settings,
      stats: { ...group.stats, lastUpdatedAt: group.lastUpdatedAt || null },
      standing,
      pendingProgress: settings.type === 'accumulated_challenge'
        ? await getRunnerPendingAccumulatedStanding(formattedEvent, userId, settings, group.value || group.label)
        : null,
      nearby: getNearbyFrom(neighbours.map(({ entry }) => {
        const { searchableText: hidden, ...row } = entry;
        return row;
      }), userId)
    };
  } catch (error) {
    logger.warn('Published standing could not be read.', { eventSlug, error: error.message });
    return undefined;
  }
}

function buildEventLeaderboardGroups(entries = [], event = {}, options = {}) {
  const buckets = new Map();
  const configuredCategories = getConfiguredCategoryOptions(event);
  const configuredByKey = new Map(configuredCategories.map((category) => [category.key, category]));

  entries.forEach((entry) => {
    const key = getEventLeaderboardGroupKey(entry.category);
    if (!buckets.has(key)) {
      const configuredCategory = configuredByKey.get(key) || {};
      buckets.set(key, {
        key,
        label: configuredCategory.label || resolveEventLeaderboardGroupLabel(key, event, entry.category),
        value: configuredCategory.value || String(entry.category || '').trim(),
        categoryId: configuredCategory.categoryId || '',
        goalLabel: configuredCategory.goalLabel || String(entry.category || '').trim() || 'Event category',
        distanceKm: configuredCategory.distanceKm || null,
        targetSteps: configuredCategory.targetSteps || null,
        entries: []
      });
    }
    buckets.get(key).entries.push({ ...entry, groupKey: key });
  });

  if (options.includeConfiguredDistances) {
    configuredCategories.forEach((category) => {
      if (!buckets.has(category.key)) {
        buckets.set(category.key, createEmptyLeaderboardGroup(category));
      }
    });
  }

  const orderedKeys = orderEventLeaderboardGroupKeys({
    event,
    availableKeys: Array.from(buckets.keys())
  });

  return orderedKeys.map((key) => {
    const bucket = buckets.get(key) || {
      key,
      label: resolveEventLeaderboardGroupLabel(key, event, ''),
      value: key,
      categoryId: '',
      goalLabel: key,
      distanceKm: null,
      targetSteps: null,
      entries: []
    };
    let officialPosition = 0;
    let previousPrimaryTotal = null;
    let competitionRank = 0;
    const rankedEntries = bucket.entries.map((entry) => {
      if (entry.status === 'verified') {
        officialPosition += 1;
        if (options.preserveRanks && Number.isInteger(entry.rank)) return { ...entry };
        if (Number.isFinite(Number(entry.primaryTotal))) {
          const primaryTotal = Number(entry.primaryTotal);
          if (previousPrimaryTotal === null || primaryTotal !== previousPrimaryTotal) {
            competitionRank = officialPosition;
          }
          previousPrimaryTotal = primaryTotal;
        } else {
          competitionRank = officialPosition;
        }
        return { ...entry, rank: competitionRank };
      }
      return { ...entry, rank: null };
    });
    const verifiedCount = rankedEntries.filter((entry) => entry.status === 'verified').length;
    const pendingCount = rankedEntries.filter((entry) => entry.status === 'pending_review').length;

    return {
      key,
      label: bucket.label,
      value: bucket.value || bucket.label,
      categoryId: bucket.categoryId || '',
      goalLabel: bucket.goalLabel || bucket.label,
      distanceKm: Number(bucket.distanceKm || 0) || null,
      targetSteps: Number(bucket.targetSteps || 0) || null,
      entries: rankedEntries,
      stats: {
        totalEntries: rankedEntries.length,
        verifiedEntries: verifiedCount,
        pendingEntries: pendingCount
      }
    };
  });
}

function flattenEventLeaderboardGroups(groups = []) {
  return groups.flatMap((group) => group.entries || []);
}

function buildEventWideLeaderboardGroup(groups = [], primaryMetric = 'distance') {
  const entries = flattenEventLeaderboardGroups(groups).sort((a, b) => {
    if (a.status !== b.status) return a.status === 'verified' ? -1 : 1;
    if (primaryMetric === 'consistency') {
      if (Number(b.activeDays || 0) !== Number(a.activeDays || 0)) return Number(b.activeDays || 0) - Number(a.activeDays || 0);
      if (Number(b.totalSteps || 0) !== Number(a.totalSteps || 0)) return Number(b.totalSteps || 0) - Number(a.totalSteps || 0);
      if (Number(b.totalDistanceKm || 0) !== Number(a.totalDistanceKm || 0)) return Number(b.totalDistanceKm || 0) - Number(a.totalDistanceKm || 0);
      if (Number(b.totalElevationGain || 0) !== Number(a.totalElevationGain || 0)) return Number(b.totalElevationGain || 0) - Number(a.totalElevationGain || 0);
    } else if (Number(b.primaryTotal || 0) !== Number(a.primaryTotal || 0)) {
      return Number(b.primaryTotal || 0) - Number(a.primaryTotal || 0);
    }
    const aTime = new Date(a.updatedAt || a.verifiedAt || a.submittedAt || 0).getTime();
    const bTime = new Date(b.updatedAt || b.verifiedAt || b.submittedAt || 0).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return String(a.registrationId || a.submissionId || '').localeCompare(String(b.registrationId || b.submissionId || ''));
  });
  let verifiedPosition = 0;
  let sharedRank = 0;
  let previousKey = null;
  const rankedEntries = entries.map((entry) => {
    if (entry.status !== 'verified') return { ...entry, rank: null };
    verifiedPosition += 1;
    const key = primaryMetric === 'consistency'
      ? [entry.activeDays, entry.totalSteps, entry.totalDistanceKm, entry.totalElevationGain].map(Number).join('|')
      : String(Number(entry.primaryTotal || 0));
    if (key !== previousKey) sharedRank = verifiedPosition;
    previousKey = key;
    return { ...entry, rank: sharedRank };
  });
  return {
    key: 'all-categories',
    label: 'All categories',
    value: 'All categories',
    categoryId: '',
    goalLabel: 'Event-wide standings',
    distanceKm: null,
    targetSteps: null,
    entries: rankedEntries,
    stats: {
      totalEntries: rankedEntries.length,
      verifiedEntries: rankedEntries.filter((entry) => entry.status === 'verified').length,
      pendingEntries: rankedEntries.filter((entry) => entry.status === 'pending_review').length
    }
  };
}

function filterEventLeaderboardGroups(baseGroups = [], event = {}, options = {}) {
  const filteredEntries = applyEventLeaderboardFilters(flattenEventLeaderboardGroups(baseGroups), {
    ...normalizeEventLeaderboardOptions(options),
    distance: ''
  });
  return buildEventLeaderboardGroups(filteredEntries, event, {
    includeConfiguredDistances: true,
    preserveRanks: true
  });
}

function filterEventWideLeaderboardGroup(group = createEmptyLeaderboardGroup(), options = {}) {
  const entries = applyEventLeaderboardFilters(group.entries || [], {
    ...normalizeEventLeaderboardOptions(options),
    distance: ''
  });
  return {
    ...group,
    entries,
    stats: summarizeLeaderboardEntries(entries)
  };
}

function applyPublicRankCutoff(groups = [], cutoff = 0) {
  const safeCutoff = clampInt(cutoff, 0, 1000, 0);
  if (!safeCutoff) return groups;
  return groups.map((group) => {
    const entries = (group.entries || []).filter((entry) => (
      entry.status !== 'verified'
      || (Number.isInteger(entry.rank) && entry.rank <= safeCutoff)
    ));
    return {
      ...group,
      entries,
      stats: summarizeLeaderboardEntries(entries)
    };
  });
}

function summarizeLeaderboardEntries(entries = []) {
  return {
    totalEntries: entries.length,
    verifiedEntries: entries.filter((entry) => entry.status === 'verified').length,
    pendingEntries: entries.filter((entry) => entry.status === 'pending_review').length
  };
}

function createEmptyLeaderboardGroup(distance = {}) {
  return {
    key: distance.key || 'uncategorized',
    label: distance.label || 'Uncategorized',
    value: distance.value || distance.label || 'Uncategorized',
    categoryId: distance.categoryId || '',
    goalLabel: distance.goalLabel || distance.label || 'Event category',
    distanceKm: Number(distance.distanceKm || 0) || null,
    targetSteps: Number(distance.targetSteps || 0) || null,
    entries: [],
    stats: {
      totalEntries: 0,
      verifiedEntries: 0,
      pendingEntries: 0
    }
  };
}

function getConfiguredCategoryOptions(event = {}) {
  const seen = new Set();
  const categories = [];

  (Array.isArray(event.raceCategories) ? event.raceCategories : []).forEach((category) => {
    const name = String(category?.name || '').trim();
    const distanceLabel = String(category?.distanceLabel || '').trim();
    const selector = distanceLabel || name;
    const key = normalizeDistance(selector);
    if (!key || seen.has(key)) return;
    const distanceKm = Number(category?.distanceKm || 0) > 0 ? Number(category.distanceKm) : null;
    const targetSteps = Number(category?.targetSteps || 0) > 0 ? Number(category.targetSteps) : null;
    const goalParts = [
      distanceKm ? `${formatDistanceWithGrouping(distanceKm)} km` : '',
      targetSteps ? `${targetSteps.toLocaleString('en-US')} steps` : ''
    ].filter(Boolean);
    seen.add(key);
    categories.push({
      key,
      label: name || distanceLabel || selector,
      value: selector,
      categoryId: String(category?.categoryId || '').trim(),
      goalLabel: goalParts.join(' + ') || distanceLabel || name || 'Event category',
      distanceKm,
      targetSteps
    });
  });

  (Array.isArray(event.raceDistances) ? event.raceDistances : []).forEach((item) => {
    const label = String(item || '').trim();
    const key = normalizeDistance(label);
    if (!key || !label || seen.has(key)) return;
    seen.add(key);
    categories.push({
      key,
      label,
      value: label,
      categoryId: '',
      goalLabel: label,
      distanceKm: null,
      targetSteps: null
    });
  });

  return categories;
}

function resolveActiveDistance({ groups = [], requestedDistance = '', runnerDistance = '' }) {
  const requestedKey = normalizeDistance(requestedDistance);
  const runnerKey = normalizeDistance(runnerDistance);
  const availableKeys = new Set(groups.map((group) => group.key));
  const selectedKey = [requestedKey, runnerKey].find((key) => key && availableKeys.has(key))
    || groups.find((group) => group.stats?.totalEntries > 0)?.key
    || groups[0]?.key
    || 'uncategorized';
  const selectedGroup = groups.find((group) => group.key === selectedKey);
  return {
    key: selectedKey,
    label: selectedGroup?.label || (selectedKey === 'uncategorized' ? 'Uncategorized' : selectedKey),
    value: selectedGroup?.value || selectedGroup?.label || selectedKey,
    categoryId: selectedGroup?.categoryId || '',
    goalLabel: selectedGroup?.goalLabel || selectedGroup?.label || selectedKey,
    distanceKm: Number(selectedGroup?.distanceKm || 0) || null,
    targetSteps: Number(selectedGroup?.targetSteps || 0) || null
  };
}

async function getRunnerRegisteredDistance(eventId, userId) {
  const safeUserId = normalizeObjectId(userId);
  if (!safeUserId) return '';
  const registration = await Registration.findOne({
    eventId,
    userId: safeUserId,
    status: { $in: ['confirmed', 'paid'] }
  })
    .select('raceDistance')
    .lean();
  return registration?.raceDistance || '';
}

function getEventLeaderboardGroupKey(category) {
  const normalized = normalizeDistance(category);
  if (normalized) return normalized;
  return 'uncategorized';
}

function resolveEventLeaderboardGroupLabel(key, event = {}, fallbackCategory = '') {
  if (key === 'uncategorized') return 'Uncategorized';
  const matchingConfigured = getConfiguredCategoryOptions(event).find((item) => item.key === key);
  if (matchingConfigured) return matchingConfigured.label;
  const fallback = String(fallbackCategory || '').trim();
  return fallback || key;
}

function resolveEventLeaderboardCategoryLabel(category, event = {}) {
  const rawCategory = String(category || '').trim();
  return resolveEventLeaderboardGroupLabel(getEventLeaderboardGroupKey(rawCategory), event, rawCategory);
}

function orderEventLeaderboardGroupKeys({ event = {}, availableKeys = [] }) {
  const configuredKeys = getConfiguredCategoryOptions(event).map((item) => item.key);

  const order = [];
  configuredKeys.forEach((key) => {
    if (availableKeys.includes(key) && !order.includes(key)) {
      order.push(key);
    }
  });

  availableKeys
    .filter((key) => !order.includes(key) && key !== 'uncategorized')
    .sort((a, b) => a.localeCompare(b))
    .forEach((key) => order.push(key));

  if (availableKeys.includes('uncategorized')) {
    order.push('uncategorized');
  }

  return order;
}

function buildLeaderboardCategoryCards(groups = []) {
  return groups.map((group) => ({
    key: group.key,
    label: group.label,
    value: group.value || group.label,
    categoryId: group.categoryId || '',
    goalLabel: group.goalLabel || group.label,
    distanceKm: Number(group.distanceKm || 0) || null,
    targetSteps: Number(group.targetSteps || 0) || null,
    stats: {
      totalEntries: Number(group.stats?.totalEntries || 0),
      verifiedEntries: Number(group.stats?.verifiedEntries || 0),
      pendingEntries: Number(group.stats?.pendingEntries || 0)
    },
    leaders: rankCategoryProgressEntries(group)
      .slice(0, 3)
      .map(({ entry, rank, score }) => ({
        rank,
        runnerName: entry.runnerName || 'Runner',
        primaryMetricLabel: `${formatDistance(score)}% complete`
      }))
  }));
}

function rankCategoryProgressEntries(group = {}) {
  const targetDistanceKm = Number(group.distanceKm || 0);
  const targetSteps = Number(group.targetSteps || 0);
  const scored = (group.entries || [])
    .filter((entry) => entry.status === 'verified')
    .map((entry) => {
      const percentages = [];
      if (targetDistanceKm > 0) percentages.push((Number(entry.totalDistanceKm || entry.distanceKm || 0) / targetDistanceKm) * 100);
      if (targetSteps > 0) percentages.push((Number(entry.totalSteps || entry.steps || 0) / targetSteps) * 100);
      return {
        entry,
        score: percentages.length ? Math.min(...percentages) : Number(entry.primaryTotal || 0)
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aTime = new Date(a.entry.updatedAt || a.entry.verifiedAt || a.entry.submittedAt || 0).getTime();
      const bTime = new Date(b.entry.updatedAt || b.entry.verifiedAt || b.entry.submittedAt || 0).getTime();
      if (aTime !== bTime) return aTime - bTime;
      return String(a.entry.registrationId || a.entry.submissionId || '').localeCompare(String(b.entry.registrationId || b.entry.submissionId || ''));
    });
  let previousScore = null;
  let sharedRank = 0;
  return scored.map((item, index) => {
    if (previousScore === null || item.score !== previousScore) sharedRank = index + 1;
    previousScore = item.score;
    return { ...item, rank: sharedRank };
  });
}

function buildHighestStepsHighlight(groups = [], settings = {}) {
  const enabled = settings.type === 'accumulated_challenge' && settings.showHighestStepsCard === true;
  if (!enabled) return { enabled: false, leaders: [], totalSteps: 0, resultLabel: '' };
  const entries = flattenEventLeaderboardGroups(groups)
    .filter((entry) => entry.status === 'verified' && entry.suspiciousFlag !== true);
  const totalSteps = entries.reduce((highest, entry) => Math.max(highest, Number(entry.totalSteps || entry.steps || 0)), 0);
  const leaders = totalSteps > 0
    ? entries.filter((entry) => Number(entry.totalSteps || entry.steps || 0) === totalSteps).map((entry) => ({
        runnerName: entry.runnerName || 'Runner',
        categoryLabel: entry.categoryLabel || entry.category || 'Event category',
        totalSteps,
        resultLabel: `${totalSteps.toLocaleString('en-US')} steps`
      }))
    : [];
  return { enabled, leaders, totalSteps, resultLabel: totalSteps > 0 ? `${totalSteps.toLocaleString('en-US')} steps` : '' };
}

function buildHighestElevationHighlight(groups = [], settings = {}) {
  const enabled = settings.type === 'accumulated_challenge' && settings.showHighestElevationCard === true;
  if (!enabled) {
    return { enabled: false, leaders: [], totalElevationGain: 0, elevationLabel: '' };
  }

  const eligibleEntries = flattenEventLeaderboardGroups(groups)
    .filter((entry) => entry.status === 'verified')
    .filter((entry) => entry.suspiciousFlag !== true)
    .filter((entry) => Number.isFinite(Number(entry.elevationGain)) && Number(entry.elevationGain) > 0);
  const totalElevationGain = eligibleEntries.reduce(
    (highest, entry) => Math.max(highest, Number(entry.elevationGain || 0)),
    0
  );
  const leaders = totalElevationGain > 0
    ? eligibleEntries
        .filter((entry) => Number(entry.elevationGain) === totalElevationGain)
        .map((entry) => ({
          runnerName: entry.runnerName || 'Runner',
          categoryLabel: entry.categoryLabel || entry.category || 'Event category',
          elevationGain: totalElevationGain,
          elevationLabel: `${formatDistanceWithGrouping(totalElevationGain)} m gained`,
          latestVerificationLabel: entry.latestVerificationLabel || 'Verified result'
        }))
    : [];

  return {
    enabled: true,
    leaders,
    totalElevationGain,
    elevationLabel: totalElevationGain > 0 ? `${formatDistanceWithGrouping(totalElevationGain)} m gained` : ''
  };
}

function buildMostConsistentHighlight(groups = [], settings = {}) {
  const enabled = settings.type === 'accumulated_challenge' && settings.showMostConsistentCard === true;
  if (!enabled) return { enabled: false, leaders: [], activeDays: 0, resultLabel: '' };
  const entries = flattenEventLeaderboardGroups(groups)
    .filter((entry) => entry.status === 'verified' && entry.suspiciousFlag !== true && Number(entry.activeDays || 0) >= MIN_CONSISTENCY_ACTIVE_DAYS)
    .sort((a, b) => {
      if (Number(b.activeDays || 0) !== Number(a.activeDays || 0)) return Number(b.activeDays || 0) - Number(a.activeDays || 0);
      if (Number(b.totalSteps || 0) !== Number(a.totalSteps || 0)) return Number(b.totalSteps || 0) - Number(a.totalSteps || 0);
      if (Number(b.totalDistanceKm || 0) !== Number(a.totalDistanceKm || 0)) return Number(b.totalDistanceKm || 0) - Number(a.totalDistanceKm || 0);
      return Number(b.totalElevationGain || b.elevationGain || 0) - Number(a.totalElevationGain || a.elevationGain || 0);
    });
  const first = entries[0];
  const tieKey = (entry) => [entry.activeDays, entry.totalSteps, entry.totalDistanceKm, entry.totalElevationGain || entry.elevationGain || 0].map(Number).join('|');
  const leaders = first
    ? entries.filter((entry) => tieKey(entry) === tieKey(first)).map((entry) => ({
        runnerName: entry.runnerName || 'Runner',
        categoryLabel: entry.categoryLabel || entry.category || 'Event category',
        activeDays: Number(entry.activeDays || 0),
        resultLabel: `${Number(entry.activeDays || 0)} active days`
      }))
    : [];
  return {
    enabled,
    leaders,
    activeDays: Number(first?.activeDays || 0),
    resultLabel: first ? `${Number(first.activeDays || 0)} active days` : ''
  };
}

async function getLeaderboardEventBySlug(eventSlug) {
  const slug = String(eventSlug || '').trim();
  if (!slug) return null;
  return Event.findOne({ slug, ...getPublicEventVisibilityQuery(new Date()) })
    .select('title slug status organiserName logoUrl bannerImageUrl eventType eventTypesAllowed eventStartAt eventEndAt virtualWindow virtualCompletionMode challengeMetrics primaryChallengeMetric targetSteps targetDistanceKm leaderboardRecognitionEnabled leaderboardSettings raceDistances raceCategories updatedAt')
    .lean();
}

function resolveEventLeaderboardSettings(event = {}, requestedMetric = '') {
  const existing = event.leaderboardSettings || {};
  const challengeConfig = resolveChallengeConfig(event);
  const type = challengeConfig.accumulated
    ? 'accumulated_challenge'
    : (['race_result', 'accumulated_challenge'].includes(existing.type) ? existing.type : 'race_result');
  const normalizedRequestedMetric = ['distance', 'steps', 'elevation', 'consistency'].includes(String(requestedMetric || '').trim().toLowerCase())
    ? String(requestedMetric).trim().toLowerCase()
    : '';
  // A registration may track more than one metric (e.g. a distance-and-steps
  // "dual challenge" category) — a caller can request which metric to rank
  // by; otherwise fall back to the event's configured primary metric.
  // Ranking-only views are available only when the organizer explicitly enables
  // their recognition card. Elevation may still be displayed as a secondary
  // total without becoming an independent ranking.
  const rankingOnlyMetrics = new Set([
    ...(existing.showHighestElevationCard ? ['elevation'] : []),
    ...(existing.showMostConsistentCard ? ['consistency'] : [])
  ]);
  const primaryMetric = normalizedRequestedMetric && (
    challengeConfig.metrics.includes(normalizedRequestedMetric) ||
    (rankingOnlyMetrics.has(normalizedRequestedMetric) && type === 'accumulated_challenge')
  )
    ? normalizedRequestedMetric
    : challengeConfig.primaryMetric;
  return {
    enabled: typeof existing.enabled === 'boolean' ? existing.enabled : event.leaderboardRecognitionEnabled !== false,
    type,
    primaryMetric,
    trackedMetrics: type === 'accumulated_challenge'
      ? [...new Set([...challengeConfig.metrics, ...rankingOnlyMetrics])]
      : challengeConfig.metrics,
    rankingBasis: type === 'accumulated_challenge'
      ? (primaryMetric === 'steps'
        ? 'highest_verified_steps'
        : primaryMetric === 'elevation'
          ? 'highest_verified_elevation'
          : primaryMetric === 'consistency'
            ? 'most_active_days'
            : 'highest_verified_distance')
      : 'fastest_time',
    visibility: ['public', 'registered_only', 'private_until_published'].includes(existing.visibility) ? existing.visibility : 'public',
    showPending: Boolean(existing.showPending),
    showHighestStepsCard: type === 'accumulated_challenge' && Boolean(existing.showHighestStepsCard),
    showHighestElevationCard: type === 'accumulated_challenge' && Boolean(existing.showHighestElevationCard),
    showMostConsistentCard: type === 'accumulated_challenge' && Boolean(existing.showMostConsistentCard),
    publicRankCutoff: clampInt(existing.publicRankCutoff, 0, 1000, 0),
    hideFlagged: typeof existing.hideFlagged === 'boolean' ? existing.hideFlagged : true,
    nameDisplayMode: ['full_name', 'first_name_last_initial', 'display_name', 'anonymous_runner_id'].includes(existing.nameDisplayMode)
      ? existing.nameDisplayMode
      : 'first_name_last_initial',
    visibleColumns: Array.isArray(existing.visibleColumns) && existing.visibleColumns.length
      ? existing.visibleColumns.filter((item) => ALLOWED_EVENT_LEADERBOARD_COLUMNS.includes(item))
      : DEFAULT_EVENT_LEADERBOARD_COLUMNS.slice()
  };
}

async function getRaceResultEventEntries(event, settings) {
  const rows = await Submission.find({
    eventId: event._id,
    status: 'approved',
    isPersonalRecord: { $ne: true },
    ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
  })
    .sort({ elapsedMs: 1, reviewedAt: 1, submittedAt: 1, createdAt: 1 })
    .populate({ path: 'runnerId', select: 'firstName lastName displayName email userId' })
    .populate({ path: 'registrationId', select: 'confirmationCode raceDistance participationMode participant leaderboardDisplayPreference consentToLeaderboard registeredAt' })
    .select('eventId runnerId registrationId raceDistance participationMode distanceKm elapsedMs status submittedAt reviewedAt updatedAt')
    .lean();

  return rows
    .filter((row) => isRegistrationPublicOnLeaderboard(row.registrationId))
    .map((row, index) => formatRaceEntry(row, event, settings, index + 1));
}

async function getAccumulatedEventEntries(event, settings) {
  const rows = await AccumulatedActivitySubmission.aggregate([
    {
      $match: {
        eventId: event._id,
        status: 'approved',
        ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
      }
    },
    {
      $group: {
        _id: '$registrationId',
        eventId: { $first: '$eventId' },
        runnerId: { $first: '$runnerId' },
        raceDistance: { $first: '$raceDistance' },
        participationMode: { $first: '$participationMode' },
        totalDistanceKm: { $sum: '$distanceKm' },
        totalSteps: { $sum: { $ifNull: ['$steps', 0] } },
        totalElevationGain: { $sum: { $ifNull: ['$elevationGain', 0] } },
        activityCount: { $sum: 1 },
        submittedAt: { $min: '$submittedAt' },
        finalContributingAt: { $max: '$submittedAt' },
        verifiedAt: { $max: '$reviewedAt' },
        updatedAt: { $max: '$updatedAt' }
      }
    }
  ]);
  if (!rows.length) return [];

  const [runners, registrations] = await Promise.all([
    User.find({ _id: { $in: rows.map((item) => item.runnerId).filter(Boolean) } })
      .select('firstName lastName displayName email userId')
      .lean(),
    Registration.find({ _id: { $in: rows.map((item) => item._id).filter(Boolean) } })
      .select('confirmationCode raceDistance participationMode participant pricingSnapshot leaderboardDisplayPreference consentToLeaderboard registeredAt')
      .lean()
  ]);
  const runnerById = new Map(runners.map((item) => [String(item._id), item]));
  const registrationById = new Map(registrations.map((item) => [String(item._id), item]));

  const publicRows = rows.filter((row) => isRegistrationPublicOnLeaderboard(registrationById.get(String(row._id))));
  return rankAccumulatedRows(publicRows, settings.primaryMetric).map(({ row, rank }) => {
    return formatAccumulatedEntry({
      row,
      event,
      settings,
      runner: runnerById.get(String(row.runnerId)),
      registration: registrationById.get(String(row._id)),
      rank
    });
  });
}

const MIN_CONSISTENCY_ACTIVE_DAYS = 15;
const ACTIVE_DAY_MIN_STEPS = 2000;
const ACTIVE_DAY_MIN_DISTANCE_KM = 1;
const ACTIVE_DAY_TIME_ZONE = 'Asia/Manila';

async function getAccumulatedConsistencyEntries(event, settings) {
  const baseMatch = {
    eventId: event._id,
    status: 'approved',
    ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
  };

  // A calendar day counts once per registration when it has at least one
  // approved activity meeting the steps-or-distance threshold — multiple
  // activities on the same day still earn only one active-day credit.
  const activeDayRows = await AccumulatedActivitySubmission.aggregate([
    { $match: baseMatch },
    {
      $addFields: {
        dayKey: { $dateToString: { format: '%Y-%m-%d', date: '$runDate', timezone: ACTIVE_DAY_TIME_ZONE } },
        meetsActiveDayThreshold: {
          $or: [
            { $gte: [{ $ifNull: ['$steps', 0] }, ACTIVE_DAY_MIN_STEPS] },
            { $gte: [{ $ifNull: ['$distanceKm', 0] }, ACTIVE_DAY_MIN_DISTANCE_KM] }
          ]
        }
      }
    },
    { $match: { meetsActiveDayThreshold: true } },
    { $group: { _id: { registrationId: '$registrationId', dayKey: '$dayKey' } } },
    { $group: { _id: '$_id.registrationId', activeDays: { $sum: 1 } } }
  ]);
  const qualifyingRegistrationIds = activeDayRows
    .filter((row) => row.activeDays >= MIN_CONSISTENCY_ACTIVE_DAYS)
    .map((row) => row._id);
  if (!qualifyingRegistrationIds.length) return [];
  const activeDaysByRegistrationId = new Map(
    activeDayRows.map((row) => [String(row._id), row.activeDays])
  );

  const totalsRows = await AccumulatedActivitySubmission.aggregate([
    { $match: { ...baseMatch, registrationId: { $in: qualifyingRegistrationIds } } },
    {
      $group: {
        _id: '$registrationId',
        runnerId: { $first: '$runnerId' },
        raceDistance: { $first: '$raceDistance' },
        participationMode: { $first: '$participationMode' },
        totalDistanceKm: { $sum: { $ifNull: ['$distanceKm', 0] } },
        totalSteps: { $sum: { $ifNull: ['$steps', 0] } },
        totalElevationGain: { $sum: { $ifNull: ['$elevationGain', 0] } },
        activityCount: { $sum: 1 },
        submittedAt: { $min: '$submittedAt' },
        verifiedAt: { $max: '$reviewedAt' },
        updatedAt: { $max: '$updatedAt' }
      }
    }
  ]);
  const rows = totalsRows.map((row) => ({
    ...row,
    activeDays: activeDaysByRegistrationId.get(String(row._id)) || 0
  }));
  if (!rows.length) return [];

  const [runners, registrations] = await Promise.all([
    User.find({ _id: { $in: rows.map((item) => item.runnerId).filter(Boolean) } })
      .select('firstName lastName displayName email userId')
      .lean(),
    Registration.find({ _id: { $in: rows.map((item) => item._id).filter(Boolean) } })
      .select('confirmationCode raceDistance participationMode participant pricingSnapshot leaderboardDisplayPreference consentToLeaderboard registeredAt')
      .lean()
  ]);
  const runnerById = new Map(runners.map((item) => [String(item._id), item]));
  const registrationById = new Map(registrations.map((item) => [String(item._id), item]));
  const totalPossibleDays = getEventActiveDaySpan(event);

  const sortedRows = rows
    .filter((row) => isRegistrationPublicOnLeaderboard(registrationById.get(String(row._id))))
    .sort(compareConsistencyRows);
  let previousKey = null;
  let sharedRank = 0;
  return sortedRows.map((row, index) => {
    const key = [row.activeDays, row.totalSteps, row.totalDistanceKm, row.totalElevationGain].join('|');
    if (key !== previousKey) {
      sharedRank = index + 1;
      previousKey = key;
    }
    return formatConsistencyEntry({
      row,
      event,
      settings,
      runner: runnerById.get(String(row.runnerId)),
      registration: registrationById.get(String(row._id)),
      rank: sharedRank,
      totalPossibleDays
    });
  });
}

function compareConsistencyRows(a, b) {
  if (b.activeDays !== a.activeDays) return b.activeDays - a.activeDays;
  if (b.totalSteps !== a.totalSteps) return b.totalSteps - a.totalSteps;
  if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
  if (b.totalElevationGain !== a.totalElevationGain) return b.totalElevationGain - a.totalElevationGain;
  return String(a._id || '').localeCompare(String(b._id || ''));
}

function getEventActiveDaySpan(event) {
  const start = event.virtualWindow?.startAt || event.eventStartAt;
  const end = event.virtualWindow?.endAt || event.eventEndAt;
  if (!start || !end) return null;
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return null;
  const days = Math.round((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
  return days > 0 ? days : null;
}

function formatConsistencyEntry({ row, event, settings, runner, registration, rank, totalPossibleDays }) {
  const totalDistanceKm = Number(row.totalDistanceKm || 0);
  const totalSteps = Number(row.totalSteps || 0);
  const totalElevationGain = Number(row.totalElevationGain || 0);
  const activeDays = Number(row.activeDays || 0);
  const activeDaysLabel = `${activeDays} active day${activeDays === 1 ? '' : 's'}`;
  const progressBarPercentage = totalPossibleDays
    ? Math.min(100, Math.round((activeDays / totalPossibleDays) * 100))
    : 100;
  const category = registration?.raceDistance || row.raceDistance || '';
  return {
    rank: Number.isInteger(rank) ? rank : null,
    registrationId: String(registration?._id || row._id || ''),
    userId: String(runner?._id || row.runnerId || ''),
    runnerName: formatRunnerName(runner, settings.nameDisplayMode, registration),
    category,
    categoryLabel: resolveEventLeaderboardCategoryLabel(category, event),
    participationMode: registration?.participationMode || row.participationMode || '',
    activeDays,
    activeDaysLabel,
    isPerfectAttendance: Boolean(totalPossibleDays) && activeDays >= totalPossibleDays,
    totalDistanceKm,
    distanceKm: totalDistanceKm,
    distanceLabel: `${formatDistance(totalDistanceKm)} km total`,
    totalSteps,
    steps: totalSteps,
    stepsLabel: `${totalSteps.toLocaleString('en-US')} steps`,
    totalElevationGain,
    elevationGain: totalElevationGain,
    elevationLabel: `${formatDistance(totalElevationGain)} m gained`,
    primaryMetric: 'consistency',
    primaryTotal: activeDays,
    primaryMetricLabel: activeDaysLabel,
    rankingOnly: false,
    completed: true,
    isGoalComplete: true,
    progressLabel: totalPossibleDays ? `${activeDaysLabel} of ${totalPossibleDays}` : activeDaysLabel,
    progressBarPercentage,
    timeMs: 0,
    timeLabel: '',
    paceSecondsPerKm: 0,
    paceLabel: '',
    activityCount: Number(row.activityCount || 0),
    activityCountLabel: `${Number(row.activityCount || 0).toLocaleString('en-US')} ${Number(row.activityCount || 0) === 1 ? 'activity' : 'activities'}`,
    status: mapPublicStatus('approved'),
    statusLabel: getPublicStatusLabel(mapPublicStatus('approved')),
    submittedAt: row.submittedAt || null,
    verifiedAt: row.verifiedAt || null,
    updatedAt: row.updatedAt || row.verifiedAt || row.submittedAt || null,
    latestVerificationLabel: formatDateTimeLabel(row.updatedAt || row.verifiedAt || row.submittedAt || null),
    searchableText: buildSearchableText({ runner, registration, row, event })
  };
}

async function getPendingEventEntries(event, settings) {
  if (settings.type === 'accumulated_challenge') {
    return getPendingAccumulatedEventEntries(event, settings);
  }
  const heldRegistrationIds = await getHeldRegistrationIds(event._id);
  const rows = await Submission.find({
    eventId: event._id,
    status: 'submitted',
    registrationId: { $nin: heldRegistrationIds },
    isPersonalRecord: { $ne: true },
    ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
  })
    .sort({ submittedAt: -1 })
    .populate({ path: 'runnerId', select: 'firstName lastName displayName email userId' })
    .populate({ path: 'registrationId', select: 'confirmationCode raceDistance participationMode participant leaderboardDisplayPreference consentToLeaderboard registeredAt' })
    .select('eventId runnerId registrationId raceDistance participationMode distanceKm elapsedMs status submittedAt updatedAt')
    .lean();
  return rows
    .filter((row) => isRegistrationPublicOnLeaderboard(row.registrationId))
    .map((row) => formatRaceEntry(row, event, settings, null));
}

async function getPendingAccumulatedEventEntries(event, settings) {
  const heldRegistrationIds = await getHeldRegistrationIds(event._id);
  const rows = await AccumulatedActivitySubmission.aggregate([
    {
      $match: {
        eventId: event._id,
        status: 'submitted',
        registrationId: { $nin: heldRegistrationIds },
        ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
      }
    },
    {
      $group: {
        _id: '$registrationId',
        eventId: { $first: '$eventId' },
        runnerId: { $first: '$runnerId' },
        raceDistance: { $first: '$raceDistance' },
        participationMode: { $first: '$participationMode' },
        totalDistanceKm: { $sum: '$distanceKm' },
        totalSteps: { $sum: { $ifNull: ['$steps', 0] } },
        totalElevationGain: { $sum: { $ifNull: ['$elevationGain', 0] } },
        activityCount: { $sum: 1 },
        submittedAt: { $min: '$submittedAt' },
        finalContributingAt: { $max: '$submittedAt' },
        updatedAt: { $max: '$updatedAt' }
      }
    },
    { $sort: { submittedAt: -1 } }
  ]);
  if (!rows.length) return [];
  const [runners, registrations] = await Promise.all([
    User.find({ _id: { $in: rows.map((item) => item.runnerId).filter(Boolean) } }).select('firstName lastName displayName email userId').lean(),
    Registration.find({ _id: { $in: rows.map((item) => item._id).filter(Boolean) } }).select('confirmationCode raceDistance participationMode participant pricingSnapshot leaderboardDisplayPreference consentToLeaderboard registeredAt').lean()
  ]);
  const runnerById = new Map(runners.map((item) => [String(item._id), item]));
  const registrationById = new Map(registrations.map((item) => [String(item._id), item]));
  return rows
    .filter((row) => isRegistrationPublicOnLeaderboard(registrationById.get(String(row._id))))
    .map((row) => formatAccumulatedEntry({
    row,
    event,
    settings,
    runner: runnerById.get(String(row.runnerId)),
    registration: registrationById.get(String(row._id)),
    rank: null,
    status: 'submitted'
  }));
}

async function hydrateAccumulatedLeaderboardRows(rows = []) {
  if (!rows.length) return [];
  const eventIds = rows.map((item) => item.eventId).filter(Boolean);
  const runnerIds = rows.map((item) => item.runnerId).filter(Boolean);
  const registrationIds = rows.map((item) => item._id).filter(Boolean);
  const [events, runners, registrations] = await Promise.all([
    Event.find({ _id: { $in: eventIds }, ...getPublicEventVisibilityQuery(new Date()) })
      .select('title slug status isDeleted virtualCompletionMode challengeMetrics primaryChallengeMetric targetSteps')
      .lean(),
    User.find({ _id: { $in: runnerIds } }).select('firstName lastName displayName email').lean(),
    Registration.find({ _id: { $in: registrationIds } })
      .select('confirmationCode leaderboardDisplayPreference consentToLeaderboard')
      .lean()
  ]);
  const eventById = new Map(events.map((item) => [String(item._id), item]));
  const runnerById = new Map(runners.map((item) => [String(item._id), item]));
  const registrationById = new Map(registrations.map((item) => [String(item._id), item]));

  return rows
    .map((item) => {
      const event = eventById.get(String(item.eventId));
      if (!event) return null;
      const registration = registrationById.get(String(item._id));
      if (!isRegistrationPublicOnLeaderboard(registration)) return null;
      const approvedDistanceKm = Number(item.approvedDistanceKm || 0);
      const approvedSteps = Number(item.approvedSteps || 0);
      const challengeConfig = resolveChallengeConfig(event);
      return {
        rank: 0,
        submissionId: String(item._id),
        runnerName: getRunnerDisplayName(runnerById.get(String(item.runnerId))),
        eventTitle: event.title || 'Event unavailable',
        eventSlug: event.slug || '',
        raceDistance: item.raceDistance || 'N/A',
        participationMode: item.participationMode || 'virtual',
        elapsedMs: 0,
        elapsedLabel: challengeConfig.primaryMetric === 'steps'
          ? `${approvedSteps.toLocaleString('en-US')} steps total`
          : `${formatDistance(approvedDistanceKm)} km total`,
        submittedAt: item.lastApprovedAt || item.firstSubmittedAt || null,
        leaderboardType: 'accumulated',
        approvedDistanceKm,
        approvedSteps,
        primaryMetric: challengeConfig.primaryMetric,
        primaryTotal: challengeConfig.primaryMetric === 'steps' ? approvedSteps : approvedDistanceKm,
        approvedActivityCount: Number(item.approvedActivityCount || 0),
        confirmationCode: registration?.confirmationCode || ''
      };
    })
    .filter(Boolean);
}

function normalizeLeaderboardFilters(rawFilters = {}) {
  const normalized = {
    eventId: normalizeObjectId(rawFilters.eventId || rawFilters.event),
    distance: normalizeDistance(rawFilters.distance),
    mode: normalizeMode(rawFilters.mode || rawFilters.category),
    period: normalizePeriod(rawFilters.period),
    limit: clampInt(rawFilters.limit, 1, 200, 100)
  };
  return normalized;
}

function normalizeLeaderboardDiscoveryFilters(rawFilters = {}) {
  const type = String(rawFilters.type || '').trim().toLowerCase();
  const sort = String(rawFilters.sort || '').trim().toLowerCase();
  return {
    q: String(rawFilters.q || rawFilters.search || '').trim().slice(0, 80),
    type: ['race_result', 'accumulated_challenge'].includes(type) ? type : '',
    distance: normalizeDistance(rawFilters.distance),
    mode: normalizeMode(rawFilters.mode),
    sort: ['recommended', 'recent', 'most-results', 'event-date'].includes(sort) ? sort : 'recommended',
    page: clampInt(rawFilters.page, 1, 10000, 1),
    limit: clampInt(rawFilters.limit, 1, 200, 12)
  };
}

function buildLeaderboardDiscoveryUrl(rawFilters = {}, requestedPage) {
  const filters = normalizeLeaderboardDiscoveryFilters({
    ...rawFilters,
    ...(requestedPage === undefined ? {} : { page: requestedPage })
  });
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.type) params.set('type', filters.type);
  if (filters.distance) params.set('distance', filters.distance);
  if (filters.mode) params.set('mode', filters.mode);
  if (filters.sort !== 'recommended') params.set('sort', filters.sort);
  if (filters.page > 1) params.set('page', String(filters.page));
  if (filters.limit !== 12) params.set('limit', String(filters.limit));
  const query = params.toString();
  return query ? `/leaderboard?${query}` : '/leaderboard';
}

function buildLeaderboardDiscoveryCanonicalUrl(rawFilters = {}, page = 1, baseUrl = '') {
  const path = buildLeaderboardDiscoveryUrl({ ...rawFilters, sort: 'recommended', limit: 12 }, page);
  const safeBase = String(baseUrl || '').replace(/\/$/, '');
  return safeBase ? `${safeBase}${path}` : path;
}

function getClearedLeaderboardDiscoveryFilters(filters = {}) {
  return {
    q: '',
    type: '',
    distance: '',
    mode: '',
    sort: normalizeLeaderboardDiscoveryFilters(filters).sort,
    limit: normalizeLeaderboardDiscoveryFilters(filters).limit,
    page: 1
  };
}

function getLeaderboardDiscoveryActiveFilters(filters = {}) {
  const normalized = normalizeLeaderboardDiscoveryFilters(filters);
  const values = [
    ['q', 'Search', normalized.q],
    ['type', 'Type', normalized.type === 'accumulated_challenge' ? 'Accumulated challenge' : (normalized.type ? 'Race result' : '')],
    ['distance', 'Distance', normalized.distance],
    ['mode', 'Mode', normalized.mode ? formatEventTypeLabel(normalized.mode) : '']
  ];
  return values.filter(([, , value]) => value).map(([key, label, value]) => ({
    key,
    label,
    value,
    removeUrl: buildLeaderboardDiscoveryUrl({ ...normalized, [key]: '', page: 1 })
  }));
}

function buildLeaderboardQuery(filters) {
  const query = { status: 'approved', isPersonalRecord: { $ne: true } };
  if (filters.eventId) {
    query.eventId = new mongoose.Types.ObjectId(filters.eventId);
  }
  if (filters.distance) {
    query.raceDistance = filters.distance;
  }
  if (filters.mode) {
    query.participationMode = filters.mode;
  }
  const periodDays = periodToDays(filters.period);
  if (periodDays > 0) {
    const cutoff = new Date(Date.now() - (periodDays * 24 * 60 * 60 * 1000));
    query.submittedAt = { $gte: cutoff };
  }
  return query;
}

async function getLeaderboardEvents() {
  const grouped = await Submission.aggregate([
    { $match: { status: 'approved', isPersonalRecord: { $ne: true } } },
    { $group: { _id: '$eventId', approvedCount: { $sum: 1 } } },
    { $sort: { approvedCount: -1 } },
    { $limit: 100 }
  ]);

  const ids = grouped
    .map((item) => item._id)
    .filter(Boolean);
  if (!ids.length) return [];

  const events = await Event.find({ _id: { $in: ids }, ...getPublicEventVisibilityQuery(new Date()) }).select('title slug').lean();
  const eventById = new Map(events.map((item) => [String(item._id), item]));

  return grouped
    .map((item) => {
      const event = eventById.get(String(item._id));
      if (!event) return null;
      return {
        id: String(event._id),
        title: event.title || 'Untitled event',
        slug: event.slug || '',
        approvedCount: Number(item.approvedCount || 0)
      };
    })
    .filter(Boolean);
}

async function getSubmissionDiscoveryStats(eventIds = []) {
  if (!eventIds.length) return new Map();
  const heldRegistrationIds = await getHeldRegistrationIds(eventIds);
  const rows = await Submission.aggregate([
    {
      $match: {
        eventId: { $in: eventIds },
        isPersonalRecord: { $ne: true },
        status: { $in: ['approved', 'submitted'] },
        $nor: [{ status: 'submitted', registrationId: { $in: heldRegistrationIds } }],
        suspiciousFlag: { $ne: true }
      }
    },
    {
      $group: {
        _id: '$eventId',
        verifiedCount: {
          $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] }
        },
        pendingCount: {
          $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] }
        },
        lastUpdatedAt: { $max: { $ifNull: ['$reviewedAt', '$submittedAt'] } }
      }
    }
  ]);

  return new Map(rows.map((row) => [String(row._id), {
    verifiedCount: Number(row.verifiedCount || 0),
    pendingCount: Number(row.pendingCount || 0),
    lastUpdatedAt: row.lastUpdatedAt || null
  }]));
}

async function getAccumulatedDiscoveryStats(eventIds = []) {
  if (!eventIds.length) return new Map();
  const heldRegistrationIds = await getHeldRegistrationIds(eventIds);
  const rows = await AccumulatedActivitySubmission.aggregate([
    {
      $match: {
        eventId: { $in: eventIds },
        status: { $in: ['approved', 'submitted'] },
        $nor: [{ status: 'submitted', registrationId: { $in: heldRegistrationIds } }],
        suspiciousFlag: { $ne: true }
      }
    },
    {
      $group: {
        _id: {
          eventId: '$eventId',
          registrationId: '$registrationId',
          status: '$status'
        },
        lastUpdatedAt: { $max: { $ifNull: ['$reviewedAt', '$submittedAt'] } }
      }
    },
    {
      $group: {
        _id: '$_id.eventId',
        verifiedCount: {
          $sum: { $cond: [{ $eq: ['$_id.status', 'approved'] }, 1, 0] }
        },
        pendingCount: {
          $sum: { $cond: [{ $eq: ['$_id.status', 'submitted'] }, 1, 0] }
        },
        lastUpdatedAt: { $max: '$lastUpdatedAt' }
      }
    }
  ]);

  return new Map(rows.map((row) => [String(row._id), {
    verifiedCount: Number(row.verifiedCount || 0),
    pendingCount: Number(row.pendingCount || 0),
    lastUpdatedAt: row.lastUpdatedAt || null
  }]));
}

function formatLeaderboardDiscoveryCard({ event, settings, submissionStats = {}, accumulatedStats = {}, now = new Date() }) {
  const raceDistances = Array.isArray(event.raceDistances)
    ? event.raceDistances.map((item) => String(item || '').trim().toUpperCase()).filter(Boolean)
    : [];
  const eventModes = Array.from(new Set(
    [event.eventType].concat(Array.isArray(event.eventTypesAllowed) ? event.eventTypesAllowed : [])
      .map((item) => String(item || '').trim().toLowerCase())
      .filter((item) => item === 'virtual' || item === 'onsite' || item === 'hybrid')
  ));
  const stats = settings.type === 'accumulated_challenge' ? accumulatedStats : submissionStats;
  const lastUpdatedAt = stats.lastUpdatedAt || event.updatedAt || null;

  return {
    id: String(event._id || ''),
    title: event.title || 'Untitled event',
    slug: event.slug || '',
    href: event.slug ? `/events/${event.slug}/leaderboard` : '',
    eventHref: event.slug ? `/events/${event.slug}` : '',
    imageUrl: event.bannerImageUrl || DEFAULT_EVENT_IMAGE_URL,
    organiserName: event.organiserName || '',
    eventType: event.eventType || '',
    eventTypeLabel: formatEventTypeLabel(event.eventType),
    modes: eventModes,
    modeLabel: eventModes.map(formatEventTypeLabel).join(', ') || 'Mode TBA',
    raceDistances,
    distanceLabel: raceDistances.join(', ') || 'Distances TBA',
    leaderboardType: settings.type,
    leaderboardVisibility: settings.visibility,
    leaderboardTypeLabel: settings.type === 'accumulated_challenge' ? 'Accumulated Challenge' : 'Race Result',
    rankingExplanation: settings.type === 'accumulated_challenge'
      ? 'Ranked by highest verified accumulated distance.'
      : 'Ranked by fastest verified time.',
    verifiedCount: Number(stats.verifiedCount || 0),
    pendingCount: Number(stats.pendingCount || 0),
    lastUpdatedAt,
    lastUpdatedLabel: formatDateTimeLabel(lastUpdatedAt),
    eventStartAt: event.eventStartAt || null,
    eventEndAt: event.eventEndAt || null,
    registrationOpenAt: event.registrationOpenAt || null,
    registrationCloseAt: event.registrationCloseAt || null,
    dateLabel: formatDateRangeLabel(event.eventStartAt, event.eventEndAt),
    isActiveOrUpcoming: isEventActiveOrUpcoming(event, now)
  };
}

function compareLeaderboardDiscoveryCards(a, b, filters = {}) {
  const sort = normalizeLeaderboardDiscoveryFilters(filters).sort;
  if (sort === 'recent') {
    return compareNumbers(getTimeValue(b.lastUpdatedAt), getTimeValue(a.lastUpdatedAt))
      || compareStrings(a.id, b.id);
  }
  if (sort === 'most-results') {
    return compareNumbers(Number(b.verifiedCount || 0), Number(a.verifiedCount || 0))
      || compareNumbers(getTimeValue(b.lastUpdatedAt), getTimeValue(a.lastUpdatedAt))
      || compareStrings(a.id, b.id);
  }
  if (sort === 'event-date') {
    const aTime = getTimeValue(a.eventStartAt) || Number.MAX_SAFE_INTEGER;
    const bTime = getTimeValue(b.eventStartAt) || Number.MAX_SAFE_INTEGER;
    return compareNumbers(aTime, bTime) || compareStrings(a.id, b.id);
  }

  const query = String(filters.q || '').trim().toLowerCase();
  return compareNumbers(getLeaderboardSearchScore(b, query), getLeaderboardSearchScore(a, query))
    || compareNumbers(Number(Boolean(b.isActiveOrUpcoming)), Number(Boolean(a.isActiveOrUpcoming)))
    || compareNumbers(Number(b.verifiedCount > 0), Number(a.verifiedCount > 0))
    || compareNumbers(getTimeValue(b.lastUpdatedAt), getTimeValue(a.lastUpdatedAt))
    || compareNumbers(Number(b.verifiedCount || 0), Number(a.verifiedCount || 0))
    || compareNumbers(getTimeValue(a.eventStartAt), getTimeValue(b.eventStartAt))
    || compareStrings(a.id, b.id);
}

function getLeaderboardSearchScore(card, query) {
  if (!query) return 0;
  const title = String(card.title || '').toLowerCase();
  const organiser = String(card.organiserName || '').toLowerCase();
  if (title === query) return 4;
  if (title.startsWith(query)) return 3;
  if (title.includes(query)) return 2;
  return organiser.includes(query) ? 1 : 0;
}

function compareNumbers(a, b) {
  return a === b ? 0 : (a < b ? -1 : 1);
}

function compareStrings(a, b) {
  return String(a || '').localeCompare(String(b || ''));
}

function getUniqueEventDistances(events = []) {
  return Array.from(new Set(
    events.flatMap((event) => Array.isArray(event.raceDistances) ? event.raceDistances : [])
      .map((item) => String(item || '').trim().toUpperCase())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

function formatEventTypeLabel(value) {
  const safe = String(value || '').trim().toLowerCase();
  if (safe === 'virtual') return 'Virtual';
  if (safe === 'onsite') return 'Onsite';
  if (safe === 'hybrid') return 'Hybrid';
  return safe ? safe.charAt(0).toUpperCase() + safe.slice(1) : 'Event';
}

function formatDateTimeLabel(value) {
  if (!value) return 'No verified results yet';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'No verified results yet';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function formatDateRangeLabel(startValue, endValue) {
  const start = startValue ? new Date(startValue) : null;
  const end = endValue ? new Date(endValue) : null;
  const validStart = start && !Number.isNaN(start.getTime());
  const validEnd = end && !Number.isNaN(end.getTime());
  if (validStart && validEnd) {
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }
  if (validStart) {
    return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  return 'Dates TBA';
}

function formatRecognitionStartLabel(value) {
  if (!value) return 'the event start';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'the event start';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Manila'
  });
}

function isEventActiveOrUpcoming(event, now = new Date()) {
  const end = event?.eventEndAt ? new Date(event.eventEndAt) : null;
  if (!end || Number.isNaN(end.getTime())) return true;
  return end >= now;
}

function getTimeValue(value) {
  if (!value) return 0;
  const date = new Date(value);
  const time = date.getTime();
  return Number.isFinite(time) ? time : 0;
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeObjectId(value) {
  const safe = String(value || '').trim();
  return mongoose.Types.ObjectId.isValid(safe) ? safe : '';
}

function normalizeDistance(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .slice(0, 30);
}

function normalizeMode(value) {
  const safe = String(value || '').trim().toLowerCase();
  if (safe === 'virtual' || safe === 'onsite') return safe;
  return '';
}

function normalizePeriod(value) {
  const safe = String(value || '').trim().toLowerCase();
  if (safe === '7d' || safe === '30d' || safe === '90d') return safe;
  return 'all';
}

function periodToDays(value) {
  if (value === '7d') return 7;
  if (value === '30d') return 30;
  if (value === '90d') return 90;
  return 0;
}

function getRunnerDisplayName(runner) {
  const displayName = String(runner?.displayName || '').trim();
  if (displayName) return displayName;
  const first = String(runner?.firstName || '').trim();
  const last = String(runner?.lastName || '').trim();
  if (first && last) return `${first} ${last.charAt(0)}.`;
  if (first) return first;
  return 'Runner';
}

function formatElapsedMs(value) {
  const totalMs = Number(value || 0);
  if (!Number.isFinite(totalMs) || totalMs <= 0) return '00:00:00';
  const totalSeconds = Math.floor(totalMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function formatDistance(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return '0';
  return Number(numeric.toFixed(2)).toString();
}

function formatDistanceWithGrouping(value) {
  const numeric = Number(value || 0);
  if (!Number.isFinite(numeric)) return '0';
  return Number(numeric.toFixed(2)).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function formatLeaderboardEvent(event = {}) {
  const challengeConfig = resolveChallengeConfig(event);
  const modes = Array.from(new Set(
    [event.eventType].concat(Array.isArray(event.eventTypesAllowed) ? event.eventTypesAllowed : [])
      .map((item) => String(item || '').trim().toLowerCase())
      .filter((item) => item === 'virtual' || item === 'onsite')
  ));
  return {
    id: String(event._id || ''),
    title: event.title || 'Event unavailable',
    slug: event.slug || '',
    organiserName: event.organiserName || '',
    logoUrl: event.logoUrl || '',
    bannerImageUrl: event.bannerImageUrl || '',
    modes,
    modeLabel: modes.map(formatEventTypeLabel).join(', ') || 'Mode TBA',
    eventStartAt: event.eventStartAt || null,
    eventEndAt: event.eventEndAt || null,
    dateLabel: formatDateRangeLabel(event.eventStartAt, event.eventEndAt),
    virtualWindow: event.virtualWindow || null,
    targetDistanceKm: Number(event.targetDistanceKm || 0) || null,
    targetDistanceLabel: Number(event.targetDistanceKm || 0) > 0 ? `${formatDistanceWithGrouping(event.targetDistanceKm)} km` : 'Goal varies by category',
    raceCategories: Array.isArray(event.raceCategories) ? event.raceCategories.map((category) => ({
      categoryId: category.categoryId || '',
      name: category.name || '',
      distanceLabel: category.distanceLabel || '',
      distanceKm: Number(category.distanceKm || 0) || null
    })) : [],
    challengeMetrics: challengeConfig.metrics,
    primaryChallengeMetric: challengeConfig.primaryMetric,
    targetSteps: challengeConfig.targetSteps,
    targetStepsLabel: challengeConfig.targetSteps ? `${challengeConfig.targetSteps.toLocaleString('en-US')} steps` : 'Ranking only',
    leaderboardType: challengeConfig.accumulated ? 'accumulated_challenge' : 'race_result'
  };
}

function normalizeEventLeaderboardOptions(rawOptions = {}) {
  return {
    view: String(rawOptions.view || 'overall').trim().toLowerCase(),
    distance: normalizeDistance(rawOptions.distance || rawOptions.category || rawOptions.categoryId),
    category: normalizeDistance(rawOptions.distance || rawOptions.category || rawOptions.categoryId),
    mode: normalizeMode(rawOptions.mode || rawOptions.participationMode),
    status: normalizePublicStatus(rawOptions.status),
    metric: ['distance', 'steps', 'elevation', 'consistency'].includes(String(rawOptions.metric || '').trim().toLowerCase())
      ? String(rawOptions.metric).trim().toLowerCase()
      : '',
    search: String(rawOptions.search || '').trim().toLowerCase().slice(0, 80),
    page: clampInt(rawOptions.page, 1, 10000, 1),
    limit: clampInt(rawOptions.limit, 1, 500, 25)
  };
}

function buildEventLeaderboardUrl(eventSlug, rawFilters = {}, requestedPage) {
  const filters = normalizeEventLeaderboardOptions({
    ...rawFilters,
    ...(requestedPage === undefined ? {} : { page: requestedPage })
  });
  const params = new URLSearchParams();
  if (filters.distance) params.set('distance', filters.distance);
  if (filters.search) params.set('search', filters.search);
  if (filters.mode) params.set('mode', filters.mode);
  if (filters.status) params.set('status', filters.status);
  if (filters.metric) params.set('metric', filters.metric);
  if (filters.page > 1) params.set('page', String(filters.page));
  if (filters.limit !== 25) params.set('limit', String(filters.limit));
  const path = `/events/${encodeURIComponent(String(eventSlug || '').trim())}/leaderboard`;
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

function buildEventLeaderboardCanonicalUrl(eventSlug, rawFilters = {}, page = 1, baseUrl = '') {
  const normalized = normalizeEventLeaderboardOptions(rawFilters);
  const path = buildEventLeaderboardUrl(eventSlug, {
    distance: normalized.distance,
    page,
    limit: 25
  });
  const safeBase = String(baseUrl || '').replace(/\/$/, '');
  return safeBase ? `${safeBase}${path}` : path;
}

function buildEventLeaderboardPresentation(leaderboard = {}, options = {}) {
  const event = leaderboard.event || {};
  const settings = leaderboard.settings || {};
  const filters = normalizeEventLeaderboardOptions(leaderboard.filters || {});
  if (leaderboard.isEventWideMetricView) {
    filters.distance = '';
    filters.category = '';
  }
  const activeFilters = [
    ['search', 'Runner or bib', filters.search],
    ['mode', 'Mode', filters.mode ? formatEventTypeLabel(filters.mode) : ''],
    ['status', 'Status', filters.status === 'pending_review' ? 'Pending review' : (filters.status === 'verified' ? 'Verified' : (filters.status === 'rejected' ? 'Rejected' : ''))]
  ].filter(([, , value]) => value).map(([key, label, value]) => ({
    key,
    label,
    value,
    removeUrl: buildEventLeaderboardUrl(event.slug, { ...filters, [key]: '', page: 1 })
  }));
  const page = leaderboard.pagination?.page || 1;
  const totalPages = leaderboard.pagination?.totalPages || 1;
  const currentUrl = buildEventLeaderboardUrl(event.slug, filters, page);
  const standing = options.myStanding?.standing || null;
  let standingState = 'none';
  if (!options.isAuthenticated) standingState = 'guest';
  else if (standing?.status === 'verified' && Number.isInteger(standing.rank)) standingState = 'verified';
  else if (standing?.status === 'pending_review') standingState = 'pending';
  else if (standing?.status === 'rejected') standingState = 'rejected';
  const isAccumulated = settings.type === 'accumulated_challenge';
  const showModeFilter = Array.isArray(event.modes) && event.modes.length > 1;
  const showStatusFilter = Boolean(settings.showPending);
  const pendingProgress = options.myStanding?.pendingProgress || null;

  const trackedMetrics = Array.isArray(settings.trackedMetrics) ? settings.trackedMetrics : [];
  const activeMetric = filters.metric || settings.primaryMetric;
  const categoryCards = (leaderboard.categoryCards || []).map((card) => ({
    ...card,
    active: !leaderboard.isEventWideMetricView && card.key === leaderboard.activeDistance?.key,
    href: `${buildEventLeaderboardUrl(event.slug, {
      distance: card.key,
      metric: '',
      limit: filters.limit
    })}#official-standings`
  }));
  const overviewStats = {
    categoryCount: Number(leaderboard.overviewStats?.categoryCount ?? categoryCards.length),
    totalEntries: Number(leaderboard.overviewStats?.totalEntries ?? categoryCards.reduce((total, card) => total + Number(card.stats?.totalEntries || 0), 0)),
    verifiedEntries: Number(leaderboard.overviewStats?.verifiedEntries ?? categoryCards.reduce((total, card) => total + Number(card.stats?.verifiedEntries || 0), 0)),
    pendingEntries: Number(leaderboard.overviewStats?.pendingEntries ?? categoryCards.reduce((total, card) => total + Number(card.stats?.pendingEntries || 0), 0)),
    lastUpdatedAt: leaderboard.overviewStats?.lastUpdatedAt || null
  };
  const eventStartAt = event.eventStartAt ? new Date(event.eventStartAt) : null;
  const presentationNow = options.now ? new Date(options.now) : new Date();
  const isBeforeEvent = eventStartAt
    && !Number.isNaN(eventStartAt.getTime())
    && !Number.isNaN(presentationNow.getTime())
    && presentationNow < eventStartAt;
  const recognitionDefinitions = [
    { key: 'highestSteps', metric: 'steps', title: 'Highest Steps', icon: 'footprints', emptyLabel: 'No approved steps have been recorded yet.' },
    { key: 'highestElevation', metric: 'elevation', title: 'Highest Elevation', icon: 'mountain-snow', emptyLabel: 'No approved elevation has been recorded yet.' },
    { key: 'mostConsistent', metric: 'consistency', title: 'Most Consistent', icon: 'calendar-check', emptyLabel: `No participant has reached ${MIN_CONSISTENCY_ACTIVE_DAYS} approved active days yet.` }
  ];
  const recognitions = recognitionDefinitions.map((definition) => {
    const highlight = leaderboard.highlights?.[definition.key] || {};
    const leaders = Array.isArray(highlight.leaders) ? highlight.leaders : [];
    const enabled = highlight.enabled === true;
    return {
      ...definition,
      ...highlight,
      enabled,
      leaders,
      resultLabel: highlight.resultLabel || highlight.elevationLabel || '',
      state: !enabled ? 'disabled' : isBeforeEvent ? 'pre_event' : leaders.length ? 'populated' : 'awaiting_results',
      startLabel: formatRecognitionStartLabel(event.eventStartAt),
      href: `${buildEventLeaderboardUrl(event.slug, { metric: definition.metric })}#official-standings`
    };
  });
  const highestElevation = recognitions.find((item) => item.key === 'highestElevation') || { enabled: false, state: 'disabled', leaders: [] };

  return {
    isAccumulated,
    showDistanceNavigation: (leaderboard.distanceOptions || []).length > 1,
    showCategoryCards: categoryCards.length > 1,
    categoryCards,
    overviewStats,
    recognitions,
    highestElevation,
    showModeFilter,
    showStatusFilter,
    showAdvancedFilters: showModeFilter || showStatusFilter,
    hasActiveAdvancedFilters: Boolean(filters.mode || filters.status),
    showCategoryColumn: Boolean(leaderboard.isEventWideMetricView) || (categoryCards.length <= 1 && (leaderboard.distanceOptions || []).length > 1),
    showDepartmentColumn: Array.isArray(settings.visibleColumns) && settings.visibleColumns.includes('department'),
    showElevationColumn: isAccumulated && Array.isArray(settings.visibleColumns) && settings.visibleColumns.includes('elevation') && activeMetric !== 'elevation',
    showMetricNavigation: isAccumulated && trackedMetrics.length > 1,
    metricOptions: trackedMetrics.map((metric) => ({
      key: metric,
      label: metric === 'steps'
        ? 'Highest Steps'
        : metric === 'elevation'
          ? 'Highest Elevation'
          : metric === 'consistency'
            ? 'Most Consistent'
            : 'Distance',
      active: activeMetric === metric
    })),
    getMetricUrl: (metric) => buildEventLeaderboardUrl(event.slug, {
      ...filters,
      distance: ['steps', 'elevation', 'consistency'].includes(metric) ? '' : filters.distance,
      category: ['steps', 'elevation', 'consistency'].includes(metric) ? '' : filters.category,
      metric,
      page: 1
    }),
    activeFilters,
    hasActiveFilters: activeFilters.length > 0,
    clearFiltersUrl: buildEventLeaderboardUrl(event.slug, { distance: filters.distance, limit: filters.limit }),
    getDistanceUrl: (distance) => buildEventLeaderboardUrl(event.slug, { ...filters, distance, page: 1 }),
    pagination: {
      page,
      totalPages,
      getPageUrl: (requestedPage) => `${buildEventLeaderboardUrl(event.slug, filters, requestedPage)}#official-standings`
    },
    seo: {
      canonicalUrl: buildEventLeaderboardCanonicalUrl(event.slug, filters, page, options.baseUrl)
    },
    standing: {
      state: standingState,
      entry: standing,
      nearby: options.myStanding?.nearby || [],
      pendingProgress,
      verifiedEntries: Number(options.myStanding?.stats?.verifiedEntries || 0),
      loginUrl: `/login?returnTo=${encodeURIComponent(currentUrl)}`
    }
  };
}

function normalizePublicStatus(value) {
  const safe = String(value || '').trim().toLowerCase();
  if (['verified', 'pending_review', 'rejected'].includes(safe)) return safe;
  if (safe === 'approved') return 'verified';
  if (safe === 'submitted' || safe === 'pending') return 'pending_review';
  return '';
}

function formatRaceEntry(row, event, settings, rank) {
  const registration = row.registrationId || {};
  const distanceKm = Number(row.distanceKm || 0);
  const elapsedMs = Number(row.elapsedMs || 0);
  const paceSecondsPerKm = distanceKm > 0 && elapsedMs > 0 ? Math.round((elapsedMs / 1000) / distanceKm) : 0;
  const category = registration.raceDistance || row.raceDistance || '';
  return {
    rank: Number.isInteger(rank) ? rank : null,
    registrationId: String(registration._id || row.registrationId || ''),
    submissionId: String(row._id || ''),
    userId: String(row.runnerId?._id || row.runnerId || ''),
    runnerName: formatRunnerName(row.runnerId, settings.nameDisplayMode, registration),
    category,
    categoryLabel: resolveEventLeaderboardCategoryLabel(category, event),
    department: String(registration?.participant?.department || ''),
    participationMode: registration.participationMode || row.participationMode || '',
    distanceKm,
    distanceLabel: distanceKm > 0 ? `${formatDistance(distanceKm)} km` : '',
    timeMs: elapsedMs,
    timeLabel: formatElapsedMs(elapsedMs),
    paceSecondsPerKm,
    paceLabel: formatPace(paceSecondsPerKm),
    activityCount: 1,
    status: mapPublicStatus(row.status),
    statusLabel: getPublicStatusLabel(mapPublicStatus(row.status)),
    submittedAt: row.submittedAt || null,
    verifiedAt: row.reviewedAt || null,
    updatedAt: row.updatedAt || row.reviewedAt || row.submittedAt || null,
    searchableText: buildSearchableText({ runner: row.runnerId, registration, row, event })
  };
}

function formatAccumulatedEntry({ row, event, settings, runner, registration, rank, status = 'approved' }) {
  const totalDistanceKm = Number(row.totalDistanceKm || 0);
  const totalSteps = Number(row.totalSteps || 0);
  const totalElevationGain = Number(row.totalElevationGain || 0);
  const targetRegistration = registration || { raceDistance: row.raceDistance };
  const targetDistanceKm = resolveAccumulatedTargetDistanceKm(targetRegistration, event);
  const rankedMetric = settings.primaryMetric === 'elevation' ? 'elevation' : settings.primaryMetric;
  const progress = buildAccumulatedProgressMetrics({
    totalDistanceKm,
    totalSteps,
    targetDistanceKm,
    targetSteps: resolveAccumulatedTargetSteps(targetRegistration, event),
    // Elevation has no completion goal — rank by it, but compute progress
    // against the event's real goal metric so progress bars stay meaningful.
    primaryMetric: rankedMetric === 'elevation' ? resolveChallengeConfig(event).primaryMetric : rankedMetric
  });
  const primaryMetricLabel = rankedMetric === 'steps'
    ? `${totalSteps.toLocaleString('en-US')} steps`
    : rankedMetric === 'elevation'
      ? `${formatDistance(totalElevationGain)} m gained`
      : `${formatDistance(totalDistanceKm)} km`;
  const category = registration?.raceDistance || row.raceDistance || '';
  return {
    rank: Number.isInteger(rank) ? rank : null,
    registrationId: String(registration?._id || row._id || ''),
    submissionId: String(row._id || ''),
    userId: String(runner?._id || row.runnerId || ''),
    runnerName: formatRunnerName(runner, settings.nameDisplayMode, registration),
    category,
    categoryLabel: resolveEventLeaderboardCategoryLabel(category, event),
    participationMode: registration?.participationMode || row.participationMode || '',
    distanceKm: totalDistanceKm,
    totalDistanceKm,
    distanceLabel: `${formatDistance(totalDistanceKm)} km total`,
    steps: totalSteps,
    totalSteps,
    stepsLabel: `${totalSteps.toLocaleString('en-US')} steps`,
    elevationGain: totalElevationGain,
    totalElevationGain,
    elevationLabel: `${formatDistance(totalElevationGain)} m gained`,
    timeMs: 0,
    timeLabel: '',
    paceSecondsPerKm: 0,
    paceLabel: '',
    activityCount: Number(row.activityCount || 0),
    activityCountLabel: `${Number(row.activityCount || 0).toLocaleString('en-US')} ${Number(row.activityCount || 0) === 1 ? 'activity' : 'activities'}`,
    ...progress,
    // These win over `progress`'s own primaryMetric/primaryTotal/label:
    // progress always reflects the real completion goal, but the leaderboard
    // may be ranked by a different metric (e.g. elevation has no goal).
    primaryMetric: rankedMetric,
    primaryTotal: rankedMetric === 'steps' ? totalSteps : (rankedMetric === 'elevation' ? totalElevationGain : totalDistanceKm),
    primaryMetricLabel,
    status: mapPublicStatus(status),
    statusLabel: getPublicStatusLabel(mapPublicStatus(status)),
    submittedAt: row.submittedAt || null,
    verifiedAt: row.verifiedAt || null,
    updatedAt: row.updatedAt || row.verifiedAt || row.submittedAt || null,
    latestVerificationLabel: formatDateTimeLabel(row.updatedAt || row.verifiedAt || row.submittedAt || null),
    searchableText: buildSearchableText({ runner, registration, row, event })
  };
}

function buildAccumulatedProgressMetrics(input = {}, legacyTargetDistanceKm) {
  const values = input && typeof input === 'object'
    ? input
    : { totalDistanceKm: input, targetDistanceKm: legacyTargetDistanceKm };
  const {
    totalDistanceKm: totalDistanceValue,
    totalSteps: totalStepsValue,
    targetDistanceKm: targetDistanceValue,
    targetSteps: targetStepsValue,
    primaryMetric = 'distance'
  } = values;
  const totalDistanceKm = Math.max(0, roundKm(totalDistanceValue));
  const totalSteps = Math.max(0, Number(totalStepsValue || 0));
  const targetDistanceKm = Math.max(0, Number(targetDistanceValue || 0));
  const targetSteps = Math.max(0, Number(targetStepsValue || 0));
  const isSteps = primaryMetric === 'steps';
  const primaryTotal = isSteps ? totalSteps : totalDistanceKm;
  const primaryTarget = isSteps ? targetSteps : targetDistanceKm;
  const rawPercentage = primaryTarget > 0 ? (primaryTotal / primaryTarget) * 100 : null;
  const progressPercentage = rawPercentage === null ? null : Number(rawPercentage.toFixed(1));
  const progressBarPercentage = progressPercentage === null ? 0 : Math.min(100, Math.max(0, progressPercentage));
  const remainingDistanceKm = targetDistanceKm > 0 ? Math.max(0, targetDistanceKm - totalDistanceKm) : null;
  const remainingSteps = targetSteps > 0 ? Math.max(0, targetSteps - totalSteps) : null;
  // A registration may carry both a distance goal and a steps goal at once
  // (a "dual challenge" category) — completion requires every goal that is
  // actually set to be met, not just the primary/ranking metric.
  const isGoalComplete = (targetDistanceKm > 0 || targetSteps > 0) &&
    (targetDistanceKm <= 0 || totalDistanceKm >= targetDistanceKm) &&
    (targetSteps <= 0 || totalSteps >= targetSteps);
  return {
    primaryMetric: isSteps ? 'steps' : 'distance',
    primaryTotal,
    primaryTarget: primaryTarget > 0 ? primaryTarget : null,
    rankingOnly: !(primaryTarget > 0),
    targetDistanceKm,
    targetDistanceLabel: targetDistanceKm > 0 ? `${formatDistanceWithGrouping(targetDistanceKm)} km` : 'Goal not set',
    progressPercentage,
    progressBarPercentage,
    targetSteps: targetSteps > 0 ? targetSteps : null,
    targetStepsLabel: targetSteps > 0 ? `${targetSteps.toLocaleString('en-US')} steps` : 'Goal not set',
    progressLabel: progressPercentage === null
      ? 'Ranking only — no completion goal'
      : `${formatDistance(progressPercentage)}% of ${isSteps ? `${targetSteps.toLocaleString('en-US')} steps` : `${formatDistanceWithGrouping(targetDistanceKm)} km`}`,
    remainingDistanceKm,
    remainingDistanceLabel: remainingDistanceKm === null ? 'Goal not set' : `${formatDistanceWithGrouping(remainingDistanceKm)} km`,
    remainingSteps,
    remainingStepsLabel: remainingSteps === null ? 'Goal not set' : `${remainingSteps.toLocaleString('en-US')} steps`,
    isGoalComplete
  };
}

function getAccumulatedPrimaryTotal(row, primaryMetric) {
  if (primaryMetric === 'steps') return Number(row.totalSteps || 0);
  if (primaryMetric === 'elevation') return Number(row.totalElevationGain || 0);
  return Number(row.totalDistanceKm || 0);
}

function compareAccumulatedRows(a, b, primaryMetric) {
  const primaryDifference = getAccumulatedPrimaryTotal(b, primaryMetric) - getAccumulatedPrimaryTotal(a, primaryMetric);
  if (primaryDifference) return primaryDifference;
  const aTime = new Date(a.finalContributingAt || a.submittedAt || 0).getTime();
  const bTime = new Date(b.finalContributingAt || b.submittedAt || 0).getTime();
  if (aTime !== bTime) return aTime - bTime;
  return String(a._id || '').localeCompare(String(b._id || ''));
}

function rankAccumulatedRows(rows = [], primaryMetric = 'distance') {
  const sortedRows = rows.slice().sort((a, b) => compareAccumulatedRows(a, b, primaryMetric));
  let previousTotal = null;
  let sharedRank = 0;
  return sortedRows.map((row, index) => {
    const total = getAccumulatedPrimaryTotal(row, primaryMetric);
    if (previousTotal === null || total !== previousTotal) sharedRank = index + 1;
    previousTotal = total;
    return { row, rank: sharedRank };
  });
}

function applyEventLeaderboardFilters(entries, options) {
  return entries
    .filter((entry) => !options.distance || normalizeDistance(entry.category) === options.distance)
    .filter((entry) => !options.mode || entry.participationMode === options.mode)
    .filter((entry) => !options.status || entry.status === options.status)
    .filter((entry) => !options.search || entry.searchableText.includes(options.search))
    .map(stripInternalLeaderboardFields);
}

function stripInternalLeaderboardFields(entry) {
  const { searchableText, ...publicEntry } = entry;
  return publicEntry;
}

function formatRunnerName(runner, mode, registration = {}) {
  const participant = registration?.participant || {};
  const first = String(runner?.firstName || participant.firstName || '').trim();
  const last = String(runner?.lastName || participant.lastName || '').trim();
  const displayName = String(runner?.displayName || '').trim();
  const confirmationCode = String(registration?.confirmationCode || '').replace(/^HR-/, '');
  const effectiveMode = registration?.leaderboardDisplayPreference === 'abbreviated' && mode !== 'anonymous_runner_id'
    ? 'first_name_last_initial'
    : mode;
  if (effectiveMode === 'full_name') return `${first} ${last}`.trim() || displayName || 'Runner';
  if (effectiveMode === 'display_name') return displayName || `${first} ${last.charAt(0)}.`.trim() || 'Runner';
  if (effectiveMode === 'anonymous_runner_id') return `Runner #${confirmationCode || String(registration?._id || '').slice(-6) || '----'}`;
  return `${first || 'Runner'}${last ? ` ${last.charAt(0)}.` : ''}`;
}

function isRegistrationPublicOnLeaderboard(registration = {}) {
  return registration?.consentToLeaderboard !== false
    && registration?.leaderboardDisplayPreference !== 'hidden';
}

function buildSearchableText({ runner, registration, row, event }) {
  return [
    runner?.firstName,
    runner?.lastName,
    runner?.displayName,
    registration?.participant?.firstName,
    registration?.participant?.lastName,
    registration?.confirmationCode,
    row?.raceDistance,
    row?.participationMode,
    event?.title
  ].map((item) => String(item || '').trim().toLowerCase()).filter(Boolean).join(' ');
}

function mapPublicStatus(status) {
  const safe = String(status || '').trim().toLowerCase();
  if (safe === 'approved' || safe === 'verified') return 'verified';
  if (safe === 'submitted' || safe === 'pending_review') return 'pending_review';
  if (safe === 'rejected') return 'rejected';
  return 'incomplete';
}

function getPublicStatusLabel(status) {
  if (status === 'verified') return 'Verified';
  if (status === 'pending_review') return 'Pending Review';
  if (status === 'rejected') return 'Rejected';
  return 'Incomplete';
}

function formatPace(secondsPerKm) {
  const totalSeconds = Number(secondsPerKm || 0);
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) return '';
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}/km`;
}

function getLastUpdatedAt(entries = []) {
  const timestamps = entries
    .map((item) => new Date(item.updatedAt || item.verifiedAt || item.submittedAt || 0).getTime())
    .filter((item) => Number.isFinite(item) && item > 0);
  if (!timestamps.length) return null;
  return new Date(Math.max(...timestamps));
}

async function getRunnerPendingAccumulatedStanding(event = {}, userId, settings = {}, distance = '') {
  const eventId = normalizeObjectId(event.id || event._id);
  const safeUserId = normalizeObjectId(userId);
  if (!eventId || !safeUserId) return null;
  const match = {
    eventId: new mongoose.Types.ObjectId(eventId),
    runnerId: new mongoose.Types.ObjectId(safeUserId),
    status: 'submitted',
    ...(distance ? { raceDistance: new RegExp(`^${escapeRegex(distance)}$`, 'i') } : {}),
    ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
  };
  const rows = await AccumulatedActivitySubmission.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$registrationId',
        runnerId: { $first: '$runnerId' },
        raceDistance: { $first: '$raceDistance' },
        participationMode: { $first: '$participationMode' },
        totalDistanceKm: { $sum: { $ifNull: ['$distanceKm', 0] } },
        totalSteps: { $sum: { $ifNull: ['$steps', 0] } },
        activityCount: { $sum: 1 },
        submittedAt: { $min: '$submittedAt' },
        finalContributingAt: { $max: '$submittedAt' },
        updatedAt: { $max: '$updatedAt' }
      }
    },
    { $sort: { updatedAt: -1 } },
    { $limit: 1 }
  ]);
  const row = rows[0];
  if (!row) return null;
  const [runner, registration] = await Promise.all([
    User.findById(safeUserId).select('firstName lastName displayName email userId').lean(),
    Registration.findById(row._id).select('confirmationCode raceDistance participationMode participant pricingSnapshot leaderboardDisplayPreference consentToLeaderboard registeredAt').lean()
  ]);
  return formatAccumulatedEntry({
    row,
    event: { ...event, _id: eventId },
    settings,
    runner,
    registration,
    rank: null,
    status: 'submitted'
  });
}

async function getRunnerPendingStanding(eventId, userId, settings, distance = '') {
  const Model = settings.type === 'accumulated_challenge' ? AccumulatedActivitySubmission : Submission;
  const row = await Model.findOne({
    eventId,
    runnerId: userId,
    status: { $in: ['submitted', 'rejected'] },
    ...(distance ? { raceDistance: new RegExp(`^${escapeRegex(distance)}$`, 'i') } : {}),
    ...(settings.hideFlagged ? { suspiciousFlag: { $ne: true } } : {})
  })
    .sort({ submittedAt: -1 })
    .populate({ path: 'runnerId', select: 'firstName lastName displayName email userId' })
    .populate({ path: 'registrationId', select: 'confirmationCode raceDistance participationMode participant leaderboardDisplayPreference consentToLeaderboard registeredAt' })
    .select('runnerId registrationId raceDistance participationMode distanceKm elapsedMs status submittedAt updatedAt')
    .lean();
  if (!row) return null;
  return formatRaceEntry(row, { _id: eventId }, settings, null);
}

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

module.exports = {
  getLeaderboardDiscoveryData,
  normalizeLeaderboardDiscoveryFilters,
  buildLeaderboardDiscoveryUrl,
  buildLeaderboardDiscoveryCanonicalUrl,
  getClearedLeaderboardDiscoveryFilters,
  compareLeaderboardDiscoveryCards,
  getHomepageLeaderboardSlides,
  getLeaderboardData,
  getEventLeaderboard,
  getMyStanding,
  getNearbyRunners,
  buildEventLeaderboardUrl,
  buildEventLeaderboardCanonicalUrl,
  buildEventLeaderboardPresentation,
  filterEventLeaderboardGroups,
  filterEventWideLeaderboardGroup,
  applyPublicRankCutoff,
  buildEventWideLeaderboardGroup,
  buildLeaderboardCategoryCards,
  rankCategoryProgressEntries,
  buildHighestStepsHighlight,
  buildHighestElevationHighlight,
  buildMostConsistentHighlight,
  buildAccumulatedProgressMetrics,
  resolveEventLeaderboardSettings,
  invalidateLeaderboardCache,
  // Used by leaderboard-build.service.js so the read model and the live path share one engine.
  getLeaderboardEventBySlug,
  getLastUpdatedAt,
  findRunnerStanding,
  isHomepageTopTenEnabled,
  isLiveRefreshEnabled,
  getPublicHomepageStandings,
  isDirectorySummaryEnabled,
  resolveEventLeaderboardSettings,
  loadEventBaseGroups,
  getAccumulatedEventEntries,
  getAccumulatedConsistencyEntries,
  buildEventLeaderboardGroups,
  buildEventWideLeaderboardGroup,
  getSubmissionDiscoveryStats,
  getAccumulatedDiscoveryStats,
  rankAccumulatedRows,
  buildEventLeaderboardGroups,
  // Pure helpers, exported so the per-registration privacy rules can be tested directly.
  formatRunnerName,
  isRegistrationPublicOnLeaderboard
};
