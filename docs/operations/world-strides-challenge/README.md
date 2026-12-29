# World Strides Challenge Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-23](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b33ecbd31284da6e5bb815f`, reference `WSC-262912`,
certificate template `6b33ecbd31284da6e5bb8167`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `world-strides-challenge-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities March 15 to 28, 2027; registration opens at publication and closes March 28;
  proof by April 11. All Asia/Manila.

## Publish

```bash
npm run event:create-world-strides-challenge              # dry run, writes nothing
npm run event:create-world-strides-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
