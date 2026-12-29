# Run for the Planet 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-28](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b3418f797b9ecfc44a4e001`, reference `RFT-262912`,
certificate template `6b3418f897b9ecfc44a4e009`, 15 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `run-for-the-planet-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities April 9 to 22, 2027; registration opens at publication and closes April 22;
  proof by May 6. All Asia/Manila.

## Publish

```bash
npm run event:create-run-for-the-planet              # dry run, writes nothing
npm run event:create-run-for-the-planet -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
