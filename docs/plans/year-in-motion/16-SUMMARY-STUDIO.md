# Summary Studio and personalization

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

December 31 update: the owner approved [separate running and walking coverage](activity-coverage-fix.md).
The correction is repository-verified, not deployed. Qualifying badges are counted
individually, with explicit unresolved coverage; the dated December 30 baseline
and original requirements below remain historical context.


HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

Track/Clean templates, Cream and blue/Navy themes, four formats, a plain alias of at most 60 characters and up to six optional metrics are implemented. Save settings and reset/delete use versioned private records. Automatic preview is debounced; download/share use the last successfully previewed settings.

[Implementation source](../../../src/public/js/year-in-motion-studio.js) · [Focused tests](../../../tests/year-in-motion-renderer.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

Create a live preview from share-safe metric projection. Default design uses title, year, optional display name, hero total distance, up to six metrics, HelloRun wordmark/icon and generic campaign QR. Users select template/theme, choose supported metrics, hide name or use plain-text alias, switch aspect ratios, reset. Logo and campaign QR remain clear within approved design rules; no editable external QR URL.
- No custom freeform metric values; numeric values derived from eligible source. No arbitrary HTML, CSS, upload or remote URL in v1.1. Validate text/length and Unicode; escape at rendering boundary.
- Share safety: preview exactly what leaves device. Never export private location, route maps, device IDs, account email or evidence. Separate owner-only metrics from share-safe metrics.
- Export disabled if no eligible shareable data or stale revision; explain why. Use downloadable PNG and native sharing if supported. No automatic publication.
- If saved designs fit current architecture, store settings only; support reset/delete and no public index.
## Acceptance
Resize preview, hide name, toggle metric, export each template; confirm dimensions, font fitting, QR decoding and exact metric parity.
