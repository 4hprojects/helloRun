# Kickstart Run Operations

Kickstart Run is HelloRun's annual opening virtual event: free, accumulated distance
(5K, 10K or 21K), January 1-14 (Asia/Manila), with proof accepted until January 28. Each
year is its own event at `/events/kickstart-run-<year>`; earlier editions are not changed.

## Publish an edition

1. Draw the artwork: `node src/scripts/build-kickstart-artwork.js --year <year>`. Check
   every image and commit them. The exports are in `docs/campaigns/kickstart-run-<year>/`.
2. Deploy the code.
3. Confirm which database `.env` points at, then run the dry run:
   `npm run event:create-kickstart-run -- --year <year>`.
4. Publish: add `--apply`. The event is public and open for registration at once.
5. Check the event page, the registration page, the artwork, the link preview and the sitemap.

Running the command again leaves an existing event unchanged. With `--apply` it only
creates a missing certificate template or badges.

Distances, fee, rewards and registration dates can differ per edition: pass
`--config <file.json>` with the keys listed at the top of
`src/scripts/create-kickstart-run.js`. The artwork takes `--distances` and `--fee`.

## Roll back

Set the event to draft in the admin event pages. It leaves public view and keeps its
registrations. Do not delete an event that has registrations.
