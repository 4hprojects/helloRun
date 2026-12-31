# Christmas Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-63](../../ROADMAP.md)

## Contract

- Slug: `christmas-run-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities December 12 to 25, 2027; registration opens at publication and closes December 25;
  proof by January 8, 2028. All Asia/Manila.

## Publish

```bash
npm run event:create-christmas-run              # dry run, writes nothing
npm run event:create-christmas-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
