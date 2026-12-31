const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Midnight Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Midnight Run 2027";
const SLUG = 'midnight-run-2027';
const TAGLINE = "Moonlit Miles, Any Time of Day.";
const DISTANCES_KM = Object.freeze([3, 5, 10]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Halloween';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-10-25T00:00:00+08:00'),
  activityEndAt: new Date('2027-10-31T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-10-31T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-11-14T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified in the Halloween week challenge.",
  footerText: "Moonlit miles, any time of day. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day Halloween-themed virtual distance challenge. Choose 3K, 5K or 10K, October 25 to 31, 2027. No night running needed.";

const DETAILS = `
## Moonlit Miles

Halloween is celebrated on **October 31**. [Read about Halloween](https://en.wikipedia.org/wiki/Halloween).

Have some fun with the week before it: pick a distance, wear something playful if you like, and collect your miles. **You do not have to run at midnight or in the dark.** Morning, noon, a track or a treadmill all count the same.

If you do go out after sunset, stay on well-lit and familiar routes, wear something reflective, go with a companion where you can, keep your face and eyes uncovered and watch for traffic.

Midnight Run 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with any organisation or celebration. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **October 31, 2027 at 11:59 PM Asia/Manila** and choose 3K, 5K or 10K.
3. Complete eligible activities from **October 25 to October 31, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **November 14, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for October Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to run at night?** No. Any time of day counts.

**Do I need a costume?** No. It is optional. Never wear anything that blocks your view or trips you.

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
  metaDescription: "Free Halloween virtual run or walk, October 25 to 31, 2027. 3K, 5K or 10K at any time of day, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'midnight-run'
});

const buildMidnightRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildMidnightRunPayload
};
