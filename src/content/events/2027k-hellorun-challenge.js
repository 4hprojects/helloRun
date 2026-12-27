const { DEFAULT_WAIVER_TEMPLATE } = require('../../utils/waiver');
const { SHIRT_SIZES } = require('../shirt-sizes');

/*
 * 2027k HelloRun Challenge: free, worldwide, individual accumulated-distance challenge.
 *
 * Registration opens at publication. The caller passes the publication instant as
 * `registrationOpenAt` so no launch date is hard-coded here. The activity period is fixed
 * to calendar year 2027 in Asia/Manila. End-of-day cutoffs use 23:59:59 so the whole final
 * minute is included; every comparison against these instants is inclusive.
 */

const SLUG = '2027k-hellorun-challenge';
const TITLE = '2027k HelloRun Challenge';
const TARGET_DISTANCE_KM = 2027;

const DATES = Object.freeze({
  registrationCloseAt: new Date('2027-11-30T23:59:59+08:00'),
  activityStartAt: new Date('2027-01-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-12-31T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2028-01-14T23:59:59+08:00')
});

// Follows the generated hero line "Cover 2,027 km in 2027", so it does not repeat the number.
const TAGLINE = 'Are you in? Run it, walk it or hike it from anywhere.';

// Search results and shared links show the first 160 characters only.
const EVENT_DESCRIPTION = '2,027 km in 2027. Are you in? Runs, walks, hikes and treadmill workouts all count. Join free from anywhere and earn a digital certificate and badge.';

const ACCEPTED_RUN_TYPES = Object.freeze(['run', 'walk', 'hike', 'trail_run', 'treadmill']);

const RACE_CATEGORIES = Object.freeze([{
  categoryId: 'cat-1-2027k',
  name: '2027K',
  type: 'distance',
  distanceLabel: '2027K',
  distanceKm: TARGET_DISTANCE_KM,
  targetSteps: 0,
  slots: null,
  cutoffTime: '',
  ageGroup: '',
  rewardsDescription: 'Free digital finisher certificate and badge at 2,027 km of approved distance.'
}]);

const MERCHANDISE_PREVIEW_NOTE = 'You cannot order yet. Prices include shipping within the Philippines, and we deliver to Philippine addresses only. Designs may change before orders open.';
const MERCHANDISE_OPEN_NOTE = 'Prices include shipping within the Philippines, and we deliver to Philippine addresses only.';
const SHIPS_AFTER_FINISH = 'Ships after your verified finish. If you do not finish, the participant shirt ships after January 14, 2028.';
// Finisher items go only to verified finishers, so every medal buyer gives a shirt size.
const NON_FINISHER_ITEM = 'If you do not finish, you receive the participant shirt instead';

const MERCHANDISE_PREVIEW_ITEMS = Object.freeze([
  { name: 'Participant shirt', priceAmount: 599, description: 'For anyone taking on the challenge.', shippingNote: 'Ships when its batch is ready.' },
  { name: 'Medal', priceAmount: 599, description: `Antique-bronze finisher medal for verified finishers. ${NON_FINISHER_ITEM}, so choose a shirt size.`, shippingNote: SHIPS_AFTER_FINISH },
  { name: 'Medal + finisher shirt', priceAmount: 1099, description: `Finisher medal and finisher shirt for verified finishers. ${NON_FINISHER_ITEM} of both items.`, shippingNote: SHIPS_AFTER_FINISH }
]);

// Product photos in docs/campaigns/2027k-merch/, in page order. The alt text also links a
// published photo to its registration package.
const MERCHANDISE_PHOTOS = Object.freeze([
  { packageId: '2027k-medal', file: '2027k-medal.webp', alt: 'Antique-bronze 2027k medal, front and back, engraved 2,027 KM Finisher, on a black and gold ribbon' },
  { packageId: '2027k-challenger-shirt', file: '2027k-participant-shirt.webp', alt: 'Teal participant shirt, front and back, printed 2,027 KM Challenge 2027 Participant in gold' },
  { packageId: '2027k-medal-shirt', file: '2027k-finisher-shirt.webp', alt: 'Teal finisher shirt, front and back, printed 2,027 KM Challenge 2027 Finisher in gold' }
]);

// Text-free photo behind the page title, in docs/campaigns/2027k-launch/.
const HERO_PHOTO_FILES = Object.freeze({ wide: '2027k-hero-wide.webp', phone: '2027k-hero-phone.webp' });

const FINISHER_MERCHANDISE = Object.freeze({
  enabled: true,
  name: 'Medal + finisher shirt',
  priceAmount: 1099,
  currency: 'PHP',
  description: `The optional bundle includes an antique-bronze medal and the finisher shirt, for verified finishers. ${NON_FINISHER_ITEM} of both items.`,
  includedItems: ['Antique-bronze medal', 'Finisher shirt'],
  shippingNote: 'Shipping within the Philippines is included.',
  previewItems: MERCHANDISE_PREVIEW_ITEMS,
  orderingState: 'preview',
  previewNote: MERCHANDISE_PREVIEW_NOTE,
  openNote: MERCHANDISE_OPEN_NOTE
});

const ENTRY_FEE_STARTS_AT = new Date('2027-02-01T00:00:00+08:00');
const ENTRY_FEE = 250;

/**
 * Registration packages. Merch prices include shipping within the Philippines.
 * Entry stays free until registration closes unless `withEntryFee` is set.
 */
function build2027kPackages({ withEntryFee = false } = {}) {
  const startAt = new Date('2026-11-23T00:00:00+08:00');
  const endAt = DATES.registrationCloseAt;
  const period = (label, from, to, amount) => ({ label, code: 'custom', startAt: from, endAt: to, amount });
  const merch = (packageId, item, options) => ({
    packageId,
    name: item.name,
    pricingPeriods: [period('', startAt, endAt, item.priceAmount)],
    notes: item.description,
    shirtSizes: [],
    ...options
  });
  const [shirt, medal, bundle] = MERCHANDISE_PREVIEW_ITEMS;
  return [
    {
      packageId: '2027k-participation',
      name: 'Participation',
      includedItems: { otherItemNames: ['Digital certificate and badges'] },
      pricingPeriods: withEntryFee
        ? [period('Until January 31', startAt, new Date(ENTRY_FEE_STARTS_AT.getTime() - 1), 0), period('', ENTRY_FEE_STARTS_AT, endAt, ENTRY_FEE)]
        : [period('', startAt, endAt, 0)],
      notes: '',
      shirtSizes: [],
      shippingRule: ''
    },
    merch('2027k-challenger-shirt', shirt, { includedItems: { shirt: true }, shirtSizes: [...SHIRT_SIZES], shippingRule: 'when_ready' }),
    merch('2027k-medal', medal, { includedItems: { medal: true }, shirtSizes: [...SHIRT_SIZES], shippingRule: 'after_finish_or_deadline' }),
    merch('2027k-medal-shirt', bundle, { includedItems: { medal: true, shirt: true }, shirtSizes: [...SHIRT_SIZES], shippingRule: 'after_finish_or_deadline' })
  ];
}

const FAQ_ITEMS = Object.freeze([
  {
    question: 'Can I sign up before January 1?',
    answer: 'Yes. Registration is open. Eligible workouts start on January 1, 2027.'
  },
  {
    question: 'Can I join from outside the Philippines?',
    answer: 'Yes. You can participate and earn the same free digital rewards wherever you live.'
  },
  {
    question: 'Do I have to run all 2,027 km?',
    answer: 'You can mix eligible runs, walks, hikes, trail runs, and verified treadmill workouts.'
  },
  {
    question: 'Is this only for fast or experienced runners?',
    answer: 'No. There is no pace requirement or cutoff time for a workout. Runs, walks, hikes and treadmill workouts all count.'
  },
  {
    question: 'What if I do not reach 2,027 km?',
    answer: 'You keep your approved distance and every milestone badge you earned. The finisher certificate and badge need the full 2,027 km.'
  },
  {
    question: 'Can I join midway through the year?',
    answer: 'Yes. Register by November 30, 2027. You can submit eligible workouts recorded since January 1, including workouts completed before registration.'
  },
  {
    question: 'Do I have to buy merch to become a finisher?',
    answer: 'Finisher status depends on approved distance. The certificate and badge are free, and merch is optional.'
  }
]);

const EVENT_DETAILS_MARKDOWN = `
## 2,027 km in 2027. Are you in?

One year. One number. Every approved kilometer counts.

Run it, walk it, hike it, or put in the work on a treadmill. Go fast or take it easy. Start on January 1 or join later. Wherever you live and whatever your pace, this challenge is yours to take on.

## Milestones along the way

You do not have to wait until the end to celebrate. Your approved distance earns a badge at each milestone:

- **25%:** about 507 km
- **50%:** about 1,014 km. Halfway there.
- **75%:** about 1,520 km
- **100%:** 2,027 km. You are an official finisher.

## What counts

- Runs, jogs, walks, hikes, trail runs, and verified treadmill runs and walks.
- Your own workouts, recorded from January 1 to December 31, 2027. Each one counts once.
- Workouts from before you registered, if they are within those dates.
- Cycling, daily step totals, and distances estimated from steps do not count.

## Proof

- Show the workout date, distance and duration, then enter the matching distance in HelloRun.
- For treadmill workouts, use a dated workout record. A console photo can support it.
- Submit by January 14, 2028 at 11:59 p.m. Philippine time. Submit regularly, so there is time to fix a problem.

## Share the challenge

Know someone who would say yes? Download the poster and take on the year together.
`.trim();

/**
 * Builds the persisted event document.
 *
 * `registrationOpenAt` must be the publication instant captured immediately before the
 * write. Media URLs come from the caller because they are uploaded per environment.
 */
function build2027kChallengeEventPayload({
  organizerId,
  approvedBy,
  referenceCode,
  registrationOpenAt,
  media = {},
  now = new Date()
}) {
  if (!(registrationOpenAt instanceof Date) || Number.isNaN(registrationOpenAt.getTime())) {
    throw new Error('registrationOpenAt must be the publication instant.');
  }
  if (registrationOpenAt.getTime() >= DATES.registrationCloseAt.getTime()) {
    throw new Error('registrationOpenAt must be before the registration close.');
  }

  return {
    organizerId,
    slug: SLUG,
    referenceCode,
    title: TITLE,
    shortTitle: '',
    tagline: TAGLINE,
    faqItems: FAQ_ITEMS.map((item) => ({ ...item })),
    organiserName: 'HelloRun',
    description: EVENT_DESCRIPTION,
    eventDetailsMarkdown: EVENT_DETAILS_MARKDOWN,
    bannerImageUrl: media.bannerImageUrl || '',
    posterImageUrl: media.posterImageUrl || '',
    logoUrl: media.logoUrl || '',
    badgeImageUrl: media.badgeImageUrl || '',
    galleryImageUrls: [],
    finisherMerchandise: {
      ...FINISHER_MERCHANDISE,
      includedItems: [...FINISHER_MERCHANDISE.includedItems],
      previewItems: MERCHANDISE_PREVIEW_ITEMS.map((item) => ({ ...item })),
      imageItems: Array.isArray(media.merchandiseImageItems) ? media.merchandiseImageItems.map((item) => ({ ...item })) : []
    },
    status: 'published',
    eventType: 'virtual',
    eventTypesAllowed: ['virtual'],
    raceDistances: ['2027K'],
    raceCategories: RACE_CATEGORIES.map((category) => ({ ...category })),
    registrationOpenAt,
    registrationCloseAt: DATES.registrationCloseAt,
    // Null lists the event as soon as it is published.
    publicListingAvailableAt: null,
    autoEmailPromotionEnabled: false,
    eventStartAt: DATES.activityStartAt,
    eventEndAt: DATES.activityEndAt,
    virtualWindow: { startAt: DATES.activityStartAt, endAt: DATES.activityEndAt },
    venueName: 'Anywhere',
    city: '',
    province: '',
    country: '',
    proofTypesAllowed: ['photo', 'manual'],
    requireActivityScreenshot: true,
    requireTrackingAppDevice: false,
    virtualCompletionMode: 'accumulated_activity',
    challengeMetrics: ['distance'],
    primaryChallengeMetric: 'distance',
    targetDistanceKm: TARGET_DISTANCE_KM,
    targetSteps: null,
    minimumActivityDistanceKm: null,
    acceptedRunTypes: [...ACCEPTED_RUN_TYPES],
    finalSubmissionDeadlineAt: DATES.submissionDeadlineAt,
    milestoneDistancesKm: [500, 1000, 1500, TARGET_DISTANCE_KM],
    recognitionMode: 'completion_with_optional_ranking',
    leaderboardMode: 'finishers_and_top_distance',
    participationCertificateEnabled: false,
    noActivityCertificateEnabled: false,
    requiredRegistrationFields: [],
    allowGuestRegistration: false,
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
      visibleColumns: ['rank', 'runner', 'distance', 'activities', 'status']
    },
    physicalRewardsEnabled: false,
    internationalRunnersAllowed: true,
    requiresDeliveryAddress: false,
    requiresPhilippineDeliveryAddress: false,
    deliveryFeeEnabled: false,
    registrationPackages: [],
    specialRewardBenefits: [],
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
  SLUG,
  TITLE,
  TARGET_DISTANCE_KM,
  DATES,
  TAGLINE,
  EVENT_DESCRIPTION,
  ACCEPTED_RUN_TYPES,
  RACE_CATEGORIES,
  FAQ_ITEMS,
  FINISHER_MERCHANDISE,
  MERCHANDISE_PREVIEW_NOTE,
  MERCHANDISE_OPEN_NOTE,
  MERCHANDISE_PHOTOS,
  HERO_PHOTO_FILES,
  EVENT_DETAILS_MARKDOWN,
  build2027kPackages,
  build2027kChallengeEventPayload
};
