# Cordillera 40 Challenge Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-39](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b347ab0c67a22f7f23088dd`, reference `C4C-263012`,
certificate template `6b347ab0c67a22f7f23088e5`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `cordillera-40-challenge-2027`. Free. 5K, 10K, 21K and 40K, accumulated distance.
- Activities July 2 to 15, 2027; registration opens at publication and closes July 15;
  proof by July 29. All Asia/Manila.

## Publish

```bash
npm run event:create-cordillera-40-challenge              # dry run, writes nothing
npm run event:create-cordillera-40-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
