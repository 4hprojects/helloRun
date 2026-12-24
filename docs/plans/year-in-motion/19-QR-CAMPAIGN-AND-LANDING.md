# Promotional QR campaign and landing page

HelloRun Year in Motion v1.1 | Implementation specification | 2026-12-23

Every export can carry a branded promotional QR for a generic public Year in Motion landing page, not a user-specific profile. Proposed canonical URL https://hellorun.online/year-in-motion with stable year/campaign identifiers. Example: /year-in-motion?utm_source=summary_card&utm_medium=qr&utm_campaign=year_in_motion_2026. Resolve final internal routes in audit.
- Generate QR with existing qrcode package, sufficient contrast and quiet zone; scan from all export sizes and compressed screenshots. Never embed user ID, metric, secret, access token or external redirect.
- Public landing explains free HelloRun summary, shows clearly labeled illustrative preview, CTA Open My Year in Motion / Sign In. Existing auth return uses allowlisted internal path. Existing runner goes direct to own dashboard.
- Evergreen landing with year-specific context, accessible and mobile. Expired campaign maps to safe generic page, no broken QR after year rollover.
- Admin can enable/disable campaign, edit public copy via validated existing mechanisms and inspect anonymous aggregate stats. No arbitrary remote link.
- Distinguish URL visits from actual scans; UTM is attribution, not proof of physical scan. Reference: https://support.google.com/analytics/answer/10917952
