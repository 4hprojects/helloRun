const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Explore More Run 2027: a free virtual distance challenge around Global Tourism Resilience
 * Day (February 17). An independent HelloRun event with no official affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window, not the length of the observance.
 */

const TITLE = 'Explore More Run 2027';
const SLUG = 'explore-more-run-2027';
const TAGLINE = 'Go Further, Travel Kindly.';
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://www.thenationalnews.com/travel/2023/02/09/un-declares-february-17-as-annual-global-tourism-resilience-day';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-02-11T00:00:00+08:00'),
  activityEndAt: new Date('2027-02-17T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-02-17T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-03-03T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, exploring with care for places and people.',
  footerText: 'Explore more, leave less behind. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free 7-day virtual distance challenge around Global Tourism Resilience Day. Choose 5K, 10K or 21K and explore your own surroundings from February 11 to 17, 2027.';

const DETAILS = `
## Explore More

February 17 is Global Tourism Resilience Day, proclaimed by the United Nations General Assembly. It draws attention to the need for tourism that can withstand and recover from disruption, which matters to the many communities that depend on visitors. [Read about the day](${AWARENESS_SOURCE_URL}).

Explore More Run 2027 is HelloRun's own way to mark it: a 7-day virtual challenge where you set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event and is not affiliated with or endorsed by the United Nations or any tourism body. Joining is free and no travel is needed.

You might use the week to try a new route near home, visit a park or heritage site that is open to you, or support a local business along the way. Respect the places you pass and take your litter with you. None of this is required.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **February 17, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **February 11 to February 17, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **March 3, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for Run with Love 2027, February Active Quest 2027 or the 2027K HelloRun Challenge, select all of those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I need to travel to join?** No. Your own neighbourhood or a treadmill is fine.

**Is this a race on a set course?** No. Move anywhere, on your own schedule.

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
  metaDescription: 'Explore more with a free virtual run or walk, February 11 to 17, 2027. No travel needed. Choose 5K, 10K or 21K and earn a digital badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'explore-more-run'
});

const buildExploreMoreRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildExploreMoreRunPayload
};
