const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Next Generation Run: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Next Generation Run";
const SLUG = 'next-generation-run-2027';
const TAGLINE = "The Next Lap Starts Here.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.asianathletics.com/calendar?status=all&type=asian&year=2027';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-04-08T00:00:00+08:00'),
  activityEndAt: new Date('2027-04-11T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-04-11T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-04-25T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, for the next lap.",
  footerText: "The next lap starts here. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 4-day virtual distance challenge for youth athletics. Choose 5K, 10K or 21K and reach it from April 8 to 11, 2027, wherever you are.";

const DETAILS = `
## The Next Lap Starts Here

From April 8 to 11, 2027, the Philippines hosts the 7th Asian U18 Athletics Championships in New Clark City. [See the Asian Athletics calendar](https://www.asianathletics.com/calendar?status=all&type=asian&year=2027).

Next Generation Run is HelloRun's own 4-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event, not part of the championships, and is not affiliated with or endorsed by Asian Athletics or the organisers. It does not enter you in any competition. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **April 11, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **April 8 to April 11, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **April 25, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for Valor Run 2027, April Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this the championship?** No. It is a separate HelloRun virtual challenge.

**Who can join?** Anyone who meets HelloRun's existing account and age rules.

**Do I need to go to New Clark City?** No. Your own neighbourhood or a treadmill is fine.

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
  metaDescription: "Free virtual run or walk, April 8 to 11, 2027. No travel needed. Choose 5K, 10K or 21K and earn a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'next-generation-run'
});

const buildNextGenerationRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildNextGenerationRunPayload
};
