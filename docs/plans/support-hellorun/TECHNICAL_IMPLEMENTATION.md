# Technical implementation and operations

## 1. Inspect before changing

Work from the latest repository checkout. Read root and nested instructions, package.json, route mounts, controller/view conventions, public layouts, navigation and sitemap, current theme tokens, runtime environment, admin authorization, configuration and existing tests. Confirm the actual Node version, database usage, asset storage, deployment workflow and active support/payment infrastructure. Node/Express/EJS and MongoDB authentication are the established project direction; existing project files win if implementation differs.

Likely candidate paths based on repository excerpts: src/views/layouts/footer.ejs, src/controllers/page.controller.js and a page template under src/views/pages/. Find the actual router, homepage and standard layout rather than guessing. Follow existing security headers, CSRF, request validation and error handling. Prefer a feature-specific module only where consistent.

Inspect existing event payment and shop flows, but do not wire support to them. Their statuses, eligibility, receipt OCR, user registration and organizer permissions are business-critical.

## 2. Configuration contract (proposed names, adapt to current conventions)

Use validated, server-side configuration. Values below are keys/semantics, not secrets or live accounts. Defaults must be disabled and empty; no sample recipient may reach production.

| Key | Default | Meaning |
|---|---|---|
| SUPPORT_PAGE_ENABLED | false | Exposes page and public CTA/link |
| SUPPORT_BUYMEACOFFEE_ENABLED | false | Enables verified external coffee link |
| SUPPORT_BUYMEACOFFEE_URL | empty | Exact approved HTTPS provider URL |
| SUPPORT_GCASH_ENABLED | false | Enables verified wallet instructions |
| SUPPORT_GCASH_QR_ASSET | empty | Approved static QR asset reference |
| SUPPORT_GCASH_PAYMENT_URL | empty | Optional official, validated wallet payment URL |
| SUPPORT_GCASH_RECIPIENT_LABEL | empty | Optional owner-approved public display name |
| SUPPORT_GCASH_PUBLIC_IDENTIFIER | empty | Optional explicitly approved public wallet identifier |
| SUPPORT_PAYPAL_ENABLED | false | Enables verified external payment link |
| SUPPORT_PAYPAL_URL | empty | Exact approved HTTPS provider URL |

- Use environment configuration as the phase 1 administrative control unless the existing app has a suitable restricted global settings facility. Provide an operator guide for configuring, rotating and disabling methods and the page. Follow existing configuration precedence; avoid multiple inconsistent sources of truth. If using existing admin settings, enforce platform-superadmin access and server-side authorization/CSRF, validation, redacted audit metadata and no organizer editing.
- Public rendering receives only an allowlisted DTO of enabled, safe-to-publish fields. No environment dump, secrets, private account metadata or administrator settings serialization.
- Use provider allowlists verified against actual official payment URLs. Require HTTPS, exact approved hosts, appropriate destination paths where known, no credentials in URLs, no arbitrary redirect parameter, no local/internal IP or protocol-relative URL. Do not infer GCash link domains. Validate config server-side at startup/load and on updates, and disable invalid methods independently with redacted diagnostics. No outbound URL fetch of user-controlled input.
- QR files are intentionally public payment instructions, not receipt images. Use the existing managed static asset or R2 delivery pattern with trusted content type, image limits and no executable SVG. Do not upload a private bank receipt or QR containing unnecessary personal data. Ensure asset belongs to owner-confirmed receiving account and is accurately rendered with quiet zone, nearest/balanced scaling as appropriate and no crop or logo overlay. If QR is absent, use only a fully verified alternate GCash path. Never invent a QR payload.
- Enable provider methods only after owner confirmation. If a method is enabled but incomplete, hide it safely. If all methods are inactive, render the nonfinancial state when page is enabled. If the feature is off, remove public links and return the app's standard not-found response for /support; omit the page from sitemap.
- Document required keys in existing sample env/config files using blank values. Do not commit actual receiving account details, QR, credentials or live secrets into Git. Use approved environment/asset management for real values.
- External link safety: direct href to configured verified URL, escaped through template; if opening a new tab, rel="noopener noreferrer" and meaningful external-destination text. No untrusted redirect endpoint or payment amount query interpolation.

## 3. Routes and rendering

Implement GET /support via existing public route/controller conventions. No auth requirement, no POST purchase action. Reuse shared public header/footer, nav, SEO helpers and error page. Set render locals consistently. Add footer link and unobtrusive homepage CTA under the same feature gate. Avoid exposing feature to event checkout or minimal admin shell.

Use scoped styles and existing CSS variables. Reuse the project's existing icon resources where appropriate. Implement optional clipboard/share interactions as progressive enhancement; content remains usable with JavaScript disabled, including provider links. Do not broaden CSP or load provider widgets merely to display links. Never request banking credentials, passwords, OTPs, full payment receipts or donor identity.

## 4. Contribution handling and data boundary

Phase 1 redirects out to provider or gives wallet instructions. It does not process, verify, persist or reconcile transactions in HelloRun. No changes to registration, orders, activity evidence, approval status, certificates, leaderboard, email queue or auth collections. No new donor table, receipt upload, transaction ID, callback endpoint, recurring billing, automated thank-you email or webhook. Do not display a "payment successful" message after opening a payment link.

If an existing privacy-respecting site analytics facility is present, optional aggregate page view and method-click events may be tracked with a fixed provider enum, no recipient identifiers, donor identifiers, financial amounts, query strings or receipt data. Respect consent/settings. Label clicks as clicks, not contributions. Do not add tracking dependencies.

Provide owner-only operational instructions for reconciling contributions independently using provider account records. Provider statements, not screenshots, are the source of confirmation. Use separate accounting categories or accounts as owner determines. Do not assume nonprofit status or tax treatment.

## 5. Future HelloPay integration

Outside scope: centralized contribution intent, multi-currency handling, provider callbacks with signature verification, idempotency, verified status, receipts, refund handling and privacy/retention. If HelloPay already exists, report whether an appropriate support-purpose path is available and preserve future adapter boundaries. Do not activate an unverified integration, build another gateway or assume existing registration payment contracts apply.

## 6. Deliverables

- Working public route and responsive view with all conditional states.
- Safe configuration and administrative operation guide.
- Footer/homepage integration, metadata and sitemap gate.
- Automated tests as defined by acceptance checklist.
- Documentation in the current roadmap/status/changelog convention.
- Implementation summary with actual files changed, test commands/results, and actionable owner configuration steps.
