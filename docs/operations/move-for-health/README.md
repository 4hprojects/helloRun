# Move for Health 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-57](../../ROADMAP.md)

## Contract

- Slug: `move-for-health-2027`. Free. 3K, 5K and 10K, accumulated distance.
- Activities November 8 to 14, 2027; registration opens at publication and closes November 14;
  proof by November 28. All Asia/Manila.

## Publish

```bash
npm run event:create-move-for-health              # dry run, writes nothing
npm run event:create-move-for-health -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
