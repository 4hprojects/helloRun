const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Final Miles 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Final Miles 2027";
const SLUG = 'final-miles-2027';
const TAGLINE = "Finish Your Year Your Way.";
const DISTANCES_KM = Object.freeze([3, 5, 10]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/New_Year%27s_Eve';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-12-31T00:00:00+08:00'),
  activityEndAt: new Date('2027-12-31T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-12-31T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2028-01-14T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified to close 2027.",
  footerText: "Finish your year your way. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free one-day virtual distance challenge for New Year's Eve. Choose 3K, 5K or 10K on December 31, 2027, at your own pace.";

const DETAILS = `
## Finish Your Year Your Way

New Year's Eve, **December 31**, is the last day of the year. [Read about New Year's Eve](https://en.wikipedia.org/wiki/New_Year%27s_Eve).

Use the day to notice how far you have come this year, however you measure it. Walk, jog or run on any safe route or treadmill, at your own pace.

There is no pressure to exercise on a holiday. If you rest instead, your year still counts. If you are out near midnight or around fireworks, choose a safe place, stay visible and watch for traffic.

Final Miles 2027 is HelloRun's own one-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **December 31, 2027 at 11:59 PM Asia/Manila** and choose 3K, 5K or 10K.
3. Complete eligible activities on **December 31, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **January 14, 2028 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for December Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Can I use an activity from another day?** No. Only activities recorded on December 31, 2027 (Asia/Manila) count.

**Do I need to finish at midnight?** No. Any time that day counts.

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
  metaDescription: "Free one-day virtual run on New Year's Eve, December 31, 2027. 3K, 5K or 10K at your pace, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'final-miles'
});

const buildFinalMilesPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildFinalMilesPayload
};
