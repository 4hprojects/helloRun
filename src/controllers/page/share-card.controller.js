'use strict';

const {
  Blog, User, logger, formatDateOnly, getPublishedEventBySlug,
  getRunnerEarnedBadges, getRunnerPerformanceSnapshot, loadPublicBadgeVerification
} = require('./_shared');
const { renderShareCard, renderLinkImage, resolvePictureSource } = require('../../services/share-card.service');
const { verifyCertificateNumber } = require('../../services/certificateVerification.service');
const { formatPlatformDate } = require('../../utils/platform-date');

/*
 * Each builder returns what the matching public page already shows, or null when that page is not
 * public. Revoked badges and certificates, and unpublished events and articles, have no image.
 */

const joinDetails = (...parts) => parts.filter(Boolean).join(' · ');

async function findPublicRunner(userId) {
  const runner = await User.findOne({ userId: String(userId || '').trim(), role: 'runner' })
    .select('_id userId firstName lastName avatarUrl').lean();
  return runner && { ...runner, name: [runner.firstName, runner.lastName].filter(Boolean).join(' ') || 'HelloRun Runner' };
}

async function buildBadgeCard({ params }) {
  const badge = await loadPublicBadgeVerification(params.userBadgeId);
  return badge && {
    kicker: 'Verified badge',
    title: badge.name,
    details: [badge.runnerName, `Earned ${formatDateOnly(badge.earnedAt)}`],
    imageUrl: badge.imageUrl
  };
}

async function buildCollectionCard({ params }) {
  const runner = await findPublicRunner(params.userId);
  if (!runner) return null;
  const badges = await getRunnerEarnedBadges(runner._id, { limit: 100 });
  const featured = badges.find((badge) => badge.isFeatured) || badges[0];
  return {
    kicker: 'Badge collection',
    title: runner.name,
    details: [`${badges.length} verified badge${badges.length === 1 ? '' : 's'}`, featured ? `Featured: ${featured.name}` : ''],
    imageUrl: featured?.imageUrl || ''
  };
}

async function buildRunnerCard({ params }) {
  const runner = await findPublicRunner(params.userId);
  if (!runner) return null;
  const snapshot = await getRunnerPerformanceSnapshot(runner._id, { recentLimit: 3 }).catch(() => null);
  const distance = Number(snapshot?.metrics?.totalDistanceKm || 0);
  const events = Number(snapshot?.metrics?.completedEvents || 0);
  return {
    kicker: 'Runner profile',
    title: runner.name,
    details: [
      distance > 0 ? `${distance.toLocaleString('en-US', { maximumFractionDigits: 2 })} km total distance` : '',
      events > 0 ? `${events} completed event${events === 1 ? '' : 's'}` : ''
    ],
    imageUrl: runner.avatarUrl || ''
  };
}

async function buildCertificateCard({ params }) {
  const result = await verifyCertificateNumber(params.certificateNumber);
  if (!result.found || result.certificate.status !== 'valid') return null;
  const certificate = result.certificate;
  return {
    kicker: 'Verified finish',
    title: certificate.eventTitle,
    details: [certificate.runnerName, joinDetails(certificate.verifiedDistance || certificate.distance, certificate.finishTime)],
    imageUrl: certificate.eventLogoUrl
  };
}

async function buildEventCard({ params }) {
  const event = await getPublishedEventBySlug(params.slug);
  if (!event) return null;
  const starts = event.eventStartAt ? formatPlatformDate(event.eventStartAt, '') : '';
  const ends = event.eventEndAt ? formatPlatformDate(event.eventEndAt, '') : '';
  return {
    kicker: 'Running event',
    title: event.title,
    details: [starts && ends && starts !== ends ? `${starts} – ${ends}` : starts || ends],
    imageUrl: event.posterImageUrl || event.bannerImageUrl || event.logoUrl || ''
  };
}

async function buildEventsListCard() {
  return { kicker: 'HelloRun events', title: 'Find your next finish line', details: ['Virtual, on-site, and hybrid running events'], imageUrl: '' };
}

function findPublicPost(slug) {
  return Blog.findOne({
    slug: String(slug || '').trim(), status: 'published', isDeleted: { $ne: true }, publishedAt: { $lte: new Date() }
  }).select('title coverImageUrl ogImageUrl').lean();
}

async function buildBlogCard({ params }) {
  const post = await findPublicPost(params.slug);
  return post && { kicker: 'HelloRun blog', title: post.title, details: [], imageUrl: post.coverImageUrl || post.ogImageUrl || '' };
}

function sendShareImage(buildCard) {
  return async (req, res) => {
    try {
      const card = await buildCard(req);
      if (!card) return res.status(404).type('text/plain').send('Share image not found.');
      const image = await renderShareCard(card);
      res.set('Cache-Control', 'public, max-age=3600');
      return res.type('image/jpeg').send(image);
    } catch (error) {
      logger.error('Share image error:', error);
      return res.status(500).type('text/plain').send('Share image is unavailable right now.');
    }
  };
}

/* Link preview for Facebook and similar. It uses the same artwork as the article's og:image. */
async function getBlogLinkImage(req, res) {
  try {
    const post = await findPublicPost(req.params.slug);
    const source = String(post?.ogImageUrl || post?.coverImageUrl || '').trim();
    if (!source) return res.status(404).type('text/plain').send('Share image not found.');
    const image = await renderLinkImage(source).catch((error) => {
      logger.warn('Link preview image could not be drawn:', { error: error.message });
      return null;
    });
    if (!image) {
      return resolvePictureSource(source)
        ? res.redirect(source)
        : res.status(404).type('text/plain').send('Share image not found.');
    }
    res.set('Cache-Control', 'public, max-age=86400');
    return res.type('image/jpeg').send(image);
  } catch (error) {
    logger.error('Link preview image error:', error);
    return res.status(500).type('text/plain').send('Share image is unavailable right now.');
  }
}

module.exports = {
  getBlogLinkImage,
  getBadgeShareImage: sendShareImage(buildBadgeCard),
  getBadgeCollectionShareImage: sendShareImage(buildCollectionCard),
  getRunnerProfileShareImage: sendShareImage(buildRunnerCard),
  getCertificateShareImage: sendShareImage(buildCertificateCard),
  getEventShareImage: sendShareImage(buildEventCard),
  getEventsListShareImage: sendShareImage(buildEventsListCard),
  getBlogShareImage: sendShareImage(buildBlogCard)
};
