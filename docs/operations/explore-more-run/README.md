# Explore More Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-18](../../ROADMAP.md)

## Publication record

Published December 29, 2026 (Asia/Manila). Event `6b33c08ca57901c7b7873709`, reference
`EMR-262912`, certificate template `6b33c08da57901c7b7873710`, 13 badges.

Signed-out checks passed: event page, images, events listing, sitemap, leaderboard and the
registration redirect to login. A sample certificate was rendered; none was issued.
Signed-in registration, proof, approval and award flows have not been exercised.

## Contract

- Slug: `explore-more-run-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities February 11-17, 2027; registration opens at publication and closes February 17;
  proof by March 3. All Asia/Manila.

## Publish

```bash
npm run event:create-explore-more-run              # dry run, writes nothing
npm run event:create-explore-more-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
