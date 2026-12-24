# December 2026 Changelog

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
  dry run, a backup, and a restore option. It has not been run against production.
