# Summary Studio and personalization

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Create a live preview from share-safe metric projection. Default design uses title, year, optional display name, hero total distance, up to six metrics, HelloRun wordmark/icon and generic campaign QR. Users select template/theme, choose supported metrics, hide name or use plain-text alias, switch aspect ratios, reset. Logo and campaign QR remain clear within approved design rules; no editable external QR URL.
- No custom freeform metric values; numeric values derived from eligible source. No arbitrary HTML, CSS, upload or remote URL in v1.1. Validate text/length and Unicode; escape at rendering boundary.
- Share safety: preview exactly what leaves device. Never export private location, route maps, device IDs, account email or evidence. Separate owner-only metrics from share-safe metrics.
- Export disabled if no eligible shareable data or stale revision; explain why. Use downloadable PNG and native sharing if supported. No automatic publication.
- If saved designs fit current architecture, store settings only; support reset/delete and no public index.
## Acceptance
Resize preview, hide name, toggle metric, export each template; confirm dimensions, font fitting, QR decoding and exact metric parity.
