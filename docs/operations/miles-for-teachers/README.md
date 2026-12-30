# Miles for Teachers 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-52](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b34fde69c430ef316ea521d`, reference `MFT-263012`,
certificate template `6b34fde69c430ef316ea5224`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `miles-for-teachers-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities October 1 to 7, 2027; registration opens at publication and closes October 7;
  proof by October 21. All Asia/Manila.

## Publish

```bash
npm run event:create-miles-for-teachers              # dry run, writes nothing
npm run event:create-miles-for-teachers -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
