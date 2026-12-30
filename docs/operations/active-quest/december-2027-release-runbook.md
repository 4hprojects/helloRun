# December 2027 Release Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-59](../../ROADMAP.md)

## Publication record

Published December 31, 2026 (Asia/Manila). Event `6b354082c95b21b559b9e31e`, certificate
template `6b354083c95b21b559b9e327`, 19 badges, included in the sitemap.

Signed-out checks passed: event page, images, the scheduled registration opening, events
listing, sitemap and leaderboard. Registration redirects to login. A sample certificate was
rendered; none was issued. Signed-in flows have not been exercised.

## Contract

- Slug: `december-active-quest-2027`. Free. 25K, 50K, 75K, 100K, 150K and 200K.
- Registration November 24 to December 22, 2027; activities December 1-31; proof by
  January 14, 2028. All Asia/Manila.

## Publish

```bash
npm run event:create-december-active-quest              # dry run, writes nothing
npm run event:create-december-active-quest -- --apply   # generate and publish
```

`HELLORUN_ADMIN_EMAIL` names the full admin. The command generates the edition, adds its
artwork, publishes it, then applies the badge and certificate art. If the last step fails the
event returns to draft; run the command again. Running it on the published edition only
completes what is missing. No deployment is needed to publish.

Publishing before November 24 keeps that date as the registration opening.

## Verify

Event page, events listing, sitemap, 2027 series page, the five event images, 19 badges and
a sample certificate. Registration must not be possible before November 24.

## Roll back

Set only this event back to draft. Delete nothing.

The admin editor's event badge image can overwrite all 19 badge images. Running the command
with `--apply` again restores the December art.
