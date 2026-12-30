const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Global Endurance Challenge: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Global Endurance Challenge";
const SLUG = 'global-endurance-challenge-2027';
const TAGLINE = "Keep Going, Wherever You Are.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/about-event';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-09-10T00:00:00+08:00'),
  activityEndAt: new Date('2027-09-19T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-09-19T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-10-03T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified in an endurance challenge.",
  footerText: "Keep going, wherever you are. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 10-day virtual distance challenge that celebrates endurance. Choose 5K, 10K or 21K, September 10 to 19, 2027.";

const DETAILS = `
## Keep Going

The World Athletics Championships are scheduled for September 10 to 19, 2027, in Beijing. [Read about the championships](https://www.worldathletics.org/en/competitions/world-athletics-championships/world-athletics-championships-beijing-2027-7216591/about-event).

Those ten days inspired this challenge. Endurance is not only for championship athletes: it is the walk you take when you are tired of sitting, and the next session after a slow one. Set your distance and build it at a steady pace.

Global Endurance Challenge is HelloRun's own 10-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with World Athletics or the championships. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **September 19, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **September 10 to September 19, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **October 3, 2027 at 11:59 PM Asia/Manila**.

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

**Do I need to be an experienced runner?** No. Choose the distance that fits you and walk if you like.

**Do I have to finish 21K in one go?** No. Build it over the ten days.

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
  metaDescription: "Free virtual endurance run or walk, September 10 to 19, 2027. 5K, 10K or 21K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'global-endurance-challenge'
});

const buildGlobalEnduranceChallengePayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildGlobalEnduranceChallengePayload
};
