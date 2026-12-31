# Summit Challenge 2027 Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-62](../../ROADMAP.md)

## Contract

- Slug: `summit-challenge-2027`. Free. 5K, 10K, 21K and 50K, accumulated distance.
- Activities December 1 to 14, 2027; registration opens at publication and closes December 14;
  proof by December 28. All Asia/Manila.

## Publish

```bash
npm run event:create-summit-challenge              # dry run, writes nothing
npm run event:create-summit-challenge -- --apply   # publish
```

`HELLORUN_ADMIN_EMAIL` names the admin when more than one exists. Running it again changes
nothing and only completes a missing certificate template or missing badges. No deployment
is needed to publish.

## Verify

Event page, events listing, sitemap, images, 15 badges, a sample certificate and the
signed-out registration redirect.

## Roll back

Set only this event back to draft. Delete nothing.
