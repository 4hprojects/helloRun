const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Sakura Strides 2027: a free virtual distance challenge marking the 20th edition of the Tokyo
 * Marathon (March 7, 2027). An independent HelloRun event with no official affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window, not the marathon's.
 */

const TITLE = 'Sakura Strides 2027';
const SLUG = 'sakura-strides-2027';
const TAGLINE = 'Every Stride in Bloom.';
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://www.marathon.tokyo/en/20th/';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-03-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-03-14T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-03-14T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-03-28T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, one stride at a time.',
  footerText: 'Every stride in bloom. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free 14-day virtual distance challenge for marathon season in Japan. Choose 5K, 10K, 21K or 50K and reach it from March 1 to 14, 2027.';

const DETAILS = `
## Every Stride in Bloom

On March 7, 2027 the Tokyo Marathon holds its 20th edition. [Read about the anniversary](${AWARENESS_SOURCE_URL}).

Sakura Strides 2027 is HelloRun's own nod to Japan's running culture: a 14-day virtual challenge where you set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event, not the Tokyo Marathon, and is not affiliated with or endorsed by its organisers. Joining does not enter you in any race in Japan, and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **March 14, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **March 1 to March 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **March 28, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for March Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this the Tokyo Marathon?** No. It is a separate HelloRun virtual challenge.

**Do I need to be in Japan?** No. Your own neighbourhood or a treadmill is fine.

**Do I have to finish in one activity?** No. Your approved activities add up.

**Can I walk the whole distance?** Yes.

**Does it cost anything?** No. Registration is free.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Stay on permitted paths and follow local traffic and weather advisories.
`.trim();

const PAYLOAD_EDITION = Object.freeze({
  ...EDITION,
  tagline: TAGLINE,
  description: DESCRIPTION,
  details: DETAILS,
  metaDescription: 'Free virtual run or walk, March 1 to 14, 2027. No travel needed. Choose 5K, 10K, 21K or 50K and earn a digital badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'sakura-strides'
});

const buildSakuraStridesPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildSakuraStridesPayload
};
