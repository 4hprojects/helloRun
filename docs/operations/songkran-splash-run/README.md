# Songkran Splash Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-29](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b342106551588b1a69acc87`, certificate
template `6b342106551588b1a69acc8d`, 13 badges, included in the sitemap.

Signed-out checks passed: event page, images, events listing, sitemap and leaderboard.
Registration redirects to login. A sample certificate was rendered; none was issued.
Signed-in flows have not been exercised.

## Contract

- Slug: `songkran-splash-run-2027`. Free. 5K, 10K or 21K.
- Activities April 10-16, 2027; registration closes April 16; proof by April 30, 2027. All Asia/Manila.
- The dates are HelloRun's own (owner decision, December 31, 2026), not an official schedule.

## Publish

The event was first saved as a private draft. This publishes that record in place:

```bash
node src/scripts/publish-accumulated-draft.js songkran-splash-run-2027              # dry run
node src/scripts/publish-accumulated-draft.js songkran-splash-run-2027 --apply
```

## Roll back

Set only this event back to draft. Delete nothing.
