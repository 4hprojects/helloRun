# December 2026 Changelog

## December 24 — Registering again after a cancellation

A runner whose registration was cancelled saw "You're already registered" and could not
register again.

- A cancelled registration with no payment can be registered again. The same record is
  reused with a new confirmation code, and the earlier code and cancellation reason are kept
  in the audit log. No migration is needed.
- If the cancelled registration had a fee, a paid add-on, or a receipt, the page says it was
  cancelled and directs the runner to the organizer.

## December 24 — Pricing and receipt foundations

First phase of the paid 2027k packages (`PRICE-01`). No price or package changed.

- New event and shop payment receipts are saved with an in-app address and served through a
  permission check. The original file name is no longer kept in the address.
- `PAYMENT_RECEIPT_R2_BUCKET` selects a separate bucket for receipts. It is optional, but
  must be set before paid packages are sold.
- `src/scripts/move-payment-receipts-private.js` moves earlier receipts, with a dry run, a
  backup, and a separate step that deletes the public copies.
- An entered price of zero on a paid event confirms payment without a receipt. A missing
  price never counts as free, and a signup option without a price is no longer offered.
- Price periods entered to the minute no longer leave a gap before the next period starts.
- A form left open across a price rise shows the new price before registering the runner.

## December 24 — 2027k production release

Deployed the 2027k clarity fixes and published the 2027k artwork.

- PR #58 commented out 33 optional names in `.env.example`. HelloDeploy treats every
  uncommented name there as required, which had blocked the deployment. A test now pins the
  allowed uncommented names.
- PR #59 loads the fields that accumulated-event cards need. After the first deployment the
  2027k card still showed only its start date, because the list query omitted them.
- Published the 2027k banner, poster, link preview, and repaired guide line breaks.

## December 24 — 2026k and 2027k campaign artwork

Prepared recruitment images for the 2027k challenge and final-push images for current
2026k runners, with captions, in `docs/campaigns/`. Rebuilt the 2026k logo, whose
"2026K" was partly covered, and replaced the 2026k poster, which showed the wrong
registration deadline.

- The event editor now receives guide text as HTML. Raw Markdown previously lost its line
  breaks on save, which had collapsed the 2026k guide into one paragraph.
- Events accept an optional 1200 x 630 `socialImageUrl` for link previews. Portrait posters
  no longer declare that size.
- `src/scripts/update-challenge-media.js` publishes the images and repaired guides, with a
  dry run, a backup, and a restore option.
