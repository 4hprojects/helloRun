# Run with Love 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-17](../../ROADMAP.md)

## Publication record

Published December 29, 2026 (Asia/Manila). Event `6b33aff183b1945aa91ccd24`, reference
`RWL-262912`, certificate template `6b33aff183b1945aa91ccd2b`, 13 badges. The wide hero was
replaced once so it clears the title and registration card.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `run-with-love-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities February 8-14, 2027; registration opens at publication and closes February 14;
  proof by February 28. All Asia/Manila.

## Publish

```bash
npm run event:create-run-with-love              # dry run, writes nothing
npm run event:create-run-with-love -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
