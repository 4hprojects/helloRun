# Miles for Learning 2027 Operations

Free virtual accumulated distance challenge (5K, 10K or 21K) for the International Day of
Education. Activities January 18-24, 2027 (Asia/Manila), registration from publication to
January 24, proof until February 7. Page: `/events/miles-for-learning-2027`.

## Publish

1. Draw the artwork: `node src/scripts/build-miles-for-learning-artwork.js`. Check every
   image and commit them. Exports are in `docs/campaigns/miles-for-learning-2027/`.
2. Deploy the code.
3. Confirm which database `.env` points at, then run the dry run:
   `npm run event:create-miles-for-learning`.
4. Publish: add `-- --apply`. The event is public and open for registration at once.
5. Check the event page, registration page, artwork, link preview and sitemap.

The command fails, and returns a newly created event to draft, unless the certificate
template is active and all 13 badges are linked. Running it again leaves an existing event
unchanged.

## Roll back

Set the event to draft in the admin event pages. It leaves public view and keeps its
registrations. Do not delete an event that has registrations.
