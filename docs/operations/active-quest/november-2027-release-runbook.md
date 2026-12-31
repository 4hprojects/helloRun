# November 2027 Release Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-56](../../ROADMAP.md)

## Publication record

Published December 30, 2026 (Asia/Manila). Event `6b3525db82ebaa9f43715b8f`, certificate
template `6b3525db82ebaa9f43715b98`, 19 badges, included in the sitemap.

Signed-out checks passed: event page, images, the scheduled registration opening, events
listing, sitemap and leaderboard. Registration redirects to login. A sample certificate was
rendered; none was issued. Signed-in flows have not been exercised.

## Contract

- Slug: `november-active-quest-2027`. Free. 25K, 50K, 75K, 100K, 150K and 200K.
- Registration October 25 to November 22, 2027; activities November 1-30; proof by
  December 14. All Asia/Manila.

## Publish

```bash
npm run event:create-november-active-quest              # dry run, writes nothing
npm run event:create-november-active-quest -- --apply   # generate and publish
```

`HELLORUN_ADMIN_EMAIL` names the full admin. The command generates the edition, adds its
artwork, publishes it, then applies the badge and certificate art. If the last step fails the
event returns to draft; run the command again. Running it on the published edition only
completes what is missing. No deployment is needed to publish.

Publishing before October 25 keeps that date as the registration opening.

## Verify

Event page, events listing, sitemap, 2027 series page, the five event images, 19 badges and
a sample certificate. Registration must not be possible before October 25.

## Roll back

Set only this event back to draft. Delete nothing.

The admin editor's event badge image can overwrite all 19 badge images. Running the command
with `--apply` again restores the November art.
