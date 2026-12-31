# HelloRun Support: implementation package

**Implemented and repository-verified; production/live verification pending** (December 31, 2026).
Owned by `SUPPORT-01` in [ROADMAP](../../ROADMAP.md). The files here are the original brief. Where the
build differs:

- Configuration is environment-only; there is no admin screen.
- `SUPPORT_GCASH_PAYMENT_URL` is not implemented, because no official GCash link domain is verified.
- The repository defines no Aqua Splash tokens, so the page uses the existing HelloRun tokens.
- No analytics events were added.

Operator guide: [support page](../../operations/support-page.md).

Version 1.0 | 31 December 2026 | Target: https://hellorun.online/support

## Objective

Introduce a voluntary platform-support page where runners, organizers and visitors can contribute via Buy Me a Coffee, GCash or PayPal. Keep existing free access and event eligibility unchanged. This is platform support, not payment for registration, merchandise, leaderboard advantages or certificates.

## Package

1. `CLAUDE_CODE_PROMPT.md` — start here; agent execution and release instructions.
2. `SUPPORT_PAGE_SPEC.md` — product requirements, page copy, UX and placement.
3. `TECHNICAL_IMPLEMENTATION.md` — configuration, integration, security and operational details.
4. `TEST_AND_RELEASE_CHECKLIST.md` — acceptance tests, release gates and rollback.

Copy the Markdown documents into a new feature-plan directory under the repository's current docs convention. Do not overwrite existing instructions or plans. Read repository AGENTS.md, CLAUDE.md and current project documentation first.

## Repository grounding

A limited GitHub code-search inspection on 31 December 2026 identified `4hprojects/helloRun`, default branch `main`, at indexed revision `65c3ed62862487a590f5ad4a217c24d625a5e340`.

- [Existing footer](https://github.com/4hprojects/helloRun/blob/65c3ed62862487a590f5ad4a217c24d625a5e340/src/views/layouts/footer.ejs)
- [Existing page controller pattern](https://github.com/4hprojects/helloRun/blob/65c3ed62862487a590f5ad4a217c24d625a5e340/docs/implementation/related-events.md)
- [Current roadmap](https://github.com/4hprojects/helloRun/blob/65c3ed62862487a590f5ad4a217c24d625a5e340/docs/ROADMAP.md)
- [Payment verification guidelines](https://github.com/4hprojects/helloRun/blob/65c3ed62862487a590f5ad4a217c24d625a5e340/docs/operations/payment-verification.md)
- [Public homepage](https://hellorun.online/) and [About](https://hellorun.online/about)

Search found existing event/merchandise payment workflows, including GCash-related configuration and receipt review. No HelloPay or Buy Me a Coffee match was returned. This is not proof that those integrations do not exist. Claude Code must inspect the latest checkout and reconcile the plan with actual code. No code or production configuration has been changed by this package.

## Scope decisions

- Phase 1: lightweight public support page with external links and a verified GCash QR or link. Use deployment configuration and existing settings patterns, avoiding new database tables unless the repo already has a suitable platform settings model.
- No account sign-in, proof uploads, payment transaction creation, receipt OCR, email confirmation, automatic financial totals, membership tiers or gateway API/webhooks in phase 1.
- Buy Me a Coffee is an external provider option and a coffee-themed CTA, not a compulsory fee. No active provider account, payment link, number, QR or exchange-rate assumptions are supplied.
- A future HelloPay integration may centralize contributions once available. Do not build or assume such an integration now.
- Publish support solicitation only when the owner verifies recipient accounts and approves public display and applicable provider/account eligibility. The code can ship with the page disabled until configuration is ready.
