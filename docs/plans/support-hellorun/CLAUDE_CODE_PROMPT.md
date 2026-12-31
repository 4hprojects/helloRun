# Claude Code start prompt: Support HelloRun

You are implementing a new voluntary platform-support feature in the existing HelloRun repository (4hprojects/helloRun, https://hellorun.online).

Read README.md, SUPPORT_PAGE_SPEC.md, TECHNICAL_IMPLEMENTATION.md and TEST_AND_RELEASE_CHECKLIST.md in this package. Treat them as the product brief and acceptance criteria. Follow repository AGENTS.md, CLAUDE.md, nested instructions and current design/architecture conventions. Inspect the current checkout first; the package's cited GitHub revision is a limited reference, not a substitute for local inspection.

## Objective

Build a public /support page that explains how the community can sustain HelloRun and offers configurable Buy Me a Coffee, GCash and PayPal options. Include suggested voluntary amounts, nonfinancial support actions, trust/FAQ copy, a subtle homepage CTA and shared public footer link. Use existing HelloRun Orange, typography and the 2027 Aqua Splash theme tokens. Keep existing free access and event rankings, certificates, review rules and eligibility independent of financial support.

## Work in phases

1. Discovery: confirm new route availability, run git status, inspect relevant existing routes/controllers/views, CSS, global configuration, payment flows, security, tests and release workflow. Check whether HelloPay or a comparable support route exists. Report any conflicts and adapt implementation rather than duplicate.
2. Implementation: add feature and per-method configuration, validated safe public DTO, responsive EJS page, conditional methods, verified-link behavior and GCash instructions, footer and homepage links, metadata and sitemap logic. Use configuration-only controls or existing platform-admin settings if suitable. Default all flags off and all provider destinations blank. Do not invent wallets, links, recipient identities, QR assets or credentials.
3. Security: no payment proof, donor registration, transaction database, automated verification or money movement. Keep support separate from registration/merchandise. Ensure public configuration cannot expose secrets; escape output; validate destinations and QR assets; preserve authentication, authorization, CSRF and CSP. Avoid unneeded dependencies.
4. Validation: add focused unit/integration tests, run relevant existing regression tests, inspect actual responsive pages and screenshots, and repair failures caused by this change. Do not weaken tests or bypass security. Use sandbox/mock provider fixtures, not production money.
5. Documentation: update existing project plan/status/changelog, sample config and an owner operations guide. List exact keys, how to set them, public visibility implications, QR asset procedure, and feature flag rollback. Save test evidence and the list of remaining owner actions.
6. Delivery: prepare a clean commit or PR using the authorized repository workflow. If the user explicitly authorizes push to main and production deployment in this Claude Code session, perform those steps only after tests pass and protections allow. Keep public payment methods off until recipient accounts are owner-verified. Do not modify production data, send money or create provider accounts. Run smoke tests after any approved deployment.

Proceed through discover, implement, test and document without asking for routine decisions when the repo provides a clear precedent. When only live configuration is missing, complete the feature gated off and present all owner tasks together. Pause for a material schema change, recipient visibility ambiguity, existing irreversible change or authorization conflict.

## Acceptance

The user can visit /support when enabled, understand why contributions are optional, and select each independently enabled verified method. Missing account details must never render fake links, a random QR or private identifiers. When no configured method is available, nonfinancial actions still work. Free registration, approval, leaderboard, certificates and shop payments are unchanged. All release checklist cases are covered or explicitly reported as blocked/not run.

## Completion report

Return:
- Actual implementation paths and design/config decisions.
- Exact test commands and outcomes (including failures or tests not run).
- Responsive and accessibility verification.
- Commit/PR and deployment status if applicable.
- A compact checklist of owner-only prerequisites for enabling Buy Me a Coffee, GCash and PayPal.
- Rollback instructions.

Do not claim a contribution succeeded from a redirect or click. Do not claim an active payment provider or production release without verifying it.
