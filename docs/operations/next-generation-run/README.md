# Next Generation Run Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-27](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b3410ebb757cdf98511c537`, reference `NGR-262912`,
certificate template `6b3410ecb757cdf98511c53e`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `next-generation-run-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities April 8 to 11, 2027; registration opens at publication and closes April 11;
  proof by April 25. All Asia/Manila.

## Publish

```bash
npm run event:create-next-generation-run              # dry run, writes nothing
npm run event:create-next-generation-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
