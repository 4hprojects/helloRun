const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Miles Against Hunger 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Miles Against Hunger 2027";
const SLUG = 'miles-against-hunger-2027';
const TAGLINE = "Every Plate Matters.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.fao.org/world-food-day/en';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-10-10T00:00:00+08:00'),
  activityEndAt: new Date('2027-10-16T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-10-16T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-10-30T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for World Food Day.",
  footerText: "Every plate matters. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 7-day virtual awareness challenge for World Food Day. Choose 5K, 10K or 21K, October 10 to 16, 2027. Not a fundraiser.";

const DETAILS = `
## Every Plate Matters

World Food Day is marked on **October 16**. The Food and Agriculture Organization of the United Nations says its events promote worldwide awareness of hunger. [Read about the day](https://www.fao.org/world-food-day/en).

Use the week to think about where food comes from and who does not have enough of it. You might cook with what you already have, waste a little less, thank a farmer or vendor, or support a group you know and trust on your own.

**This is an awareness challenge, not a fundraiser.** Registration is free, HelloRun collects no donations for this event and your kilometres are not converted into meals or money.

Miles Against Hunger 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the Food and Agriculture Organization or the United Nations. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **October 16, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **October 10 to October 16, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **October 30, 2027 at 11:59 PM Asia/Manila**.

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

**Does my distance donate food or money?** No. There is no donation or sponsorship attached to this event.

**Should I fast or skip meals?** No. Eat and drink properly before and after activity.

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
  metaDescription: "Free virtual run or walk for World Food Day, October 10 to 16, 2027. 5K, 10K or 21K with a badge and certificate. Not a fundraiser.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'miles-against-hunger'
});

const buildMilesAgainstHungerPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildMilesAgainstHungerPayload
};
