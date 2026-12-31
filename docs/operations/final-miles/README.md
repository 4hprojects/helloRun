# Final Miles 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-64](../../ROADMAP.md)

## Contract

- Slug: `final-miles-2027`. Free. 3K, 5K and 10K, accumulated distance.
- Activities December 31, 2027; registration opens at publication and closes December 31;
  proof by January 14, 2028. All Asia/Manila.

## Publish

```bash
npm run event:create-final-miles              # dry run, writes nothing
npm run event:create-final-miles -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
