const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Miles for Learning 2027: a free virtual distance challenge for the International Day of
 * Education (January 24). An independent HelloRun event with no official affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window, not the length of the observance.
 */

const TITLE = 'Miles for Learning 2027';
const SLUG = 'miles-for-learning-2027';
const TAGLINE = 'Every Step Opens a Page.';
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.unesco.org/en/days/education';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-01-18T00:00:00+08:00'),
  activityEndAt: new Date('2027-01-24T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-01-24T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-02-07T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, for the International Day of Education.',
  footerText: 'Education is a human right. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free 7-day virtual distance challenge marking the International Day of Education. Choose 5K, 10K or 21K, move from January 18 to 24, 2027 and earn a digital finisher badge and certificate.';

const DETAILS = `
## Miles for Learning

The United Nations General Assembly proclaimed January 24 as the International Day of Education. Education is a human right. It supports learning throughout life and helps build peace and development. [Read about the day on UNESCO](${AWARENESS_SOURCE_URL}).

Miles for Learning 2027 is HelloRun's own way to mark it: a 7-day virtual challenge where you set a distance and reach it at your own pace. It is an independent HelloRun event and is not affiliated with or endorsed by the United Nations or UNESCO. Joining is free and no donation is collected.

You might use the week to think about who helped you learn, read something new after a walk, or invite a classmate or colleague to move with you. None of this is required.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **January 24, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **January 18 to January 24, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **February 7, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for January Active Quest 2027 or the 2027K HelloRun Challenge, select all of those registrations when you submit an activity. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this a race on a set course?** No. Move anywhere, on your own schedule.

**Do I have to finish in one activity?** No. Your approved activities add up.

**Can I walk the whole distance?** Yes.

**Does it cost anything?** No. Registration is free.

**Is 21K expected of me?** No. Choose the distance that fits you. 5K is a good place to start.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Follow local traffic and weather advisories.
`.trim();

const PAYLOAD_EDITION = Object.freeze({
  ...EDITION,
  tagline: TAGLINE,
  description: DESCRIPTION,
  details: DETAILS,
  metaDescription: 'Mark the International Day of Education with a free virtual run or walk, January 18 to 24, 2027. Choose 5K, 10K or 21K and earn a badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'miles-for-learning'
});

const buildMilesForLearningPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE,
  SLUG,
  TAGLINE,
  DISTANCES_KM,
  EDITION,
  CERTIFICATE_COPY,
  AWARENESS_SOURCE_URL,
  buildMilesForLearningPayload
};
