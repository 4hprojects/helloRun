const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Bayani Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Bayani Run 2027";
const SLUG = 'bayani-run-2027';
const TAGLINE = "Everyday Courage, Every Kilometre.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://lawphil.net/statutes/repacts/ra2007/ra_9492_2007.html';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-08-24T00:00:00+08:00'),
  activityEndAt: new Date('2027-08-30T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-08-30T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-09-13T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for National Heroes Day.",
  footerText: "Everyday courage, every kilometre. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for National Heroes Day. Choose 5K, 10K or 21K, August 24 to 30, 2027.";

const DETAILS = `
## Everyday Courage

In the Philippines, National Heroes Day is a regular holiday observed on the last Monday of August. In 2027 that is **August 30**. [Read Republic Act No. 9492](https://lawphil.net/statutes/repacts/ra2007/ra_9492_2007.html).

Use the week leading up to it to remember the people whose courage and service you admire, well known or not: a teacher, a health worker, a neighbour, a parent. *Bayani* means hero. Dedicate your distance to yours.

Bayani Run 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with any government agency. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **August 30, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **August 24 to August 30, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **September 13, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for August Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to live in the Philippines?** No. Anyone can join.

**Is this the same event as Bayani Run 2026?** No. This is the 2027 edition. Register again; 2026 registrations and distance do not carry over.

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
  metaDescription: "Free virtual run or walk for National Heroes Day, August 24 to 30, 2027. 5K, 10K or 21K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'bayani-run'
});

const buildBayaniRun2027Payload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildBayaniRun2027Payload
};
