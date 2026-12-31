const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Katipunan Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Katipunan Run 2027";
const SLUG = 'katipunan-run-2027';
const TAGLINE = "Every Step Remembers.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Bonifacio_Day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-11-24T00:00:00+08:00'),
  activityEndAt: new Date('2027-11-30T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-11-30T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-12-14T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for Bonifacio Day.",
  footerText: "Every step remembers. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for Bonifacio Day. Choose 5K, 10K or 21K, November 24 to 30, 2027, at your own pace.";

const DETAILS = `
## Every Step Remembers

Bonifacio Day is celebrated every **November 30**, the birth anniversary of Andres Bonifacio, one of the national heroes of the Philippines. He was a founder and eventual Supremo of the Katipunan, the secret society that triggered the Philippine Revolution of 1896. [Read about Bonifacio Day](https://en.wikipedia.org/wiki/Bonifacio_Day).

The Katipunan was formed in 1892. [Read about the Katipunan](https://en.wikipedia.org/wiki/Katipunan).

Use the week to read a little about Bonifacio and to cover your distance in a way that suits you. Walk, jog or run on any safe route or treadmill.

Katipunan Run 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no affiliation with any government agency or official commemoration. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **November 30, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **November 24 to November 30, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **December 14, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for November Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this an official Bonifacio Day ceremony?** No. It is an independent HelloRun challenge held in the same week.

**Do I have to run the distance in one go?** No. It can be added up across the seven days.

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
  metaDescription: "Free virtual run for Bonifacio Day, November 24 to 30, 2027. 5K, 10K or 21K at your pace, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'katipunan-run'
});

const buildKatipunanPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildKatipunanPayload
};
