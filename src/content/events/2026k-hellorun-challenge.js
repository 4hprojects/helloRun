/*
 * Public copy for the 2026k HelloRun Challenge. Dates and rules restate the existing event
 * settings; this file does not change them.
 */

const SLUG = '2026k-hellorun-challenge-4';

const EVENT_DESCRIPTION = 'Cover 2,026 km in 2026 with HelloRun’s free, year-long virtual distance challenge. Build your total through approved runs, walks, hikes, and trail runs from January 1 to December 31, 2026. Submit your proof by January 14, 2027.';

const EVENT_DETAILS_MARKDOWN = `
## Cover 2,026 km in 2026

Run, walk, hike, or trail run on your own schedule and build toward 2,026 km, one approved activity at a time.

## Important dates

- Activity period: January 1 to December 31, 2026
- Registration closed: November 30, 2026
- Final day to submit proof: January 14, 2027

## How your distance counts

- Submit as many valid activities as you need during the activity period.
- Runs, walks, hikes, and trail runs count.
- Upload a fitness-app screenshot showing the activity date, then enter the matching distance in HelloRun.
- All proof is reviewed before it counts toward your total, the leaderboard, certificates, or badges.

## Finisher recognition

You become an official finisher when your approved total reaches 2,026 km. Verified finishers earn a digital certificate and badge, and approved distance appears on the leaderboard based on the privacy option chosen at registration.
`.trim();

module.exports = { SLUG, EVENT_DESCRIPTION, EVENT_DETAILS_MARKDOWN };
