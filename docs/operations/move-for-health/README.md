# Move for Health 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-57](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b352e63388f4e8f193e1943`, reference `MFH-263012`,
certificate template `6b352e64388f4e8f193e194a`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `move-for-health-2027`. Free. 3K, 5K and 10K, accumulated distance.
- Activities November 8 to 14, 2027; registration opens at publication and closes November 14;
  proof by November 28. All Asia/Manila.

## Publish

```bash
npm run event:create-move-for-health              # dry run, writes nothing
npm run event:create-move-for-health -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
