# Run for the Planet 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-28](../../ROADMAP.md)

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
