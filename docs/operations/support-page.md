# Support page (`/support`)

**Implemented and repository-verified; production/live verification pending** (December 31, 2026).

A voluntary support page. HelloRun does not process, verify, record or reconcile any contribution.
It has no effect on registration, merchandise, results, rankings or certificates.

## Settings

All are environment variables on the web app, all off or empty by default. A change needs a restart.

| Key | Value | Shown to the public |
|---|---|---|
| `SUPPORT_PAGE_ENABLED` | `true` to publish the page, footer link, homepage link and sitemap entry | - |
| `SUPPORT_BUYMEACOFFEE_ENABLED` | `true` | - |
| `SUPPORT_BUYMEACOFFEE_URL` | `https://buymeacoffee.com/<name>` | Yes |
| `SUPPORT_GCASH_ENABLED` | `true` | - |
| `SUPPORT_GCASH_QR_ASSET` | R2 object key, `support/<file>.png`, `.jpg` or `.webp` | Yes |
| `SUPPORT_GCASH_RECIPIENT_LABEL` | Optional name, up to 60 characters | Yes |
| `SUPPORT_GCASH_PUBLIC_IDENTIFIER` | Optional mobile number, `09XXXXXXXXX` or `+639XXXXXXXXX` | Yes |
| `SUPPORT_PAYPAL_ENABLED` | `true` | - |
| `SUPPORT_PAYPAL_URL` | One of the forms below | Yes |

PayPal forms: `https://paypal.me/<name>`, `https://www.paypal.com/paypalme/<name>`,
`https://www.paypal.com/ncp/payment/<id>`, `https://www.paypal.com/donate?hosted_button_id=<id>`.

Addresses must be HTTPS, with no login, port, `#` part or extra query. A method that is enabled but
invalid stays hidden, and the boot log names the key (never the value). GCash needs a valid QR or a
valid number.

## Before enabling

1. Confirm each receiving account exists, belongs to you, and may accept public contributions under
   the provider's rules. Decide how the money is accounted for; do not describe it as charity or
   tax deductible.
2. Accept that the recipient name, number and QR become public and may be copied or indexed.
3. For GCash, export the official QR from the app. Remove nothing and add no logo. Upload it to the
   public R2 bucket under `support/` (the bucket behind `R2_PUBLIC_BASE_URL`). Do not upload a
   receipt or a screenshot showing a balance. Do not commit the image to Git.

## Enable

1. Set the addresses and labels, leaving the method flags off. Set `SUPPORT_PAGE_ENABLED=true` and
   check the page shows the "not available" message.
2. Turn on one method at a time. Open its link or scan its QR and check the recipient name. Send no
   money.

## Rotate or roll back

- One method: set its `_ENABLED` flag to `false` and restart.
- Everything: set `SUPPORT_PAGE_ENABLED=false` and restart. `/support` returns 404 and the links and
  sitemap entry disappear. The sitemap is cached for up to one hour.
- New QR: upload under a new file name, change `SUPPORT_GCASH_QR_ASSET`, restart, then delete the old
  object.
- Code: revert the merge commit. There is no data or migration to undo.

## Reconciling

Use the provider's own statements. A screenshot or a click is not proof of payment.
