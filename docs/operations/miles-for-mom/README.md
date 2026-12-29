# Miles for Mom 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-32](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b34393804e114bb62a121c6`, reference `MFM-262912`,
certificate template `6b34393904e114bb62a121cd`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `miles-for-mom-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities May 3 to 9, 2027; registration opens at publication and closes May 9;
  proof by May 23. All Asia/Manila.

## Publish

```bash
npm run event:create-miles-for-mom              # dry run, writes nothing
npm run event:create-miles-for-mom -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
