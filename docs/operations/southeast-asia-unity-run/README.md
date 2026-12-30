# Southeast Asia Unity Run Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-50](../../ROADMAP.md)

## Contract

- Slug: `southeast-asia-unity-run-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities September 18 to 29, 2027; registration opens at publication and closes September 29;
  proof by October 13. All Asia/Manila.

## Publish

```bash
npm run event:create-southeast-asia-unity-run              # dry run, writes nothing
npm run event:create-southeast-asia-unity-run -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
