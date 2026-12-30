const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Asia Virtual Relay 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Asia Virtual Relay 2027";
const SLUG = 'asia-virtual-relay-2027';
const TAGLINE = "One Leg at a Time.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.asianathletics.com/calendar?status=all&type=asian&year=2027';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-08-12T00:00:00+08:00'),
  activityEndAt: new Date('2027-08-13T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-08-13T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-08-27T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified in a relay-inspired challenge.",
  footerText: "One leg at a time. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free two-day, relay-inspired virtual distance challenge. Choose 5K, 10K or 21K and build it leg by leg, August 12 to 13, 2027.";

const DETAILS = `
## One Leg at a Time

The 3rd Asian Relays Championships are scheduled for August 12 to 13, 2027, in Chandigarh, India. [See the Asian Athletics calendar](https://www.asianathletics.com/calendar?status=all&type=asian&year=2027).

Those dates inspired this challenge. Treat each activity as one leg and pass the effort on to your next one. **This is an individual challenge:** there are no teams, shared totals or team results. Friends can each register and cover their own distance.

Asia Virtual Relay 2027 is HelloRun's own 2-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with Asian Athletics or the championships. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **August 13, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **August 12 to August 13, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **August 27, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for August Active Quest 2027, the ASEAN60 Unity Challenge or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this a team relay?** No. Each runner registers and finishes their own distance. HelloRun does not combine distances or rank teams.

**Do I have to live in Asia?** No. Anyone can join.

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
  metaDescription: "Free relay-inspired virtual run or walk, August 12 to 13, 2027. 5K, 10K or 21K, logged leg by leg, with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'asia-virtual-relay'
});

const buildAsiaVirtualRelayPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildAsiaVirtualRelayPayload
};
