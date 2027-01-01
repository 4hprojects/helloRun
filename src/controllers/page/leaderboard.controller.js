'use strict';

const {
  crypto,
  Event,
  User,
  Registration,
  Submission,
  OrganiserApplication,
  Blog,
  BlogLike,
  communicationService,
  registerBlogView,
  getRunnerRegistrations,
  listPolicyDocuments,
  uploadService,
  getCountries,
  isValidCountryCode,
  normalizeCountryCode,
  getCountryName,
  BLOG_CATEGORIES,
  renderWaiverTemplate,
  assertRunDateNotFuture,
  parseRunDateOnly,
  isRunDateAlignedWithEvent,
  canRunnerSubmitPaymentProof,
  getInitialRegistrationPaymentStatus,
  createSubmission,
  editRejectedSubmissionMetadata,
  resubmitSubmission,
  getRunnerSubmissions,
  getRunnerPerformanceSnapshot,
  PERSONAL_RECORD_REGISTRATION_ID,
  AccumulatedActivitySubmission,
  createAccumulatedActivitySubmission,
  getAccumulatedActivitiesForRegistrations,
  buildAccumulatedProgress,
  acquireSubmissionIdempotencyLock,
  buildPaymentProofIdempotencyKey,
  buildProofSubmissionIdempotencyKey,
  resolveAccumulatedTargetDistanceKm,
  evaluateRegistrationAchievementsInBackground,
  getRunnerEarnedBadges,
  loadPublicBadgeVerification,
  getLeaderboardDiscoveryData,
  getEventLeaderboard,
  getMyStanding,
  buildEventLeaderboardPresentation,
  buildPublicEventSeo,
  isFinishedEvent,
  buildPublicEventView,
  renderEventDetailsContent,
  getCustomizedRegistrationOptions,
  getRegistrationPackageOptions,
  getRaceCategoryOptions,
  resolveRegistrationPrice,
  getEventBadgesByMongoEventId,
  listProductsByMongoEventId,
  recalculateOrderTotals,
  buildPublicEventListPage,
  listHomepagePromotedEvents,
  getEventCardDisplayState,
  getHomepageCarouselSettings,
  getPostgresClient,
  getPublicEventVisibilityQuery,
  logger,
  recordSyncFailureInBackground,
  recordCriticalAuditEventInBackground,
  countries,
  getAppBaseUrl,
  getSitemapBaseUrl,
  escapeXml,
  buildRegistrationOrderNote,
  formatDateOnly,
  getPublishedEventBySlug,
  renderEventNotFound
} = require('./_shared');
const { canViewLeaderboard } = require('../../services/leaderboard-access.service');
const { findRunnerStanding, isHomepageTopTenEnabled, isDirectorySummaryEnabled, isLiveRefreshEnabled, getPublicHomepageStandings } = require('../../services/leaderboard.service');
const MAX_STANDINGS_PER_REQUEST = 20;
const EVENT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,159}$/;

// A denied visitor gets the same "not available" answer as a missing leaderboard,
// so the response does not confirm that a private one exists.
async function authorizeLeaderboard(req, res, data) {
  if (!data) return null;
  const { visibility } = data.settings;
  // A signed-in response can carry the runner's own standing and default category.
  if (visibility !== 'public' || req.session?.userId) res.setHeader('Cache-Control', 'private, no-store');
  const allowed = await canViewLeaderboard({
    eventId: data.event.id,
    visibility,
    userId: req.session?.userId,
    userRole: req.session?.role
  });
  return allowed ? data : null;
}

exports.getLeaderboard = async (req, res) => {
  try {
    const data = await getLeaderboardDiscoveryData({
      q: req.query.q,
      type: req.query.type,
      distance: req.query.distance,
      mode: req.query.mode,
      sort: req.query.sort,
      page: req.query.page,
      limit: req.query.limit,
      baseUrl: getAppBaseUrl()
    });

    return res.render('pages/leaderboard', {
      title: 'Find Event Leaderboards - HelloRun',
      leaderboard: data,
      filterMeta: data.filterMeta,
      myStandings: isDirectorySummaryEnabled() && Boolean(req.session?.userId),
      seo: {
        canonicalUrl: data.seo.canonicalUrl,
        description: 'Find official HelloRun event standings, verified results, and your personal race position.'
      }
    });
  } catch (error) {
    logger.error('Error loading leaderboard:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading leaderboard data.'
    });
  }
};

exports.getEventLeaderboardPage = async (req, res) => {
  try {
    const data = await authorizeLeaderboard(req, res, await getEventLeaderboard(req.params.slug, {
      distance: req.query.distance,
      category: req.query.category,
      mode: req.query.mode,
      status: req.query.status,
      metric: req.query.metric,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
      currentUserId: req.session?.userId
    }));

    if (!data) {
      return res.status(404).render('error', {
        title: '404 - Leaderboard Not Found',
        status: 404,
        message: 'Leaderboard is not available for this event.'
      });
    }

    const myStanding = req.session?.userId
      ? await getMyStanding(req.params.slug, req.session.userId, {
          distance: data.activeDistance?.value || data.activeDistance?.key,
          metric: data.filters?.metric
        })
      : null;
    const presentation = buildEventLeaderboardPresentation(data, {
      isAuthenticated: Boolean(req.session?.userId),
      myStanding,
      baseUrl: getAppBaseUrl()
    });

    const isFinished = isFinishedEvent(data.event);
    if (isFinished) res.setHeader('X-Robots-Tag', 'noindex, follow');

    return res.render('pages/event-leaderboard', {
      title: `${data.event.title} Leaderboard - HelloRun`,
      leaderboard: data,
      myStanding,
      presentation,
      seo: {
        canonicalUrl: presentation.seo.canonicalUrl,
        description: `View official ${data.event.title} standings, verified results, and runner positions.`,
        robots: isFinished ? 'noindex, follow' : ''
      }
    });
  } catch (error) {
    logger.error('Error loading event leaderboard:', error);
    return res.status(500).render('error', {
      title: 'Server Error',
      status: 500,
      message: 'An error occurred while loading event leaderboard data.'
    });
  }
};

exports.getEventLeaderboardData = async (req, res) => {
  try {
    const data = await authorizeLeaderboard(req, res, await getEventLeaderboard(req.params.slug, {
      distance: req.query.distance,
      category: req.query.category,
      mode: req.query.mode,
      status: req.query.status,
      metric: req.query.metric,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
      currentUserId: req.session?.userId
    }));
    if (!data) {
      return res.status(404).json({ success: false, message: 'Leaderboard is not available for this event.' });
    }
    return res.json({ success: true, leaderboard: data });
  } catch (error) {
    logger.error('Error loading event leaderboard data:', error);
    return res.status(500).json({ success: false, message: 'Unable to load leaderboard data.' });
  }
};

exports.getEventLeaderboardMyStanding = async (req, res) => {
  try {
    if (!req.session?.userId) {
      return res.status(401).json({ success: false, message: 'Log in to view your standing.' });
    }
    const data = await authorizeLeaderboard(req, res, await getMyStanding(req.params.slug, req.session.userId, {
      distance: req.query.distance,
      category: req.query.category,
      mode: req.query.mode,
      status: req.query.status,
      metric: req.query.metric
    }));
    if (!data) {
      return res.status(404).json({ success: false, message: 'Standing is not available for this event.' });
    }
    return res.json({ success: true, myStanding: data });
  } catch (error) {
    logger.error('Error loading my leaderboard standing:', error);
    return res.status(500).json({ success: false, message: 'Unable to load your standing.' });
  }
};

// The signed-in runner's standing for several events at once. The user always comes from the
// session; the request only names events.
exports.getMyLeaderboardStandings = async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    if (!isHomepageTopTenEnabled() && !isDirectorySummaryEnabled()) return res.status(404).json({ success: false, message: 'Not available.' });
    if (!req.session?.userId) {
      return res.status(401).json({ success: false, message: 'Log in to view your standings.' });
    }
    const slugs = [...new Set(String(req.query.events || '').split(',').map((item) => item.trim()).filter(Boolean))];
    if (!slugs.length || slugs.length > MAX_STANDINGS_PER_REQUEST || !slugs.every((slug) => EVENT_SLUG_PATTERN.test(slug))) {
      return res.status(400).json({ success: false, message: `Name between 1 and ${MAX_STANDINGS_PER_REQUEST} events.` });
    }
    const standings = [];
    // One event at a time, so a single request cannot fan out across the database.
    for (const slug of slugs) {
      try {
        const standing = await findRunnerStanding(slug, req.session.userId);
        const allowed = standing && await canViewLeaderboard({
          eventId: standing.eventId,
          visibility: standing.settings.visibility,
          userId: req.session.userId,
          userRole: req.session.role
        });
        if (!allowed) {
          standings.push({ eventSlug: slug, state: 'unavailable' });
          continue;
        }
        const { settings, eventId, ...publicStanding } = standing;
        standings.push(publicStanding);
      } catch (error) {
        logger.error('Error loading a runner standing:', { slug, error: error.message });
        standings.push({ eventSlug: slug, state: 'unavailable' });
      }
    }
    return res.json({ success: true, standings });
  } catch (error) {
    logger.error('Error loading runner standings:', error);
    return res.status(500).json({ success: false, message: 'Unable to load your standings.' });
  }
};

exports.getPublicHomepageLeaderboards = async (req, res) => {
  try {
    if (!isLiveRefreshEnabled()) return res.status(404).json({ success: false, message: 'Not available.' });
    const data = await getPublicHomepageStandings();
    // Revalidated on every request and never stored by a shared cache, so a withdrawn entry
    // cannot be served after the next poll.
    res.setHeader('Cache-Control', 'private, no-cache');
    res.setHeader('ETag', `"${data.version}"`);
    if (req.fresh) return res.status(304).end();
    return res.json({ success: true, ...data });
  } catch (error) {
    logger.error('Error loading public homepage leaderboards:', error);
    return res.status(500).json({ success: false, message: 'Unable to load leaderboards.' });
  }
};
