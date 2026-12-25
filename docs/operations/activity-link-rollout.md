# Activity Link Rollout

Use this runbook to turn on the Screenshot, Link and Sync tabs in Submit Run Result. The code
is off until `ACTIVITY_URL_ENABLED=true`. Follow the steps in order.

HelloRun never opens an activity page itself, because provider terms restrict automated
access. The organizer opens the link and records what it shows. Do not add a page reader
without written permission from the provider.

## 1. Collect one real link from each app

From a phone, share one finished activity from Strava, Garmin Connect, and COROS. Open the
shared link in a browser and copy the full address. Check that:

- it works in a private browser window, because an organizer may not be signed in;
- it looks like one of these:
  - `https://www.strava.com/activities/<number>`
  - `https://connect.garmin.com/modern/activity/<number>`
  - a `t.coros.com` or `training.coros.com` address. This format is not confirmed yet.

Stop if an app gives another format. The accepted formats are in `src/utils/ocr/activity-url.js`.

## 2. Deploy with the flag off

Follow the [production release procedure](deployment-runbook.md#production-release-procedure).
Leave `ACTIVITY_URL_ENABLED` unset. Open Submit Run Result while signed in and confirm that no
tabs appear and that a selected screenshot shows its preview.

## 3. Publish the policy wording

**Do not publish the repository policy files as they are.** They also contain unpublished
wording about other features. Add only the activity-link text to the live versions, using the
clone, preview and publish steps in the
[activity-file runbook](activity-file-import-rollout.md#3-publish-the-policy-wording):

- From [privacy-policy.md](../policy-markdown-pack/privacy-policy.md), copy the paragraph that
  starts "Where an event offers it, a runner may submit a link".
- From [data-usage-policy.md](../policy-markdown-pack/data-usage-policy.md), copy the list item
  that starts "a link to an activity on a supported provider".

Confirm that `/privacy` and `/data-usage-policy` both show the new text.

## 4. Enable and supervise one entry

1. Set `ACTIVITY_URL_ENABLED=true` in the production environment and redeploy.
2. Submit one real run with a link and no screenshot, to an event that does not require one.
3. Open the entry as the organizer. Confirm that it was not approved automatically and that
   Approve is refused before the link is checked.
4. Open the link, enter what the page shows, and select **Save and compare**.
5. Approve the entry, then confirm that the runner sees the correct result.
6. Choose the Link tab for 2027k. It must ask for a screenshot.

Record the results in the monthly changelog and close `ACT-LINK-01` in the
[roadmap](../ROADMAP.md).

## Rollback

Unset the flag and redeploy. The tabs disappear and screenshot submission continues. Saved
link entries keep their link and can still be checked and reviewed.
