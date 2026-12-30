# Midnight Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-55](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b351cb67ae12c8ff7da912e`, reference `MR2-263012`,
certificate template `6b351cb67ae12c8ff7da9135`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `midnight-run-2027`. Free. 3K, 5K and 10K, accumulated distance.
- Activities October 25 to 31, 2027; registration opens at publication and closes October 31;
  proof by November 14. All Asia/Manila.

## Publish

```bash
npm run event:create-midnight-run              # dry run, writes nothing
npm run event:create-midnight-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
