# February Active Quest 2027 Release Runbook

**Delivery status:** [STATUS.md](../../STATUS.md)
**Operational owner:** [REL-20](../../ROADMAP.md)

## Publication record

Published December 29, 2026 (Asia/Manila). Event `6b33cc8d2d2cd46c9d8d2709`, certificate
template `6b33cc8d2d2cd46c9d8d2712`, 19 badges, included in the sitemap.

Signed-out checks passed: event page, its images, "Registration opens Feb 22, 2027", events
listing (page 2), sitemap and leaderboard. Registration redirects to login. A sample
certificate was rendered from the live template; none was issued. Signed-in registration,
proof, approval and award flows have not been exercised.

## Contract

- Slug: `march-active-quest-2027`. Free. 25K, 50K, 75K, 100K, 150K and 200K.
- Registration February 22 to March 22, 2027; activities March 1-31; proof by
  April 14. All Asia/Manila.

## Publish

```bash
npm run event:create-march-active-quest              # dry run, writes nothing
npm run event:create-march-active-quest -- --apply   # generate and publish
```

`HELLORUN_ADMIN_EMAIL` names the full admin. The command generates the edition, adds its
artwork, publishes it, then applies the badge and certificate art. If the last step fails the
event returns to draft; run the command again. Running it on the published edition only
completes what is missing. No deployment is needed to publish.

Publishing before February 22 keeps that date as the registration opening.

## Verify

Event page, events listing, sitemap, 2027 series page, the five event images, 19 badges and
a sample certificate. Registration must not be possible before February 22.

## Roll back

Set only this event back to draft. Delete nothing.

The admin editor's event badge image can overwrite all 19 badge images. Running the command
with `--apply` again restores the March art.
