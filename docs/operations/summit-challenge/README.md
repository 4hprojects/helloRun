# Summit Challenge 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-62](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b35b33b67fdffa85728a74f`, reference `SC2-263112`,
certificate template `6b35b33b67fdffa85728a757`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `summit-challenge-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities December 1 to 14, 2027; registration opens at publication and closes December 14;
  proof by December 28. All Asia/Manila.

## Publish

```bash
npm run event:create-summit-challenge              # dry run, writes nothing
npm run event:create-summit-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
