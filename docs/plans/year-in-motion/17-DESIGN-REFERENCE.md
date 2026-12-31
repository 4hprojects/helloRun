# Visual design and output formats

December 31 personalized recap: [adaptive chapters and highlight sharing](personalized-recap.md)
are implemented and locally verified under `yim-1.3.0`, pending deployment.
That record supersedes older fixed-recap, Studio-only share and campaign-gated
private-entry descriptions in the dated sections below.

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

## Implementation reconciliation — December 30, 2026

The four listed sizes are implemented defaults, not unresolved proposals. Rendering uses licensed local assets and vector text outlines. The supplied reference remains illustrative; templates render actual allowed metrics and never use its baked-in sample values.

[Implementation source](../../../src/services/year-in-motion-renderer.service.js) · [Focused tests](../../../tests/year-in-motion-renderer.unit.test.js). See the [implementation matrix](implementation-matrix.md) for evidence
boundaries and [current delivery status](../../STATUS.md) for live claims.

## Original December 23 requirements

The original requirements below are retained for traceability. They do not
override the implementation reconciliation above or establish production proof.

![Illustrative design](assets/year-in-motion-design-reference.png)

Reference: supplied HelloRun 2026 Year in Motion artwork. It shows illustrative, not real, values. Preserve the composition's visual hierarchy: brand/year on top, energetic heading, optional display name, emphasized total distance, compact metric grid and footer. Use real existing HelloRun brand asset, no copied proprietary recap UI and no people.
| Token | Hex |
|---|---|
| Sky blue | #1495D1 |
| Light blue | #8FD5EC |
| Orange | #FA9A4B |
| Cream | #F2EAD3 |
| Navy | #0F172A |
Use existing licensed fonts and high contrast; navy on cream, white on tested darkened blue. Orange accent, not small low-contrast text. Track-style curves may frame but not overlap data. No decorative fake data.
## Four export sizes (proposed defaults; audit against approved reference)
1080x1080 square, 1080x1350 portrait, 1080x1920 story, 1200x630 landscape. Layout adapts per aspect ratio, not cropped or stretched. QR must maintain quiet zone and adequate size, include visible destination hellorun.online; QR added to production template, absent from reference artwork. Safe margins, font fit and localized units. Use design-only asset, not runtime background with baked-in sample numbers.
