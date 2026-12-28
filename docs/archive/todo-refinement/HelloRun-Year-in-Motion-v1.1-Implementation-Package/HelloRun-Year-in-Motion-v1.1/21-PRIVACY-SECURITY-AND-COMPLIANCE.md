# Privacy, security and external data boundaries

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Private by default. Do not publish a personal summary automatically. Runner owns privacy toggles, download previews and deletion. Any future hosted artifact must be separately opt-in, revocable, unguessable, noindex, bounded retention and reviewed before enablement. Consent alone does not override provider contracts.
- README restricts Strava API activities to athlete private viewer; do not reuse connected records in Year in Motion aggregates, Studio, exports, public views, challenge progress, analytics or achievements. No Strava data copied into a new store. Audit legacy provider residues and follow existing owner-controlled remediation process, not a new destructive cleanup.
- Authorize owner every request, deny by default, existing session and CSRF, validated inputs, output escaping, safe redirects, no public object buckets, rate limits, request limits, log redaction. Private pages no-store; no PWA cache of personal summaries; no PII in OG tags, URLs, analytics or Sentry.
- Respect account deletion and existing retention policies. On revocation/delete, invalidate caches and remove controlled artifacts; external copies cannot be recalled. Review privacy notice and user-facing scope with owner before launch.
- Test IDOR, CSRF, cross-session cache, injection, malicious aliases, unsafe redirect, revoked share, permissions for admin, data provenance, role escalation, no external tracking on opt-out.
References: https://www.strava.com/legal/api (effective 2026-06-01); https://support.strava.com/en-us/articles/15401608-api-agreement-update-how-data-appears-on-3rd-party-apps ; https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
