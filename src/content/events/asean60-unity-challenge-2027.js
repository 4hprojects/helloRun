const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * ASEAN60 Unity Challenge: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "ASEAN60 Unity Challenge";
const SLUG = 'asean60-unity-challenge-2027';
const TAGLINE = "Sixty Years, Side by Side.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 60]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/ASEAN';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-08-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-08-14T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-08-14T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-08-28T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, marking 60 years of ASEAN.",
  footerText: "Sixty years, side by side. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual distance challenge marking ASEAN's 60th anniversary. Choose 5K, 10K, 21K or 60K, August 1 to 14, 2027.";

const DETAILS = `
## Sixty Years, Side by Side

ASEAN was founded on August 8, 1967, so August 8, 2027 marks 60 years. It now has 11 member states. [Read about ASEAN](https://en.wikipedia.org/wiki/ASEAN).

Mark the anniversary with your own distance. The 60 km goal is a nod to the years, built over two weeks; shorter goals count just as much. You can join from anywhere.

ASEAN60 Unity Challenge is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with ASEAN or any government. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **August 14, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 60K.
3. Complete eligible activities from **August 1 to August 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **August 28, 2027 at 11:59 PM Asia/Manila**.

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

**Do I have to live in Southeast Asia?** No. Anyone can join.

**Do I need to run 60 km at once?** No. Build the distance over the 14 days.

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
  metaDescription: "Free virtual run or walk, August 1 to 14, 2027, marking 60 years of ASEAN. 5K to 60K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'asean60-unity-challenge'
});

const buildAsean60UnityChallengePayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildAsean60UnityChallengePayload
};
