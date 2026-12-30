# ASEAN60 Unity Challenge Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-43](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b34a3ee902dc2fa9d89b8d9`, reference `AUC-263012`,
certificate template `6b34a3ee902dc2fa9d89b8e1`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `asean60-unity-challenge-2027`. Free. 5K, 10K, 21K and 60K, accumulated distance.
- Activities August 1 to 14, 2027; registration opens at publication and closes August 14;
  proof by August 28. All Asia/Manila.

## Publish

```bash
npm run event:create-asean60-unity-challenge              # dry run, writes nothing
npm run event:create-asean60-unity-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
