# Product and UI specification

## Goals and audience

- Help visitors understand why the project needs voluntary support.
- Provide a straightforward contribution route without requiring registration or payment proof.
- Give runners and organizers ways to help without spending money.
- Preserve access, impartiality and trust in HelloRun's free events and running records.

## Information architecture

| Surface | Placement |
|---|---|
| /support | Public, server-rendered page, when enabled |
| Shared public footer | Support HelloRun link under the existing suitable section |
| Homepage | Small, nonintrusive support CTA near existing community/about content or above the footer |
| Mobile | Same information and actions, cards stacked without horizontal scrolling |
| Admin | Existing administrator settings or documented deployment configuration; no public settings endpoint |

Do not add a global sticky prompt, checkout interruption, registration gate, recurring donation request, or forced pop-up. Keep primary event discovery and registration actions prominent. Do not add links to private/minimal admin layouts unnecessarily.

## Page copy (approved draft direction)

### Support HelloRun

Help us build a better running community.

HelloRun started as a personal project combining a passion for running and software development. Today, it continues to grow as a platform for runners, running clubs, and event organizers.

Our goal is to make running events and challenges more accessible while providing tools that help you track your progress, achieve your goals, and celebrate your accomplishments.

If you enjoy using HelloRun, consider supporting its continued development by buying us a coffee or making a voluntary contribution.

### Where your support goes

Your contributions will help us:

- Maintain website hosting and infrastructure.
- Develop new features and improve existing ones.
- Organize more free running events and challenges.
- Improve activity tracking and AI-assisted activity validation.
- Provide a better experience for runners and event organizers.
- Support the long-term sustainability of HelloRun.

### Ways to support us

Only render verified, enabled methods. The copy for enabled cards is:

| Method | Description | CTA |
|---|---|---|
| Buy Me a Coffee | Support our development with a virtual cup of coffee. | Buy Us a Coffee |
| GCash | Send a voluntary contribution in Philippine pesos. | Support via GCash |
| PayPal | Make a contribution through PayPal, where available. | Support via PayPal |

Suggested contributions: ₱50, ₱100, ₱250, ₱500, or any amount you choose. These are optional examples, not payable invoices, minimums or a conversion quote. Provider limits and denominations may apply. Avoid selectable amount buttons unless the provider actually supports passing the amount safely and the behavior has been verified. PayPal and Buy Me a Coffee manage their own currencies and confirmation.

Every contribution, regardless of the amount, is appreciated.

Supporting HelloRun is entirely optional. You can continue enjoying our free features and events without making a contribution.

### Support beyond financial contributions

You can also help HelloRun grow by:

- Joining our running events and challenges.
- Inviting your friends and running clubs.
- Sharing HelloRun on social media.
- Providing feedback and suggesting improvements.
- Organizing your own running events through the platform.

Thank you for being part of the HelloRun community.

Actions: Browse Events (existing events route), Share HelloRun (native share with copy-link fallback), Contact Us (existing contact route, if available). Use actual verified routes.

### Frequently asked questions

- Is support required? No. It does not change your access to free features or events.
- Does contributing affect my rankings, activity approvals or certificates? No. All event rules and verification requirements apply normally.
- Is this a registration or merchandise payment? No. Contributions are separate. Use the official event or shop payment flow for those purchases.
- How do I know whether my contribution went through? Check the confirmation from the payment provider or your wallet. For a transfer concern, use the existing HelloRun contact channel. HelloRun does not automatically verify or issue a receipt for these transfers in this release.

Do not claim that contributions are tax deductible, charitable donations, guaranteed refunds, or that a particular allocation is audited. Do not publish unsupported totals, testimonials or fixed funding goals.

## Layout and visual direction

Use current HelloRun EJS components, actual brand tokens and typography. Keep HelloRun Orange as the main color, with Aqua Splash (2027 theme) accents where the repo defines them. Do not invent new hex values or replace the existing theme. Match dark mode if supported.

- Hero: headline, short supporting text and one CTA that scrolls to available support methods (or the nonfinancial section if none are enabled).
- Support methods: cards with recognizable method names, concise descriptions and buttons. Use locally approved provider artwork only if already available or authorized; text labels suffice.
- GCash: inline expandable panel or separate section with verified QR, recipient display name if approved, instructions and a usable same-device fallback. A keyboard-accessible copy button is allowed only for a public-approved identifier/link.
- Funding-purpose list: accessible list, simple icons only if the codebase already uses them.
- Nonfinancial actions and FAQ below.
- No people or stock images required. Do not generate an artistic QR code. Keep text legible, spacing consistent, keyboard focus visible and links descriptive. Test zoom, narrow screens and screen-reader order.

## Provider experience

Buy Me a Coffee / PayPal: open exact owner-approved HTTPS payment destination. Make clear that the visitor is continuing to an external provider. Do not imply that clicking confirms payment.

GCash: scan the official approved QR from another device, or follow an approved mobile-friendly payment link or manually copy an approved recipient identifier if provided. Verify recipient in the wallet before confirming. Do not display QR-only instructions for visitors on the same device. No automatic proof collection. If only QR is available, explain saving the QR and using the wallet's import feature only if supported; otherwise offer another payment option.

If financial methods are temporarily unavailable, omit all misleading payment actions. Show: "Financial support options are not available right now. You can still help by joining an event, sharing HelloRun or sending us feedback."

## SEO

Title: Support HelloRun | Help Us Build a Better Running Community
Description: Support HelloRun's running community and continued platform development through voluntary contributions, or help by sharing, joining events and providing feedback.
Canonical: https://hellorun.online/support once public and enabled.
Use existing Open Graph, sitemap, page title and metadata conventions. No new external tracking scripts.
