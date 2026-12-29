const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Lunar Run 2027: a free virtual distance challenge around Chinese New Year (February 6,
 * 2027). An independent HelloRun event with no official affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window, not the length of the celebration.
 */

const TITLE = 'Lunar Run 2027';
const SLUG = 'lunar-run-2027';
const TAGLINE = 'Light Up a New Beginning.';
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Chinese_New_Year';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-02-01T00:00:00+08:00'),
  activityEndAt: new Date('2027-02-07T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-02-07T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-02-21T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, welcoming the Lunar New Year.',
  footerText: 'A new year, a new beginning. Scan the QR code to verify this achievement.'
});

const DESCRIPTION = 'A free 7-day virtual distance challenge around Chinese New Year. Choose 5K, 10K or 21K, move from February 1 to 7, 2027 and earn a digital finisher badge and certificate.';

const DETAILS = `
## Lunar Run

Chinese New Year falls on February 6, 2027 and begins the Year of the Goat. Also called Lunar New Year or the Spring Festival, it is a time of renewal and family gathering. Communities across Asia and around the world celebrate the new year in their own ways, including related celebrations such as Tết in Vietnam and Seollal in Korea. [Read more about Chinese New Year](${AWARENESS_SOURCE_URL}).

Lunar Run 2027 is HelloRun's own way to mark the season: a 7-day virtual challenge where you set a distance and reach it at your own pace. It is an independent HelloRun event and is not affiliated with or endorsed by any government, cultural organisation or festival. Joining is free.

You might use the week for a walk with family after a shared meal, a fresh start on a habit, or a new route. None of this is required.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **February 7, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **February 1 to February 7, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **February 21, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for February Active Quest 2027 or the 2027K HelloRun Challenge, select all of those registrations when you submit an activity. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Is this a race on a set course?** No. Move anywhere, on your own schedule.

**Do I have to finish in one activity?** No. Your approved activities add up.

**Can I walk the whole distance?** Yes.

**Does it cost anything?** No. Registration is free.

**Do I need to celebrate Lunar New Year to join?** No. Everyone is welcome.

## Stay safe

Choose a distance that fits your current fitness, rest when you need to, stay hydrated and stop if you feel pain or dizziness. Follow local traffic and weather advisories.
`.trim();

const PAYLOAD_EDITION = Object.freeze({
  ...EDITION,
  tagline: TAGLINE,
  description: DESCRIPTION,
  details: DETAILS,
  metaDescription: 'Welcome the Lunar New Year with a free virtual run or walk, February 1 to 7, 2027. Choose 5K, 10K or 21K and earn a digital badge and certificate.',
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'lunar-run'
});

const buildLunarRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildLunarRunPayload
};
