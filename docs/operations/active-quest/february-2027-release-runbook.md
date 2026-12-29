# February Active Quest 2027 Release Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-15](../../ROADMAP.md)

## Contract

- Slug: `february-active-quest-2027`. Free. 25K, 50K, 75K, 100K, 150K and 200K.
- Registration January 25 to February 22, 2027; activities February 1-28; proof by
  March 14. All Asia/Manila.

## Publish

```bash
npm run event:create-february-active-quest              # dry run, writes nothing
npm run event:create-february-active-quest -- --apply   # generate and publish
```

`HELLORUN_ADMIN_EMAIL` names the full admin. The command generates the edition, adds its
artwork, publishes it, then applies the badge and certificate art. If the last step fails the
event returns to draft; run the command again. Running it on the published edition only
completes what is missing. No deployment is needed to publish.

Publishing before January 25 keeps that date as the registration opening.

## Verify

Event page, events listing, sitemap, 2027 series page, the five event images, 19 badges and
a sample certificate. Registration must not be possible before January 25.

## Roll back

Set only this event back to draft. Delete nothing.

The admin editor's event badge image can overwrite all 19 badge images. Running the command
with `--apply` again restores the February art.
