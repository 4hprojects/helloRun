const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Baguio Heritage Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Baguio Heritage Run 2027";
const SLUG = 'baguio-heritage-run-2027';
const TAGLINE = "Among the Pines, Across the Years.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Baguio';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-09-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-09-07T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-09-07T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-09-21T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for Baguio Charter Day.",
  footerText: "Among the pines, across the years. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for Baguio Charter Day. Choose 5K, 10K or 21K, September 1 to 7, 2027.";

const DETAILS = `
## Among the Pines

Baguio became a chartered city on **September 1, 1909**, so September 1, 2027 marks 118 years. [Read about Baguio](https://en.wikipedia.org/wiki/Baguio).

Celebrate the city's heritage with your own distance. Recall a park you know, an old street, a pine-lined road or a family trip up the mountains. You do not have to be in Baguio: your own neighbourhood, a track or a treadmill counts.

Baguio Heritage Run 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the City Government of Baguio or its anniversary programme. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **September 7, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **September 1 to September 7, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **September 21, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for September Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to run in Baguio?** No. Join from anywhere.

**I will be in Baguio. Anything to keep in mind?** Use safe public routes, obey traffic rules, respect heritage places and take your litter with you.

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
  metaDescription: "Free virtual run or walk for Baguio Charter Day, September 1 to 7, 2027. 5K, 10K or 21K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'baguio-heritage-run'
});

const buildBaguioHeritageRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildBaguioHeritageRunPayload
};
