const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Christmas Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Christmas Run 2027";
const SLUG = 'christmas-run-2027';
const TAGLINE = "Share the Season in Motion.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Christmas_in_the_Philippines';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-12-12T00:00:00+08:00'),
  activityEndAt: new Date('2027-12-25T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-12-25T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2028-01-08T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for Christmas 2027.",
  footerText: "Share the season in motion. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual distance challenge for the Christmas season. Choose 5K, 10K, 21K or 50K, December 12 to 25, 2027, at your own pace.";

const DETAILS = `
## Share the Season in Motion

Christmas Day is **December 25**. In the Philippines, one of the best known signs of the season is the parol, an ornamental lantern whose most common form is a five-pointed star. [Read about the parol](https://en.wikipedia.org/wiki/Parol).

Use the two weeks to get outside, walk off a gathering or share a route with family and friends. Walk, jog or run on any safe route or treadmill, at your own pace.

Everyone is welcome, whether or not you celebrate Christmas. Rest days are fine, and no goal is worth pushing to unsafe effort.

Christmas Run 2027 is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no affiliation with any church, government agency or other organization. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **December 25, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **December 12 to December 25, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **January 8, 2028 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for December Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to celebrate Christmas to join?** No. Anyone may join.

**Do I need to run on Christmas Day?** No. Your approved activities add up across December 12 to 25.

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
  metaDescription: "Free virtual Christmas run, December 12 to 25, 2027. 5K, 10K, 21K or 50K at your pace, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'christmas-run'
});

const buildChristmasRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildChristmasRunPayload
};
