const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * 72727 Run: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "72727 Run";
const SLUG = '72727-run-2027';
const TAGLINE = "Same Forwards and Back.";
const DISTANCES_KM = Object.freeze([3, 5, 7.27]);
const AWARENESS_SOURCE_URL = 'https://hellorun.online/events/72727-run-2027';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-07-27T00:00:00+08:00'),
  activityEndAt: new Date('2027-07-27T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-07-27T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-08-10T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified on 7/27/27.",
  footerText: "Same forwards and back. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free one-day virtual run for 7/27/27, a date that reads 72727 both ways. Choose 3K, 5K or 7.27K on July 27, 2027.";

const DETAILS = `
## Same Forwards and Back

Write July 27, 2027 as 7/27/27 and drop the slashes: 72727 reads the same forwards and backwards. It is just a playful date, not an official holiday.

Have one day of fun with it. Run or walk 3 km, 5 km or 7.27 km, in one go or in parts through the day.

72727 Run is HelloRun's own 1-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **July 27, 2027 at 11:59 PM Asia/Manila** and choose 3K, 5K or 7.27K.
3. Complete eligible activities on **July 27, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **August 10, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for Run Together 2027, July Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is July 27, 2027 a holiday?** This event does not claim one. The date is simply a palindrome when written 72727.

**Can I split my distance?** Yes. Activities of at least 1 km on July 27 add up.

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
  metaDescription: "Free one-day virtual run or walk on July 27, 2027. Choose 3K, 5K or 7.27K and earn a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: '72727-run'
});

const buildPalindrome72727Payload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildPalindrome72727Payload
};
