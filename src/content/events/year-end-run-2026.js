const { DEFAULT_WAIVER_TEMPLATE } = require('../../utils/waiver');

/*
 * 20.26K Year-End Run 2026: a one-off free accumulated challenge for December 25-31, 2026
 * (Asia/Manila). Activities recorded in that week count even when done before publication.
 */

const SLUG = '20-26k-year-end-run-2026';
const TITLE = '20.26K Year-End Run';
const TAGLINE = 'Finish 2026 Strong.';
const DISTANCE_KM = 20.26;

const DATES = Object.freeze({
  activityStartAt: new Date('2026-12-25T00:00:00+08:00'),
  activityEndAt: new Date('2026-12-31T23:59:59+08:00'),
  registrationCloseAt: new Date('2026-12-31T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-01-14T23:59:59+08:00')
});

const ACCEPTED_RUN_TYPES = Object.freeze(['run', 'walk', 'hike', 'trail_run', 'treadmill']);

const EVENT_DESCRIPTION = 'Close 2026 with 20.26 kilometers. Run, jog, walk or hike from December 25 to 31, across as many activities as you need, and finish the year strong.';

const EVENT_DETAILS_MARKDOWN = `
## 20.26K to end 2026

One last goal for the year: 20.26 kilometers between December 25 and December 31, 2026.

Go at your own pace, from anywhere. Split the distance over as many activities as you like, or do it all at once.

**Finish 2026 strong.**

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **December 31, 2026 at 11:59 PM Asia/Manila**.
3. Complete eligible activities from **December 25 to December 31, 2026**. Activities you already recorded in this period count, even before you registered.
4. Submit proof of each activity on HelloRun by **January 14, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach 20.26 km.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count.

## Joining other challenges too

If you are also registered for December Active Quest 2026 or the 2026k HelloRun Challenge, select all of those registrations when you submit an activity. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach 20.26 km of approved distance to earn a digital finisher badge and a digital certificate. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Stay safe

Do not try to cover the whole distance at once if you are not used to it. Rest when you need to, stay hydrated, stop if you feel pain or dizziness, and follow local traffic and weather advisories, especially around the holidays.
`.trim();

function buildYearEndRunPayload({
  organizerId,
  approvedBy,
  referenceCode,
  registrationOpenAt,
  media = {},
  now = new Date()
}) {
  const openAt = new Date(registrationOpenAt || NaN);
  if (Number.isNaN(openAt.getTime())) throw new Error('The publication instant (registrationOpenAt) is required.');
  if (openAt >= DATES.registrationCloseAt) throw new Error('Registration must open before the registration close.');

  return {
    organizerId,
    slug: SLUG,
    referenceCode,
    title: TITLE,
    organiserName: 'HelloRun',
    tagline: TAGLINE,
    description: EVENT_DESCRIPTION,
    eventDetailsMarkdown: EVENT_DETAILS_MARKDOWN,
    seoTitle: '20.26K Year-End Run | Free Virtual Run | HelloRun',
    metaDescription: 'Finish 2026 strong. Join the free 20.26K Year-End Run: cover 20.26 km from December 25 to 31 at your own pace and earn a digital badge and certificate.',
    virtualEventSchema: true,
    status: 'published',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['20.26K'],
    raceCategories: [{
      categoryId: 'year-end-20-26k',
      name: '20.26K',
      type: 'distance',
      distanceLabel: '20.26K',
      distanceKm: DISTANCE_KM,
      slots: null,
      cutoffTime: '',
      ageGroup: '',
      rewardsDescription: 'Digital finisher badge and certificate at 20.26 km of approved distance.'
    }],
    registrationOpenAt: openAt,
    registrationCloseAt: DATES.registrationCloseAt,
    publicListingAvailableAt: null,
    autoEmailPromotionEnabled: false,
    autoEmailPromotionStatus: 'disabled',
    eventStartAt: DATES.activityStartAt,
    eventEndAt: DATES.activityEndAt,
    virtualWindow: { startAt: DATES.activityStartAt, endAt: DATES.activityEndAt },
    venueName: 'Anywhere',
    city: '',
    province: '',
    country: '',
    proofTypesAllowed: ['running_app_sync', 'photo'],
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['distance'],
    primaryChallengeMetric: 'distance',
    targetDistanceKm: DISTANCE_KM,
    targetSteps: null,
    minimumActivityDistanceKm: 1,
    acceptedRunTypes: [...ACCEPTED_RUN_TYPES],
    finalSubmissionDeadlineAt: DATES.submissionDeadlineAt,
    milestoneDistancesKm: [DISTANCE_KM],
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
      visibleColumns: ['rank', 'runner', 'distance', 'status']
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

module.exports = { SLUG, TITLE, TAGLINE, DISTANCE_KM, DATES, buildYearEndRunPayload };
