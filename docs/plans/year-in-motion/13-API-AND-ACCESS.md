# Proposed HTTP contracts

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Map to existing route naming/response style in audit. Proposed endpoints:
| Method | Path | Access / purpose |
|---|---|---|
| GET | /runner/year-in-motion?year=2026 | Runner session, dashboard |
| GET | /api/runner/year-in-motion/:year | Owner-only summary |
| GET | /runner/year-in-motion/:year/recap | Owner-only recap |
| GET | /runner/year-in-motion/:year/studio | Owner-only composer |
| PUT/DELETE | /api/runner/year-in-motion/:year/goal | Owner, CSRF |
| POST | /api/runner/year-in-motion/:year/export | Owner, CSRF, quota |
| GET | /year-in-motion | Public generic campaign page |
| GET | /year-in-motion/c/:code | Known campaign only, fixed internal redirect |
| GET/POST | /admin/year-in-motion/... | Existing scoped admin permissions |
Summary DTO: year, timezone, asOf, status, policyVersion, revision, metrics, months, highlights, coverage, goal (optional), allowedActions. No arbitrary user ID from client; derive owner from authenticated session. Validate year, template, dimensions, field keys, version, theme, campaign code. 400 invalid, 401 unauthenticated, 403 unauthorized or non-enumerating 404, 409 stale version, 429 limited, 503 temporary. Private responses no-store; generic landing cacheable. Mutation CSRF, same-origin controls and consistent error schema; never return internal identifiers or proof URLs in exports.
