const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * World Strides Challenge: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "World Strides Challenge";
const SLUG = 'world-strides-challenge-2027';
const TAGLINE = "Every Road, One Run.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://www.worldathletics.org/en/competitions/world-athletics-road-running-championships/world-athletics-road-running-championships-yangzhou-2027-7138986';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-03-15T00:00:00+08:00'),
  activityEndAt: new Date('2027-03-28T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-03-28T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-04-11T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, on your own road.",
  footerText: "Every road, one run. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual distance challenge for road running. Choose 5K, 10K, 21K or 50K and reach it from March 15 to 28, 2027, wherever you are.";

const DETAILS = `
## Every Road, One Run

On March 28, 2027 the World Athletics Road Running Championships take place in Yangzhou, China, with elite races and a mass half marathon. [Read about the championships](https://www.worldathletics.org/en/competitions/world-athletics-road-running-championships/world-athletics-road-running-championships-yangzhou-2027-7138986).

World Strides Challenge is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event, not part of the championships, and is not affiliated with or endorsed by World Athletics or the organisers. Joining does not enter you in any race in China. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **March 28, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **March 15 to March 28, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **April 11, 2027 at 11:59 PM Asia/Manila**.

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

**Is this the championship race?** No. It is a separate HelloRun virtual challenge.

**Do I need to be in China?** No. Your own neighbourhood or a treadmill is fine.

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
  metaDescription: "Free virtual run or walk, March 15 to 28, 2027. No travel needed. Choose 5K, 10K, 21K or 50K and earn a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'world-strides-challenge'
});

const buildWorldStridesPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildWorldStridesPayload
};
