# Global Endurance Challenge Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-48](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b34d3de4fda8fce628d7579`, reference `GEC-263012`,
certificate template `6b34d3df4fda8fce628d7580`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `global-endurance-challenge-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities September 10 to 19, 2027; registration opens at publication and closes September 19;
  proof by October 3. All Asia/Manila.

## Publish

```bash
npm run event:create-global-endurance-challenge              # dry run, writes nothing
npm run event:create-global-endurance-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
