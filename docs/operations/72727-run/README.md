# 72727 Run Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-41](../../ROADMAP.md)

## Contract

- Slug: `72727-run-2027`. Free. 3K, 5K and 7.27K, accumulated distance.
- Activities July 27, 2027; registration opens at publication and closes July 27;
  proof by August 10. All Asia/Manila.

## Publish

```bash
npm run event:create-72727-run              # dry run, writes nothing
npm run event:create-72727-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
