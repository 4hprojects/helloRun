# Movement for All 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-61](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b35aec73f3e7ad43bd719cb`, reference `MFA-263112`,
certificate template `6b35aec83f3e7ad43bd719d2`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `movement-for-all-2027`. Free. 1K, 3K and 5K, accumulated distance.
- Activities December 1 to 14, 2027; registration opens at publication and closes December 14;
  proof by December 28. All Asia/Manila.

## Publish

```bash
npm run event:create-movement-for-all              # dry run, writes nothing
npm run event:create-movement-for-all -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
