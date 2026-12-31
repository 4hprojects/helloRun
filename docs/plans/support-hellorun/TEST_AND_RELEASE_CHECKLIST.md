# Test, release and rollback checklist

Use the current package scripts and test framework discovered in package.json and CI. Run isolated test databases/services only if required; never use production data or real funds for automated tests. Record exact command, result and any unrelated existing failure. Do not mark unexecuted tests as passed.

## Automated acceptance matrix

| ID | Test | Expected |
|---|---|---|
| S01 | Feature off, signed out and signed in | /support follows standard not-found behavior; no public CTA/footer/sitemap entry |
| S02 | Feature on, no methods | Page renders successfully with nonfinancial support options, no fake payment actions |
| S03 | All methods configured with mock values | Enabled cards render with exact trusted destinations, GCash instructions and optional suggested amounts |
| S04 | Enable each method separately | No disabled method or recipient fields leak |
| S05 | Missing URL, invalid scheme, deceptive host, credentials, unexpected path | Method fails closed without crashing unrelated pages |
| S06 | GCash QR missing/invalid or identifier not public-approved | No unsafe image/identifier appears; only independently validated fallback shown or method disabled |
| S07 | Malicious config strings and template injection attempts | Escaped text; no executable markup or open redirect |
| S08 | Admin settings if existing model used | Only authorized platform superadmins can view/change settings; CSRF enforced, invalid updates rejected, audit redacted |
| S09 | Signed-out, runner, organizer | Public page behaves consistently; no auth data added to payment URLs |
| S10 | Payment click | External destination opens as intended; no successful-payment claim, no local transaction or email |
| S11 | Existing free/paid registration, receipt OCR/review, shop, rankings and certificates | Unchanged behavior, no new payment dependencies |
| S12 | Public routes, contact/events links, SEO | Existing pages render, canonical and sitemap agree with feature gate |
| S13 | No JavaScript / keyboard-only interactions | Payment links and content work; QR instructions accessible; controls have accessible names |
| S14 | Analytics if reused | Click/page events are aggregate and contain no PII, amounts or transaction claims |
| S15 | Secure and unavailable states | CSP remains intact, no secret dumps, no broken images, readable fallback copy |

## Visual testing

- Browser-check at 320, 375, 768 and desktop widths; test 200% zoom.
- Confirm no horizontal overflow, cropped QR, card overlap, invisible focus or inaccessible labels.
- Test light/dark themes if available and the 2027 brand theme.
- Verify keyboard order, tablet cards, external link behavior and same-device GCash instructions.
- Capture screenshots without real payment credentials or private user data.

## Release gates

1. Check current branch/status, repository instructions, tracked uncommitted changes and deployment workflow. Preserve existing work.
2. Implement on a feature branch or the existing authorized workflow. Keep unrelated changes out.
3. Run focused tests and relevant regression suite; verify lint/build as available and inspect the resulting diff for secrets.
4. Document owner prerequisites:
   - Create/confirm active Buy Me a Coffee profile and exact HTTPS link.
   - Confirm GCash receiving account is authorized for public contributions; provide official QR with approved public label and verified same-device option or alternate method.
   - Confirm PayPal receiving/payment link and service availability.
   - Confirm owner approves public display, intended account use and applicable provider rules.
   - Set feature/method flags in existing deployment settings after verifying live configuration.
5. No production migration, test money transfer or account setup is authorized by this plan. If required, report as manual owner tasks rather than silently creating accounts, sending funds or publishing sensitive data.
6. Prepare and commit change set after tests. Push to main/deploy only if explicitly authorized in Claude Code's current task and repository protections permit. Default to a PR or ready branch otherwise. Do not enable public solicitation before account checks.
7. After approved deploy, smoke-test homepage/footer, /support (flag-off and then authorized on), each configured link/QR destination without sending money, events, login and existing registration routes. Record release commit and environment state.
8. Only after owner validates each payment recipient and live results should support be promoted publicly.

## Rollback

Disable SUPPORT_PAGE_ENABLED and/or individual method flags first. Confirm stale CTA and sitemap disappear and unsafe links no longer render, account for deployment caches. Revert the feature's commits through normal repo procedures if necessary. Restore previous safe configuration, not unverified destinations. No donor database migration or transaction rollback should be required for phase 1. Preserve any unrelated work and existing payment records.

## Final acceptance

Feature code may be production-ready while payment methods remain off. Distinguish implemented, tests passed, deployed, and payment accounts owner-verified. Do not mark the feature fully operational if any necessary activation step is pending.
