const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Miles for Teachers 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Miles for Teachers 2027";
const SLUG = 'miles-for-teachers-2027';
const TAGLINE = "Every Lesson Leaves a Trail.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.unesco.org/en/days/teachers';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-10-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-10-07T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-10-07T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-10-21T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for World Teachers' Day.",
  footerText: "Every lesson leaves a trail. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for World Teachers' Day. Choose 5K, 10K or 21K, October 1 to 7, 2027.";

const DETAILS = `
## Miles for Teachers

World Teachers' Day is held every year on **October 5**. UNESCO says it marks the anniversary of the adoption of the 1966 ILO/UNESCO Recommendation concerning the Status of Teachers. [Read about the day](https://www.unesco.org/en/days/teachers).

Dedicate your distance to a teacher who made a difference for you: in a classroom, a gym, a workshop or at home. Then tell them, if you can.

Miles for Teachers 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with UNESCO, the ILO or any school or education agency. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **October 7, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **October 1 to October 7, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **October 21, 2027 at 11:59 PM Asia/Manila**.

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

**Do I have to be a teacher?** No. Anyone can join, teachers included.

**Does joining send money to teachers or schools?** No. This is a free recognition event, not a fundraiser.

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
  metaDescription: "Free virtual run or walk for World Teachers' Day, October 1 to 7, 2027. 5K, 10K or 21K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'miles-for-teachers'
});

const buildMilesForTeachersPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildMilesForTeachersPayload
};
