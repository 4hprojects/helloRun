const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Movement for All 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Movement for All 2027";
const SLUG = 'movement-for-all-2027';
const TAGLINE = "Move Your Way.";
const DISTANCES_KM = Object.freeze([1, 3, 5]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/International_Day_of_Persons_with_Disabilities';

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
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified for the International Day of Persons with Disabilities.",
  footerText: "Move your way. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual challenge for the International Day of Persons with Disabilities. Choose 1K, 3K or 5K, December 1 to 14, 2027.";

const DETAILS = `
## Move Your Way

The International Day of Persons with Disabilities is observed every **December 3**, and the United Nations has promoted it since 1992. It aims to build understanding of disability issues and support for the dignity, rights and well-being of persons with disabilities. [Read about the day](https://en.wikipedia.org/wiki/International_Day_of_Persons_with_Disabilities).

Choose a short goal and reach it in the way that works for you, over two weeks. **Wheelchair distance counts.** HelloRun does not have a separate wheelchair activity type yet, so choose "Walk" when you submit it.

There is no ranking or category by disability, and you are never asked to share anything about your health or disability.

Movement for All 2027 is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the United Nations or any disability organization. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **December 14, 2027 at 11:59 PM Asia/Manila** and choose 1K, 3K or 5K.
3. Complete eligible activities from **December 1 to December 14, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **December 28, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count, and so does wheelchair distance (choose "Walk" when submitting). Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for December Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Does wheelchair distance count?** Yes. Choose "Walk" when you submit it.

**Do I need to say whether I have a disability?** No. Anyone may join, and no health or disability details are asked for.

**Do I have to finish quickly?** No. You have 14 days and pace does not matter.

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
  metaDescription: "Free virtual challenge for the International Day of Persons with Disabilities, December 1 to 14, 2027. 1K, 3K or 5K, your way.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'movement-for-all'
});

const buildMovementForAllPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildMovementForAllPayload
};
