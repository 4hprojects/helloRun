const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Flower Festival Run 2027: a free virtual distance challenge for Baguio's Panagbenga season.
 * An independent HelloRun event with no official affiliation.
 *
 * The festival's 2027 schedule was not published when this was published, so the dates are
 * HelloRun's own (owner decision, December 31, 2026) and are not the official schedule.
 */

const TITLE = 'Flower Festival Run 2027';
const SLUG = 'flower-festival-run-2027';
const TAGLINE = 'Bloom With Every Step.';
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Panagbenga_Festival';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-02-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-02-28T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-02-28T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-03-14T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, in the season of flowers.',
  footerText: 'Keep blooming. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free virtual distance challenge inspired by the Panagbenga season in Baguio. Choose 5K, 10K, 21K or 50K and build your distance from wherever you are.';

const DETAILS = `
## Flower Festival Run

The Panagbenga Festival, also called the Baguio Flower Festival, is a month-long yearly celebration of flowers in Baguio, usually held in February. The name is a Kankanaey term meaning a season of blooming. [Read about Panagbenga](${AWARENESS_SOURCE_URL}).

Flower Festival Run 2027 is HelloRun's own virtual challenge inspired by the season. It is an independent HelloRun event and is not affiliated with or endorsed by the festival organizers or the City of Baguio. Joining is free and you do not need to be in Baguio.

## Dates

Complete your distance from **February 1 to 28, 2027**. These are HelloRun's own challenge dates, set for the usual festival month. They are not the official festival schedule.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **February 28, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **February 1 to February 28, 2027**.
4. Submit proof of each activity on HelloRun by **March 14, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Follow local traffic and weather advisories.
`.trim();

const PAYLOAD_EDITION = Object.freeze({
  ...EDITION,
  tagline: TAGLINE,
  description: DESCRIPTION,
  details: DETAILS,
  metaDescription: 'A free virtual run or walk inspired by the Panagbenga season in Baguio. Choose 5K, 10K, 21K or 50K and earn a digital badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'flower-festival-run'
});

const buildFlowerFestivalRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

/** Always a private draft: not approved, not listed and left out of the sitemap. */
const buildFlowerFestivalDraft = (input) => ({
  ...buildAccumulatedChallengePayload(PAYLOAD_EDITION, input),
  status: 'draft',
  approvedAt: null,
  approvedBy: null,
  approvalSource: '',
  submittedForReviewAt: null,
  excludeFromSitemap: true
});

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildFlowerFestivalDraft,
  buildFlowerFestivalRunPayload
};
