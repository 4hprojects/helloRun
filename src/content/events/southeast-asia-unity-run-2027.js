const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Southeast Asia Unity Run: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Southeast Asia Unity Run";
const SLUG = 'southeast-asia-unity-run-2027';
const TAGLINE = "Many Trails, One Region.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://olympics.com.my/seagf-executive-committee-approves-473-events-for-the-34th-games-malaysia-2027/';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-09-18T00:00:00+08:00'),
  activityEndAt: new Date('2027-09-29T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-09-29T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-10-13T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified celebrating Southeast Asian sportsmanship.",
  footerText: "Many trails, one region. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 12-day virtual distance challenge that celebrates sportsmanship in Southeast Asia. Choose 5K, 10K, 21K or 50K, September 18 to 29, 2027.";

const DETAILS = `
## Many Trails, One Region

The 34th SEA Games, hosted by Malaysia, are scheduled for September 18 to 29, 2027. [Read the announcement](https://olympics.com.my/seagf-executive-committee-approves-473-events-for-the-34th-games-malaysia-2027/).

Those dates inspired this challenge. Cheer for the athletes of the region, then cover your own distance: a way to share in the sportsmanship, fair effort and encouragement that sport brings. You can join from anywhere.

Southeast Asia Unity Run is HelloRun's own 12-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the SEA Games, its federation or its organisers. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **September 29, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **September 18 to September 29, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **October 13, 2027 at 11:59 PM Asia/Manila**.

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

**Do I have to live in Southeast Asia?** No. Anyone can join.

**Do I need to run 50 km at once?** No. Build the distance over the 12 days.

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
  metaDescription: "Free virtual run or walk celebrating Southeast Asian sportsmanship, September 18 to 29, 2027. 5K to 50K, digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'southeast-asia-unity-run'
});

const buildSoutheastAsiaUnityRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildSoutheastAsiaUnityRunPayload
};
