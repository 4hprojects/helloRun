# Lunar Run 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-16](../../ROADMAP.md)

## Contract

- Slug: `lunar-run-2027`. Free. 5K, 10K and 21K, accumulated distance.
- Activities February 1-7, 2027; registration opens at publication and closes February 7;
  proof by February 21. All Asia/Manila.

## Publish

```bash
npm run event:create-lunar-run              # dry run, writes nothing
npm run event:create-lunar-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
