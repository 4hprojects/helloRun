const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Run with Love 2027: a free virtual distance challenge around Valentine's Day (February 14).
 * An independent HelloRun event. Anyone can join; it is not only for couples.
 *
 * Dates are Asia/Manila. They are HelloRun's event window, not the length of the occasion.
 */

const TITLE = 'Run with Love 2027';
const SLUG = 'run-with-love-2027';
const TAGLINE = 'Every Kilometre Shows You Care.';
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Valentine%27s_Day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-02-08T00:00:00+08:00'),
  activityEndAt: new Date('2027-02-14T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-02-14T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-02-28T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, moving with care for self and others.',
  footerText: 'Share the love. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free 7-day virtual distance challenge around Valentine\'s Day, for friends, families, couples and solo runners. Choose 5K, 10K or 21K and move from February 8 to 14, 2027.';

const DETAILS = `
## Run with Love

Valentine's Day falls on February 14 and celebrates love and affection. HelloRun invites you to use it to show care for friends, family, your community and yourself. [Read more about Valentine's Day](${AWARENESS_SOURCE_URL}).

Run with Love 2027 is HelloRun's own way to mark it: a 7-day virtual challenge where you set a distance and reach it at your own pace. You do not need a partner. It is an independent HelloRun event and joining is free.

You might use the week to walk with a friend, check on a neighbour on the way, or give yourself some time outdoors. None of this is required.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **February 14, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **February 8 to February 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **February 28, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

If you move with someone else, each person registers and submits their own activities.

## Joining other challenges too

If you are also registered for February Active Quest 2027 or the 2027K HelloRun Challenge, select all of those registrations when you submit an activity. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I need to join as a couple?** No. Join on your own or alongside anyone you like.

**Is this a race on a set course?** No. Move anywhere, on your own schedule.

**Do I have to finish in one activity?** No. Your approved activities add up.

**Can I walk the whole distance?** Yes.

**Does it cost anything?** No. Registration is free.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Follow local traffic and weather advisories.
`.trim();

const PAYLOAD_EDITION = Object.freeze({
  ...EDITION,
  tagline: TAGLINE,
  description: DESCRIPTION,
  details: DETAILS,
  metaDescription: 'Show you care with a free virtual run or walk, February 8 to 14, 2027. No partner needed. Choose 5K, 10K or 21K and earn a digital badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'run-with-love'
});

const buildRunWithLovePayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildRunWithLovePayload
};
