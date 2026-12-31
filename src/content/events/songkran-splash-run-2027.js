const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Songkran Splash Run 2027: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * No 2027 festival schedule was found, so the dates are HelloRun's own (owner decision,
 * December 31, 2026), in Asia/Manila.
 */

const TITLE = "Songkran Splash Run 2027";
const SLUG = 'songkran-splash-run-2027';
const TAGLINE = "Renew Every Step.";
const DISTANCES_KM = Object.freeze([5, 10, 21]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Songkran_(Thailand)';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-04-10T00:00:00+08:00'),
  activityEndAt: new Date('2027-04-16T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-04-16T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-04-30T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, with a fresh start in every step.",
  footerText: "Renew every step. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free virtual distance challenge for the season of Songkran, Thailand's traditional New Year. Choose 5K, 10K or 21K and move from wherever you are.";

const DETAILS = `
## Renew Every Step

Songkran is Thailand's traditional New Year, celebrated every year in mid-April. Water is part of how many people mark a fresh start. [Read about Songkran](https://en.wikipedia.org/wiki/Songkran_(Thailand)).

The dates below are HelloRun's own challenge dates, set around mid-April. They are not an official festival schedule.

Songkran Splash Run 2027 is HelloRun's own 7-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event and is not affiliated with or endorsed by any government, tourism body or festival organiser. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **April 16, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K or 21K.
3. Complete eligible activities from **April 10 to April 16, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **April 30, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for Run for the Planet 2027, April Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I need to be in Thailand?** No. Your own neighbourhood or a treadmill is fine.

**Are these the official Songkran dates?** No. They are HelloRun's own challenge dates.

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
  metaDescription: "Free virtual run or walk for the Songkran season. No travel needed. Choose 5K, 10K or 21K and earn a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'songkran-splash-run'
});

const buildSongkranSplashRunPayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

const buildSongkranSplashRunDraft = (input) => ({
  ...buildSongkranSplashRunPayload(input),
  status: 'draft',
  approvedAt: null,
  approvedBy: null,
  approvalSource: '',
  submittedForReviewAt: null,
  excludeFromSitemap: true
});

module.exports = {
  buildSongkranSplashRunDraft, TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildSongkranSplashRunPayload
};
