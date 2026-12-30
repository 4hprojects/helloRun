const { buildAccumulatedChallengePayload } = require('./accumulated-challenge-payload');

/*
 * Cordillera 40 Challenge: a free virtual distance challenge. An independent HelloRun event with no official
 * affiliation.
 *
 * Dates are Asia/Manila. They are HelloRun's event window.
 */

const TITLE = "Cordillera 40 Challenge";
const SLUG = 'cordillera-40-challenge-2027';
const TAGLINE = "Forty Years, Step by Step.";
const DISTANCES_KM = Object.freeze([5, 10, 21, 40]);
const AWARENESS_SOURCE_URL = 'https://en.wikipedia.org/wiki/Cordillera_Administrative_Region';

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  activityStartAt: new Date('2027-07-02T00:00:00+08:00'),
  activityEndAt: new Date('2027-07-15T23:59:59+08:00'),
  registrationCloseAt: new Date('2027-07-15T23:59:59+08:00'),
  submissionDeadlineAt: new Date('2027-07-29T23:59:59+08:00')
});

const CERTIFICATE_COPY = Object.freeze({
  heading: 'Certificate of Completion',
  bodyText: "Completed the {{goalDistance}} goal at {{eventTitle}} with {{verifiedDistance}} verified, marking 40 years of the Cordillera region.",
  footerText: "Forty years, step by step. Scan the QR code to verify this achievement."
});

const DESCRIPTION = "A free 14-day virtual distance challenge marking 40 years of the Cordillera Administrative Region. Choose 5K, 10K, 21K or 40K, July 2 to 15, 2027.";

const DETAILS = `
## Forty Years, Step by Step

The Cordillera Administrative Region was created on July 15, 1987, by Executive Order 220. July 15, 2027 marks 40 years. [Read about the region](https://en.wikipedia.org/wiki/Cordillera_Administrative_Region).

The region is home to many communities, each with its own identity. Mark the anniversary with respect, one activity at a time. You do not need to be in the highlands: any eligible route or treadmill counts.

Cordillera 40 Challenge is HelloRun's own 14-day virtual challenge: set a distance and reach it at your own pace, wherever you are. It is an independent HelloRun event with no official affiliation with the regional government or any community organisation. Joining is free and no travel is needed.

## How to join

1. Create or sign in to your HelloRun runner account.
2. Register for free by **July 15, 2027 at 11:59 PM Asia/Manila** and choose 5K, 10K, 21K or 40K.
3. Complete eligible activities from **July 2 to July 15, 2027**. Activities inside this period count even if you recorded them before registering.
4. Submit proof of each activity on HelloRun by **July 29, 2027 at 11:59 PM Asia/Manila**.

## What counts

Running, jogging, walking, trail running, hiking and treadmill workouts count. Each activity must be at least 1 km. You may use as many activities as you need to reach your distance.

Each proof must clearly show the activity date, distance, duration and the app or device used. Cycling, swimming, vehicle-assisted distance, and edited, duplicate or another person's activities do not count. Only approved activities add to your total.

## Joining other challenges too

If you are also registered for July Active Quest 2027 or the 2027K HelloRun Challenge, select those registrations when you submit an activity from their dates. Submit it once: each event applies its own rules, and the same screenshot is refused if you upload it again later.

## Finisher rewards

Reach your selected distance with approved activities to earn a digital finisher badge and a digital certificate with a verification code. There is no physical merchandise. Certificates are released after the proof deadline and review.

## Your privacy

The leaderboard is public and shows your first name and last initial.

## Questions

**Do I have to live in the Cordillera?** No. You can join from anywhere.

**Do I need to run 40 km at once?** No. Build the distance over the 14 days.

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
  metaDescription: "Free virtual run or walk, July 2 to 15, 2027, marking 40 years of the Cordillera region. 5K to 40K with a digital badge and certificate.",
  distancesKm: DISTANCES_KM,
  categoryPrefix: 'cordillera-40-challenge'
});

const buildCordillera40ChallengePayload = (input) => buildAccumulatedChallengePayload(PAYLOAD_EDITION, input);

module.exports = {
  TITLE, SLUG, TAGLINE, DISTANCES_KM, EDITION, CERTIFICATE_COPY, AWARENESS_SOURCE_URL, buildCordillera40ChallengePayload
};
