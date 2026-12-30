# Explore the World Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-49](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b34df1870d139631b9b943f`, reference `ETW-263012`,
certificate template `6b34df1970d139631b9b9447`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `explore-the-world-run-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities September 14 to 27, 2027; registration opens at publication and closes September 27;
  proof by October 11. All Asia/Manila.

## Publish

```bash
npm run event:create-explore-the-world-run              # dry run, writes nothing
npm run event:create-explore-the-world-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
