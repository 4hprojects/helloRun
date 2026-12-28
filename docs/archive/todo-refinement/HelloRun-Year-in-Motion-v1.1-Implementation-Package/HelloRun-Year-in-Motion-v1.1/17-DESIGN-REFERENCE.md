# Visual design and output formats

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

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
