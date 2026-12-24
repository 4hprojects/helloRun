# December 2026 Changelog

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
