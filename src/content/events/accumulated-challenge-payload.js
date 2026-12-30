const { DEFAULT_WAIVER_TEMPLATE } = require('../../utils/waiver');

/*
 * Payload for a free, virtual, accumulated-distance challenge with fixed Manila windows.
 * Each event file supplies its own edition: identity, copy, distances and dates.
 */

const ACCEPTED_RUN_TYPES = Object.freeze(['run', 'walk', 'hike', 'trail_run', 'treadmill']);

const REWARDS_DESCRIPTION = 'Digital finisher badge and certificate after your approved distance reaches the selected target.';

function buildAccumulatedChallengePayload(edition, {
  organizerId,
  approvedBy,
  referenceCode,
  registrationOpenAt,
  media = {},
  now = new Date()
}) {
  const openAt = new Date(registrationOpenAt || NaN);
  if (Number.isNaN(openAt.getTime())) throw new Error('The publication instant (registrationOpenAt) is required.');
  if (openAt >= edition.registrationCloseAt) throw new Error('Registration must open before the registration close.');

  return {
    organizerId,
    slug: edition.slug,
    referenceCode,
    title: edition.title,
    organiserName: 'HelloRun',
    tagline: edition.tagline,
    description: edition.description,
    eventDetailsMarkdown: edition.details,
    seoTitle: `${edition.title} | Free Virtual Run | HelloRun`,
    metaDescription: edition.metaDescription,
    virtualEventSchema: true,
    status: 'published',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: edition.distancesKm.map((km) => `${km}K`),
    raceCategories: edition.distancesKm.map((distanceKm) => ({
      categoryId: `${edition.categoryPrefix}-${String(distanceKm).replace('.', '-')}k`,
      name: `${distanceKm}K`,
      type: 'distance',
      distanceLabel: `${distanceKm}K`,
      distanceKm,
      slots: null,
      cutoffTime: '',
      ageGroup: '',
      rewardsDescription: REWARDS_DESCRIPTION
    })),
    registrationOpenAt: openAt,
    registrationCloseAt: edition.registrationCloseAt,
    publicListingAvailableAt: null,
    autoEmailPromotionEnabled: false,
    autoEmailPromotionStatus: 'disabled',
    eventStartAt: edition.activityStartAt,
    eventEndAt: edition.activityEndAt,
    virtualWindow: { startAt: edition.activityStartAt, endAt: edition.activityEndAt },
    venueName: 'Anywhere',
    city: '',
    province: '',
    country: '',
    proofTypesAllowed: ['running_app_sync', 'photo'],
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['distance'],
    primaryChallengeMetric: 'distance',
    targetDistanceKm: edition.distancesKm[edition.distancesKm.length - 1],
    targetSteps: null,
    minimumActivityDistanceKm: 1,
    acceptedRunTypes: [...ACCEPTED_RUN_TYPES],
    finalSubmissionDeadlineAt: edition.submissionDeadlineAt,
    milestoneDistancesKm: [...edition.distancesKm],
    recognitionMode: 'completion_with_optional_ranking',
    leaderboardMode: 'finishers_and_top_metric',
    allowGuestRegistration: false,
    waitlistEnabled: false,
    feeMode: 'free',
    feeAmount: null,
    feeCurrency: 'PHP',
    pricingMode: 'free',
    digitalBadgeEnabled: true,
    digitalCertificateEnabled: true,
    leaderboardRecognitionEnabled: true,
    leaderboardSettings: {
      enabled: true,
      type: 'accumulated_challenge',
      rankingBasis: 'highest_verified_distance',
      visibility: 'public',
      showPending: false,
      hideFlagged: true,
      nameDisplayMode: 'first_name_last_initial',
      visibleColumns: ['rank', 'runner', 'category', 'distance', 'status']
    },
    physicalRewardsEnabled: false,
    deliveryFeeEnabled: false,
    requiresDeliveryAddress: false,
    internationalRunnersAllowed: true,
    bannerImageUrl: media.bannerImageUrl || '',
    logoUrl: media.logoUrl || '',
    badgeImageUrl: media.badgeImageUrl || '',
    posterImageUrl: media.posterImageUrl || '',
    socialImageUrl: media.socialImageUrl || '',
    heroPhoto: media.heroPhoto || { wideUrl: '', phoneUrl: '' },
    galleryImageUrls: [],
    waiverTemplate: DEFAULT_WAIVER_TEMPLATE,
    waiverVersion: 1,
    approvedAt: now,
    approvedBy,
    approvalSource: 'admin',
    submittedForReviewAt: now,
    isDeleted: false,
    isPersonalRecord: false,
    isTestData: false,
    excludeFromSitemap: false
  };
}

module.exports = { ACCEPTED_RUN_TYPES, buildAccumulatedChallengePayload };
