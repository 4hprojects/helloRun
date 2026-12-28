# Codex Execution Plan: Phases, Gates and Decision Authority

## Operating rules
Start in Codex `/plan`. Read all six specs. Inspect git status, active branch, commits, project conventions and tests. Preserve unrelated user changes. Create a task plan and track it through completion. Codex has authority to decide among reasonable implementation options; do not ask routine preference questions. Investigate, choose, implement, test, and record reasons. No production deployment. Do not leave a half-done feature when correct completion is within scope.

## Branch and checkpoint policy
- Verify remote/upstream and repository identity. Prefer new descriptive feature branch from current base, e.g. `feat/event-experience-v2`, never force-push.
- If working tree contains unrelated changes, protect them; do not stash/overwrite blindly. Create isolated worktree or branch if appropriate.
- Commit coherently per completed phase when practical; keep a clean readable history.
- At completion push feature branch to `origin`. If branch protection and project conventions prefer PR, open PR only when tools/permissions allow and report URL. Do not merge/deploy automatically.

## Phase 0: Reconnaissance and baseline
Read files listed in `01_EXISTING_SYSTEM_AUDIT.md`, trace routes and data model, run existing relevant tests, document audit findings and changed plan. Explicitly check archived UX fixes, active feature flags and preview/published parity. Gate: audit report exists, scope/risk list and field matrix verified.

## Phase 1: Presentation refactor
Modernize public page hierarchy and CSS. Reuse `event-public-view.js` and existing EJS components; extract partials only where it improves maintainability. Retain all core links and event modules. One dominant action, short initial scan, high-priority facts, accurate conditional blocks. Gate: existing tests plus responsive and keyboard smoke checks, no broken registration links.

## Phase 2: Creation/edit/preview alignment
Update minimal create/edit helper copy; fix authoritative field mapping and duplicated structured output. Align public preview including draft restrictions. Ensure no migration needed; if a schema change is truly necessary, demonstrate backward compatibility and rollback plan. Gate: matrix tests for create/edit/preview/live; historic records remain renderable.

## Phase 3: Event format, pricing and lifecycle polish
Validate all event modes, challenge metric combinations supported, category capacity/waitlist, pricing/package/period options, authenticated and unauthenticated states, unavailable submission integrations, results and completed events. Fix presentation issues without rewriting domain business logic. Gate: test matrix from release plan green.

## Phase 4: Quality assurance, documentation and GitHub readiness
Run lint/format/unit/integration commands defined by repo; browser/e2e/manual responsive checks where available; security/XSS, accessibility, mobile sticky layering, metadata/schema and Core Web Vitals measurement when toolchain allows. Perform final diff review and repository-specific regression checks. Fix issues; update final report. Commit and push verified branch. Gate: clean status and pushed SHA, or accurate report for environment blockers.

## If Codex discovers divergence
- Existing implementation already satisfies part of spec: avoid redundant changes; demonstrate compliance with tests or evidence.
- Specs contradict current product behavior: preserve functioning domain logic and propose minimal visual adaptation, log decision.
- No browser available: run template/DOM/integration checks and report browser verification missing; don't claim screenshots or Lighthouse scores.
- Network, credentials or Git push unavailable: complete local work/tests and provide commit and exact blocker; never claim pushed.
- New severe defect found: fix within narrowly related scope and test; unrelated material issue goes into follow-up with severity.
- No user's response: default to reversible, backward-compatible, minimal code changes supported by local conventions.

## Mandatory per-phase report format
- Phase and acceptance criteria
- Exact files changed and why
- Tests run, command and result
- Observed risks and resolutions
- Decisions made without user involvement and rationale
- Remaining work and next phase

## Mandatory final completion report
- Executive outcome and confirmed scope delivered
- Base branch, feature branch, remote, last commit SHA and push result
- Files added/modified and functional descriptions
- Evidence for every event type and major lifecycle state
- Automated tests and manually inspected breakpoints
- Accessibility/security/SEO assessment and limitations
- Unresolved issues, known limitations, rollout/rollback instructions
- Explicit wording: `Ready for deployment review; not deployed.`
