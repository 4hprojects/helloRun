# PWA Blog Guide Release

- **Article:** `/blog/what-is-pwa-how-hellorun-works`
- **State:** repository-complete on January 2, 2027; not deployed and not published
- **Source:** owner-approved package (blog content and phased plan, January 2027)

## Claim evidence

| Claim | Evidence |
|---|---|
| Installable, dedicated window, icons | `src/public/manifest.webmanifest` |
| Install button only when the browser allows it; iOS guidance | `src/public/js/pwa.js`, `src/public/css/pwa.css` |
| Static assets cached; HTML and API never cached; no offline writes | `src/public/sw.js` |
| Update notice with user-chosen refresh | `showUpdatePrompt` in `pwa.js` |
| Offline page when a page cannot load | `sw.js`, `offline.html` |
| Virtual, onsite and hybrid events; accumulated progress; leaderboards; organizer tools | `hellorun-platform-guide.js` capability tests |
| Monthly and annual challenges | Active Quest 2027 series, 2027k challenge |
| Badges and certificates only where configured | `how-it-works.ejs` |
| HTTPS | live site |
| iOS "Open as Web App" and "Edit Actions" | Apple Support, checked January 2, 2027 |

## Assets

All under `src/public/images/blog/`. Captures were taken signed out from production
on January 2, 2027; no personal data appears.

| File | What it is |
|---|---|
| `covers/what-is-pwa-how-hellorun-works.webp` | 1500 × 600 composed cover using the project logo and a real home-page capture |
| `pwa-guide/website-desktop.webp` | 1280-wide browser capture |
| `pwa-guide/website-phone.webp` | emulated iPhone-width capture |
| `pwa-guide/iphone-install-guidance.webp` | HelloRun's own guidance dialog, emulated iPhone, with the centring fix applied |

The repository defines no Aqua Splash tokens. The cover uses brand orange and the
aqua already used by the Kickstart Run 2027 artwork.

## Changes to the approved article

- Added three captioned screenshots.
- iOS step 4 now says how to add "Add to Home Screen" when it is missing.
- Added links to events, leaderboard and organizer application.
- "Further reading" renamed "Official sources and further reading" (house rule).
- Apple link replaced with its current address and title.

## Code changes

- Article module, registry, seed list, index-candidate list.
- Install button partial, shown on this article only; no new JavaScript.
- Table, figure and button styles.
- `.pwa-install-guidance` now centres (the global margin reset had pinned it top-left).
- `src/scripts/approve-blog-indexing.js`: records the indexing review for a published
  candidate, which the admin screen cannot do. The owner approved indexing on January 2.

## Verification before release

- `npm run test:unit`: 3600 passed; see the pull
  request for CI.
- `lint:check`, `format:check`, `docs:check`, `adsense:validate-content-links`: passed.
- Isolated local server, Chrome: 320, 390, 768 and 1440 px with no page overflow,
  one H1, no broken images; table scrolls inside its own region.
- Install states: iOS guidance by keyboard, simulated Chromium prompt only on click,
  hidden once installed or unsupported, hidden without JavaScript.
- With the service worker active, only `/offline.html` is cached outside static
  folders, and a failed navigation shows it.
- Publish and indexing rehearsed against the loopback database.

**Not tested:** physical Android, iPhone or iPad; a real Chromium install prompt;
Firefox, Safari and Edge; Facebook and Instagram in-app browsers; screen readers.
The plan's ten-minute pauses between phases were not observed.

## Release

1. Merge after CI, then deploy the merge SHA in HelloDeploy.
2. Confirm the cover URL returns 200 on production.
3. Dry run, then apply:

```bash
npm run blog:create-adsense -- --slug what-is-pwa-how-hellorun-works
npm run blog:create-adsense -- --slug what-is-pwa-how-hellorun-works --apply --confirm-editorial-review
node src/scripts/approve-blog-indexing.js what-is-pwa-how-hellorun-works --evidence "<note>"
node src/scripts/approve-blog-indexing.js what-is-pwa-how-hellorun-works --evidence "<note>" --apply
```

4. Check the page, images, links, metadata, `/blog`, the sitemap, `/healthz` and `/readyz`.

## Rollback

Archive the one post in the admin blog screen. Revert the merge commit only if the
template or styles regress.

## Owner tasks

1. Deploy the merge SHA in HelloDeploy. Expected: the cover URL returns 200.
2. Install HelloRun on a real Android phone, iPhone and computer, following the
   article. Expected: the steps match what you see.
3. Open the site from a Facebook or Instagram link. Expected: "open in Chrome or
   Safari" advice still applies.

## Found, not changed

The live `tempo-run-vs-interval-run` article has no table: the default sanitizer
removes `<table>`.
