# Flower Festival Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-19](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b33c8023a625b42e9b38e58`, certificate
template `6b33c8033a625b42e9b38e5f`, 15 badges, included in the sitemap.

Signed-out checks passed: event page, images, events listing, sitemap and leaderboard.
Registration redirects to login. A sample certificate was rendered; none was issued.
Signed-in flows have not been exercised.

## Contract

- Slug: `flower-festival-run-2027`. Free. 5K, 10K, 21K or 50K.
- Activities February 1-28, 2027; registration closes February 28; proof by March 14, 2027. All Asia/Manila.
- The dates are HelloRun's own (owner decision, December 31, 2026), not an official schedule.

## Publish

The event was first saved as a private draft. This publishes that record in place:

```bash
node src/scripts/publish-accumulated-draft.js flower-festival-run-2027              # dry run
node src/scripts/publish-accumulated-draft.js flower-festival-run-2027 --apply
```

## Roll back

Set only this event back to draft. Delete nothing.
