const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Run for the Mind 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Run for the Mind 2027";
const SLUG = 'run-for-the-mind-2027';
const TAGLINE = "Move Gently. Talk Openly.";
const DISTANCES_KM = Object.freeze([3, 5, 10]);
const AWARENESS_SOURCE_URL = 'https://www.who.int/campaigns/world-mental-health-day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-10-04T00:00:00+08:00'),
  activityEndAt: new Date('2027-10-10T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-10-10T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-10-24T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for World Mental Health Day.",
  footerText: "Move gently, talk openly. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for World Mental Health Day. Choose 3K, 5K or 10K, October 4 to 10, 2027, at any pace.";

const DETAILS = `
## Move Gently, Talk Openly

World Mental Health Day is on **October 10**. The World Health Organization says its overall objective is to raise awareness of mental health issues around the world and to mobilize efforts in support of mental health. [Read about the day](https://www.who.int/campaigns/world-mental-health-day).

Use the week to make a little time for yourself, check in on someone and speak about mental health without judgment. Walk, jog or run at whatever pace suits you, and rest when you need to.

Exercise is not a treatment or a substitute for professional care. If you are struggling, talk to a qualified health professional or someone you trust. If you or someone else is in immediate danger, contact your local emergency services.

Run for the Mind 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the World Health Organization. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **October 10, 2027 at 11:59 PM Asia/Manila** and choose 3K, 5K or 10K.
3. Complete eligible activities from **October 4 to October 10, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **October 24, 2027 at 11:59 PM Asia/Manila**.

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

**Do I have to be fast or fit?** No. Short, slow walks count, and rest days are fine.

**Do I need to share anything about my mental health?** No. Never add health details to an activity proof.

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
  metaDescription: "Free virtual walk or run for World Mental Health Day, October 4 to 10, 2027. 3K, 5K or 10K at any pace, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'run-for-the-mind'
});

const buildRunForTheMindPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildRunForTheMindPayload
};
