const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Summit Challenge 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Summit Challenge 2027";
const SLUG = 'summit-challenge-2027';
const TAGLINE = "Your Summit, Your Distance.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 50]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Mountain_Day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-12-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-12-14T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-12-14T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-12-28T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for International Mountain Day.",
  footerText: "Your summit, your distance. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual distance challenge for International Mountain Day. Choose 5K, 10K, 21K or 50K, December 1 to 14, 2027. No climbing needed.";

const DETAILS = `
## Your Summit, Your Distance

International Mountain Day is observed every **December 11**. The United Nations General Assembly designated it in 2003 to encourage sustainable development in mountains. [Read about the day](https://en.wikipedia.org/wiki/Mountain_Day).

Use the two weeks to learn about mountain ecosystems and the communities that live among them. Where you do visit mountain areas, stay on permitted trails, follow local rules and take your litter home.

**No climbing is needed.** This is a distance challenge with no elevation requirement. A flat road, a track or a treadmill counts the same. Do not go onto terrain that is unsafe for you to finish.

Summit Challenge 2027 is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the United Nations or any mountaineering organization. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **December 14, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 50K.
3. Complete eligible activities from **December 1 to December 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **December 28, 2027 at 11:59 PM Asia/Manila**.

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

**Do I have to climb a mountain?** No. There is no elevation requirement.

**Do I need to cover the distance in one go?** No. It adds up across the 14 days.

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
  metaDescription: "Free virtual run for International Mountain Day, December 1 to 14, 2027. 5K to 50K on any safe route, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'summit-challenge'
});

const buildSummitChallengePayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildSummitChallengePayload
};
