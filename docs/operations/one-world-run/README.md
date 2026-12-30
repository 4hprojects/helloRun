# One World Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-35](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b3452fbd931d681b2d6a547`, reference `OWR-263012`,
certificate template `6b3452fcd931d681b2d6a54f`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `one-world-run-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities June 1 to 14, 2027; registration opens at publication and closes June 14;
  proof by June 28. All Asia/Manila.

## Publish

```bash
npm run event:create-one-world-run              # dry run, writes nothing
npm run event:create-one-world-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
