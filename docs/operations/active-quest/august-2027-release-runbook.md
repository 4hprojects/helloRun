# August 2027 Release Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-42](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b349a1ea9e81fc5df84f639`, certificate
template `6b349a1fa9e81fc5df84f642`, 19 badges, included in the sitemap.

Signed-out checks passed: event page, images, the scheduled registration opening, events
listing, sitemap and leaderboard. Registration redirects to login. A sample certificate was
rendered; none was issued. Signed-in flows have not been exercised.

## Contract

- Slug: `august-active-quest-2027`. Free. 25K, 50K, 75K, 100K, 150K and 200K.
- Registration July 25 to August 22, 2027; activities August 1-31; proof by
  September 14. All Asia/Manila.

## Publish

```bash
npm run event:create-august-active-quest              # dry run, writes nothing
npm run event:create-august-active-quest -- --apply   # generate and publish
```

`HELLORUN_ADMIN_EMAIL` names the full admin. The command generates the edition, adds its
artwork, publishes it, then applies the badge and certificate art. If the last step fails the
event returns to draft; run the command again. Running it on the published edition only
completes what is missing. No deployment is needed to publish.

Publishing before July 25 keeps that date as the registration opening.

## Verify

Event page, events listing, sitemap, 2027 series page, the five event images, 19 badges and
a sample certificate. Registration must not be possible before July 25.

## Roll back

Set only this event back to draft. Delete nothing.

The admin editor's event badge image can overwrite all 19 badge images. Running the command
with `--apply` again restores the August art.
