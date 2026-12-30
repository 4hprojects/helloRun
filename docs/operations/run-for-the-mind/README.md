# Run for the Mind 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-53](../../ROADMAP.md)

## Contract

- Slug: `run-for-the-mind-2027`. Free. 3K, 5K and 10K, accumulated distance.
- Activities October 4 to 10, 2027; registration opens at publication and closes October 10;
  proof by October 24. All Asia/Manila.

## Publish

```bash
npm run event:create-run-for-the-mind              # dry run, writes nothing
npm run event:create-run-for-the-mind -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 13 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
