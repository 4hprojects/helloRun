const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Asia in Motion 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Asia in Motion 2027";
const SLUG = 'asia-in-motion-2027';
const TAGLINE = "Many Roads, One Region.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.asianathletics.com/calendar?status=all&type=asian&year=2027';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-05-28T00:00:00+08:00'),
  activityEndAt: new Date('2027-06-02T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-06-02T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-06-16T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, moving with runners across Asia.",
  footerText: "Many roads, one region. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 6-day virtual distance challenge alongside the 2027 Asian Athletics Championships. Choose 5K, 10K or 21K, May 28 to June 2, 2027.";

const DETAILS = `
## Many Roads, One Region

The 27th Asian Athletics Championships are scheduled for May 28 to June 2, 2027 in Xiamen, China. [See the Asian Athletics calendar](https://www.asianathletics.com/calendar?status=all&type=asian&year=2027).

Mark those days with your own distance, wherever you are. Cheer for athletes from across the region, and run or walk a route you enjoy.

Asia in Motion 2027 is HelloRun's own 6-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the championships or Asian Athletics. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **June 2, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **May 28 to June 2, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **June 16, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for May Active Quest 2027, the June 2027 Active Quest or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this the official championships?** No. It is a HelloRun virtual challenge held on the same dates.

**Do I need to travel to Xiamen?** No. You run or walk wherever you are.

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
  metaDescription: "Free virtual run or walk, May 28 to June 2, 2027. Choose 5K, 10K or 21K and earn a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'asia-in-motion'
});

const buildAsiaInMotionPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildAsiaInMotionPayload
};
