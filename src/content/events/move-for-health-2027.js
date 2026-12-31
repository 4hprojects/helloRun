const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Move for Health 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Move for Health 2027";
const SLUG = 'move-for-health-2027';
const TAGLINE = "Your Pace, Your Step.";
const DISTANCES_KM = Object.freeze([3, 5, 10]);
const AWARENESS_SOURCE_URL = 'https://www.who.int/campaigns/world-diabetes-day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-11-08T00:00:00+08:00'),
  activityEndAt: new Date('2027-11-14T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-11-14T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-11-28T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for World Diabetes Day.",
  footerText: "Your pace, your step. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual distance challenge for World Diabetes Day. Choose 3K, 5K or 10K, November 8 to 14, 2027, at your own pace.";

const DETAILS = `
## Your Pace, Your Step

World Diabetes Day is on **November 14**. The World Health Organization says it was established in 1991 by the International Diabetes Federation with support from WHO, in response to growing concerns about the health and economic threat posed by diabetes. [Read about the day](https://www.who.int/campaigns/world-diabetes-day).

Use the week to learn a little about diabetes and to move in a way that suits you. Walk with a relative, a neighbour or a colleague if you like.

**Nothing here is medical advice.** The distances are optional goals, not an exercise prescription, and joining does not prevent or treat any condition. If you have diabetes or another health concern, ask a health professional what activity is right for you.

Move for Health 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the World Health Organization or the International Diabetes Federation. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **November 14, 2027 at 11:59 PM Asia/Manila** and choose 3K, 5K or 10K.
3. Complete eligible activities from **November 8 to November 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **November 28, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for November Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to run?** No. Walking counts, at any pace.

**Do I need to share health information?** No. Never add health readings or medical details to an activity proof.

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
  metaDescription: "Free virtual walk or run for World Diabetes Day, November 8 to 14, 2027. 3K, 5K or 10K at your pace, with a badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'move-for-health'
});

const buildMoveForHealthPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildMoveForHealthPayload
};
