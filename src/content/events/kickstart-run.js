const { DEFAULT_WAIVER_TEMPLATE } = require('../../utils/waiver');

/*
 * Kickstart Run: HelloRun's annual opening virtual event, January 1-14 (Asia/Manila).
 *
 * One builder serves every edition. The year sets the title, slug, activity period and
 * proof deadline; `overrides` changes what an edition may vary. Each year is a separate
 * event record, so earlier editions and their URLs stay as they were.
 *
 * Series identity is the title and slug convention. `seriesKey` is not set: the Event model
 * reserves it for generated Active Quest editions with a frozen template.
 */

const SERIES_NAME = 'Kickstart Run';
const TAGLINE = 'Start Strong. Stay Active.';
const DEFAULT_DISTANCES_KM = Object.freeze([5, 10, 21]);
const ACCEPTED_RUN_TYPES = Object.freeze(['run', 'walk', 'hike', 'trail_run', 'treadmill']);
const REWARDS_DESCRIPTION = 'Digital finisher badge and certificate after your approved distance reaches the selected target.';

// Keys an edition may override. Anything else is fixed by the series.
const OVERRIDE_KEYS = Object.freeze([
  'distancesKm', 'feeMode', 'feeAmount', 'feeCurrency', 'registrationOpenAt',
  'registrationCloseAt', 'digitalBadgeEnabled', 'digitalCertificateEnabled', 'rewardsDescription'
]);

function assertYear(year) {
  const value = Number(year);
  if (!Number.isInteger(value) || value < 2027 || value > 2100) {
    throw new Error('Kickstart Run needs an edition year from 2027.');
  }
  return value;
}

function getEdition(year) {
  const value = assertYear(year);
  const at = (day, time) => new Date(`${value}-01-${day}T${time}+08:00`);
  return Object.freeze({
    year: value,
    title: `${SERIES_NAME} ${value}`,
    slug: `kickstart-run-${value}`,
    activityStartAt: at('01', '00:00:00'),
    activityEndAt: at('14', '23:59:59'),
    registrationCloseAt: at('14', '23:59:59'),
    // Platform standard: 14 days after the activity period to submit proof.
    submissionDeadlineAt: at('28', '23:59:59')
  });
}

function listWithOr(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} or ${items[items.length - 1]}`;
}

function buildCategories(distancesKm, rewardsDescription) {
  return distancesKm.map((distanceKm) => ({
    categoryId: `kickstart-${distanceKm}k`,
    name: `${distanceKm}K`,
    type: 'distance',
    distanceLabel: `${distanceKm}K`,
    distanceKm,
    slots: null,
    cutoffTime: '',
    ageGroup: '',
    rewardsDescription
  }));
}

function buildCopy(year, distancesKm) {
  const labels = listWithOr(distancesKm.map((km) => `${km}K`));
  const description = `Kickstart your ${year} with a 14-day virtual running challenge. Choose your distance, move at your own pace and celebrate your first running achievement of the year.`;
  const details = `
## Kickstart your ${year}

Kickstart your ${year} with movement, consistency and achievable goals.

Kickstart Run ${year} is a 14-day virtual running challenge designed for beginners, returning runners and experienced athletes who want to start the year strong.

Choose your target distance of ${labels} and complete it through eligible activities between January 1 and January 14, ${year}.

Run at your own pace, track your progress and celebrate your first running achievement of the year.

**Start strong. Stay active.**

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **January 14, ${year} at 11:59 PM Asia/Manila** and choose one distance.
3. Complete eligible activities from **January 1 to January 14, ${year}**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **January 28, ${year} at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count.

## Joining other challenges too

If you are also registered for January Active Quest ${year} or the 2027K HelloRun Challenge, select all of those registrations when you submit an activity. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Follow local traffic and weather advisories.
`.trim();

  return {
    description,
    eventDetailsMarkdown: details,
    seoTitle: `Kickstart Run ${year} | Free Virtual Run | HelloRun`,
    metaDescription: `Start strong with Kickstart Run ${year}. Join this free 14-day virtual running challenge, choose from 5K, 10K or 21K and celebrate your first achievement of the year.`
      .replace('5K, 10K or 21K', labels)
  };
}

function buildKickstartRunPayload({
  year,
  overrides = {},
  organizerId,
  approvedBy,
  referenceCode,
  registrationOpenAt,
  media = {},
  now = new Date()
}) {
  const edition = getEdition(year);
  const unknown = Object.keys(overrides).filter((key) => !OVERRIDE_KEYS.includes(key));
  if (unknown.length) throw new Error(`Unknown Kickstart Run override: ${unknown.join(', ')}`);

  const openAt = new Date(overrides.registrationOpenAt || registrationOpenAt || NaN);
  const closeAt = new Date(overrides.registrationCloseAt || edition.registrationCloseAt);
  if (Number.isNaN(openAt.getTime())) throw new Error('The publication instant (registrationOpenAt) is required.');
  if (openAt >= closeAt) throw new Error('Registration must open before the registration close.');

  const distancesKm = [...(overrides.distancesKm || DEFAULT_DISTANCES_KM)].map(Number).sort((a, b) => a - b);
  if (!distancesKm.length || distancesKm.some((km) => !Number.isFinite(km) || km <= 0)) {
    throw new Error('Distances must be positive numbers.');
  }
  const feeMode = overrides.feeMode || 'free';
  const badge = overrides.digitalBadgeEnabled !== false;
  const certificate = overrides.digitalCertificateEnabled !== false;
  const copy = buildCopy(edition.year, distancesKm);

  return {
    organizerId,
    slug: edition.slug,
    referenceCode,
    title: edition.title,
    organiserName: 'HelloRun',
    tagline: TAGLINE,
    description: copy.description,
    eventDetailsMarkdown: copy.eventDetailsMarkdown,
    seoTitle: copy.seoTitle,
    metaDescription: copy.metaDescription,
    virtualEventSchema: true,
    status: 'published',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: distancesKm.map((km) => `${km}K`),
    raceCategories: buildCategories(distancesKm, overrides.rewardsDescription || REWARDS_DESCRIPTION),
    registrationOpenAt: openAt,
    registrationCloseAt: closeAt,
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
    targetDistanceKm: distancesKm[distancesKm.length - 1],
    targetSteps: null,
    minimumActivityDistanceKm: 1,
    acceptedRunTypes: [...ACCEPTED_RUN_TYPES],
    finalSubmissionDeadlineAt: edition.submissionDeadlineAt,
    milestoneDistancesKm: distancesKm,
    recognitionMode: 'completion_with_optional_ranking',
    leaderboardMode: 'finishers_and_top_metric',
    allowGuestRegistration: false,
    waitlistEnabled: false,
    feeMode,
    feeAmount: feeMode === 'paid' ? Number(overrides.feeAmount) : null,
    feeCurrency: overrides.feeCurrency || 'PHP',
    pricingMode: feeMode === 'paid' ? 'distance_based' : 'free',
    digitalBadgeEnabled: badge,
    digitalCertificateEnabled: certificate,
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

module.exports = {
  SERIES_NAME,
  TAGLINE,
  DEFAULT_DISTANCES_KM,
  ACCEPTED_RUN_TYPES,
  getEdition,
  buildKickstartRunPayload
};
