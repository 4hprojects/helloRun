# Valor Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-26](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b3408bbb5e5d15b9c81fd00`, reference `VR2-262912`,
certificate template `6b3408bbb5e5d15b9c81fd07`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `valor-run-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities April 3 to 9, 2027; registration opens at publication and closes April 9;
  proof by April 23. All Asia/Manila.

## Publish

```bash
npm run event:create-valor-run              # dry run, writes nothing
npm run event:create-valor-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
