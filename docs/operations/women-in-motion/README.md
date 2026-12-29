# Women in Motion 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-22](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b33e3abc0c877f447539645`, reference `WIM-262912`,
certificate template `6b33e3abc0c877f44753964c`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `women-in-motion-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities March 2 to 8, 2027; registration opens at publication and closes March 8;
  proof by March 22. All Asia/Manila.

## Publish

```bash
npm run event:create-women-in-motion              # dry run, writes nothing
npm run event:create-women-in-motion -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
