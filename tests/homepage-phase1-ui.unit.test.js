'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { renderNav, renderNavFromOptions } = require('./helpers/render-nav');

const ROOT = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');

test('homepage hero presents the approved runner value proposition and CTAs', () => {
  const view = read('src/views/pages/home.ejs');

  assert.match(view, /Run anywhere\. <span class="highlight">Track every finish\.<\/span>/);
  assert.match(view, /submit your activity from your preferred tracking app/);
  assert.match(view, /keep your progress, results, rankings, and certificates in one place/);
  assert.match(view, /href="\/events" class="btn btn-primary">View Events/);
  assert.match(view, /href="\/signup" class="btn btn-outline">Sign Up Free/);
  assert.doesNotMatch(view, /hero-audience-paths/);
  assert.match(view, /href="\/signup\?role=runner" class="audience-action">Start Running/);
  assert.match(view, /href="\/signup\?role=organiser" class="audience-action">Create Events/);
});

test('homepage provides skip navigation and an addressable main landmark', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');

  // The skip link is rendered once for every page by layouts/nav.ejs.
  assert.match(read('src/views/layouts/nav.ejs'), /<a class="skip-link" href="#main-content">Skip to main content<\/a>/);
  assert.doesNotMatch(view, /Skip to main content/);
  assert.match(view, /<main class="home" id="main-content" tabindex="-1">/);
  assert.match(css, /\.home-skip-link:focus[\s\S]*transform: translateY\(0\)/);
});

test('returning runners receive a low-emphasis registration shortcut', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');

  assert.match(view, /class="hero-returning-user"/);
  assert.match(view, /Already registered\?/);
  assert.match(view, /href="\/my-registrations">Review your event entries/);
  assert.doesNotMatch(view, /hero-inline-action/);
  assert.match(css, /\.hero-returning-user > a[\s\S]*min-height: 44px/);
  assert.match(css, /\.hero-returning-user > a:focus-visible/);
});

test('mobile hero actions and returning-runner shortcut are centered', () => {
  const css = read('src/public/css/helloRun.css');

  assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.hero-cta-row\s*\{[\s\S]*justify-content: center/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.hero-cta-row \.btn\s*\{[\s\S]*justify-content: center;[\s\S]*text-align: center/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.hero-returning-user,[\s\S]*justify-items: center;[\s\S]*text-align: center/);
  assert.match(css, /@media \(max-width: 480px\)[\s\S]*\.hero-returning-user > a\s*\{[\s\S]*justify-content: center;[\s\S]*text-align: center/);
});

test('shared navigation keeps desktop icons a fixed size and reveals labels as a non-reflowing tooltip', () => {
  const nav = read('src/views/layouts/nav.ejs');
  const css = read('src/public/css/style.css');
  const mobileCss = read('src/public/css/mobile-nav.css');

  const guestNav = renderNav({ currentPath: '/about', isAuthenticated: false });
  for (const href of ['/', '/events', '/blog', '/leaderboard']) {
    assert.match(guestNav, new RegExp(`<a href="${href}" class="nav-icon-link nav-primary-link"`));
  }
  assert.match(css, /@media \(min-width: 901px\)[\s\S]*\.nav \.nav-icon-link\s*\{[\s\S]*width: 44px;[\s\S]*min-width: 44px;[\s\S]*max-width: none;[\s\S]*height: 44px/);
  assert.match(css, /\.nav \.nav-icon-link > svg\s*\{[\s\S]*flex: 0 0 20px/);
  // Desktop icons must not grow in place to reveal their label — that
  // reflowed sibling icons by an amount that varied with each label's
  // length, which is what made the row hard to hover across. The label
  // instead floats as a tooltip (base .nav-tooltip rules), unchanged in
  // layout, with a short reveal-only delay to reduce flicker while
  // sweeping across several icons.
  assert.doesNotMatch(css, /\.nav \.nav-icon-link:hover,[\s\S]{0,200}width: auto;[\s\S]{0,80}min-width: max-content;[\s\S]{0,80}padding-right: 16px/);
  assert.doesNotMatch(css, /\.nav \.nav-icon-link \.nav-tooltip\s*\{[\s\S]*position: static;[\s\S]*display: none/);
  assert.doesNotMatch(css, /animation: nav-label-reveal/);
  assert.doesNotMatch(css, /@keyframes nav-label-reveal/);
  assert.match(css, /\.nav \.nav-icon-link:hover \.nav-tooltip,[\s\S]*\.nav \.nav-icon-link:focus-within \.nav-tooltip\s*\{[\s\S]*transition-delay: 0\.12s/);
  // Home/Events/Blog/Leaderboard (.nav-primary-link) no longer get a
  // permanently visible label, active underline, or distinct hover lift —
  // they share the exact same fixed icon box, floating tooltip, and
  // active/hover background as every other nav item.
  assert.doesNotMatch(css, /\.nav-primary-link\s*\{/);
  assert.doesNotMatch(css, /\.nav-primary-link \.nav-tooltip/);
  assert.doesNotMatch(css, /\.nav-primary-link::after/);
  assert.doesNotMatch(css, /\.nav-links \.nav-primary-link:hover/);
  assert.match(css, /\.nav \.nav-icon-link\.is-active,[\s\S]*\.nav \.nav-icon-link\[aria-current="page"\]\s*\{[\s\S]*background: #fff7ed;[\s\S]*border-color: #fed7aa/);
  assert.match(css, /\.nav \.nav-notifications-link\s*\{[\s\S]*margin-right: 0\.7rem/);
  assert.match(css, /\.nav-notification-badge\s*\{[\s\S]*left: 25px/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.nav-links\.active[\s\S]*display: flex/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.nav-tooltip\s*\{[\s\S]*opacity: 1;[\s\S]*visibility: visible/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.nav \.nav-icon-link,[\s\S]*transition: none/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
  assert.match(mobileCss, /\.mobile-nav-tab > span\s*\{[\s\S]*display: none/);
  assert.match(mobileCss, /\.mobile-nav-tab\.is-active > span,[\s\S]*\.mobile-nav-tab-submit > span\s*\{[\s\S]*display: inline/);
  assert.match(mobileCss, /\.mobile-nav-tab\.is-active\s*\{[\s\S]*flex-grow: 1\.45;[\s\S]*flex-direction: row/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-width: 1280px\)[\s\S]*\.nav \.nav-user \.nav-username[\s\S]*clip-path: inset\(50%\)/);
  assert.match(css, /@media \(min-width: 901px\) and \(max-width: 1050px\)[\s\S]*\.nav \.logo > span[\s\S]*clip-path: inset\(50%\)/);

  for (const currentPath of ['/', '/events', '/blog', '/leaderboard']) {
    const html = renderNavFromOptions({
      locals: {
        currentPath,
        renderRunProofModal: false,
        isAuthenticated: false,
        flash: null
      }
    });
    const selectedPrimaryLinks = html.match(/class="[^"]*nav-primary-link[^"]*"[^>]*aria-current="page"/g) || [];
    assert.equal(selectedPrimaryLinks.length, 1, `${currentPath} should select exactly one primary link`);
  }
});

test('runner notification badge caps its visual count without losing the exact accessible count', () => {
  const nav = read('src/views/layouts/nav.ejs');
  const css = read('src/public/css/style.css');
  const render = (count) => renderNavFromOptions({
    locals: {
      currentPath: '/',
      renderRunProofModal: false,
      flash: null,
      csrfToken: 'test',
      runnerUnreadNotifications: count,
      isAuthenticated: true,
      isAdmin: false,
      isOrganizer: false,
      isApprovedOrganizer: false,
      isFullAdmin: false,
      user: { firstName: 'Runner', avatarUrl: '' }
    }
  });

  for (const count of [1, 9, 10, 99]) {
    const html = render(count);
    assert.match(html, new RegExp(`aria-label="Notifications, ${count} unread notification${count === 1 ? '' : 's'}"`));
    assert.match(html, new RegExp(`nav-notification-badge" aria-hidden="true">${count}<\\/span>`));
  }

  for (const count of [100, 12345]) {
    const html = render(count);
    assert.match(html, new RegExp(`aria-label="Notifications, ${count} unread notifications"`));
    assert.match(html, /nav-notification-badge" aria-hidden="true">99\+<\/span>/);
    assert.doesNotMatch(html, new RegExp(`nav-notification-badge"[^>]*>${count}<\\/span>`));
  }

  assert.doesNotMatch(render(0), /nav-notification-badge/);
  assert.match(render(0), /href="\/runner\/notifications"[^>]*aria-label="Notifications"/);
  assert.match(css, /\.nav-notification-badge\s*\{[\s\S]*z-index: 3;[\s\S]*box-sizing: border-box;[\s\S]*white-space: nowrap;[\s\S]*pointer-events: none/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.nav-notification-badge\s*\{[\s\S]*top: 50%;[\s\S]*right: 0\.7rem/);
});

test('runner, organizer, and admin mobile destinations retain accessible names and active-page semantics', () => {
  const nav = read('src/views/layouts/nav.ejs');
  const render = (locals) => renderNavFromOptions({
    locals: {
      currentPath: '/',
      renderRunProofModal: false,
      flash: null,
      csrfToken: 'test',
      runnerUnreadNotifications: 0,
      isAuthenticated: true,
      isAdmin: false,
      isOrganizer: false,
      isApprovedOrganizer: false,
      isFullAdmin: false,
      user: { firstName: 'Long Navigation Runner', avatarUrl: '' },
      ...locals
    }
  });

  const runner = render({ currentPath: '/runner/submissions' });
  assert.match(runner, /aria-label="Submission History" aria-current="page"/);
  assert.match(runner, /mobile-nav-tab is-active[^>]*aria-label="Submission History"[^>]*aria-current="page"/);

  const organizer = render({ currentPath: '/organizer/events/active-event', isApprovedOrganizer: true });
  assert.match(organizer, /aria-label="Organizer Events" aria-current="page"/);
  assert.match(organizer, /aria-label="Organizer Work Queue"/);

  const admin = render({ currentPath: '/admin/reviews', isAdmin: true, isFullAdmin: true });
  assert.match(admin, /aria-label="Admin Reviews" aria-current="page"/);
  assert.match(admin, /aria-label="Admin Communications"/);
});

test('login and account controls use concise labels and distinct restrained interaction states', () => {
  const css = read('src/public/css/style.css');
  const main = read('src/public/js/main.js');

  const guestNav = renderNav({ currentPath: '/', isAuthenticated: false });
  assert.match(guestNav, /aria-label="Log in to HelloRun" title="Log in"/);
  assert.match(guestNav, /<span class="nav-tooltip">Log in<\/span>/);
  assert.match(css, /\.nav \.nav-login-btn\[aria-current="page"\][\s\S]*font-weight: 750/);
  assert.match(css, /\.nav \.nav-auth-buttons\s*\{[\s\S]*padding-left: 0\.6rem;[\s\S]*border-left-color: #edf1f5/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.nav \.nav-auth-buttons \.nav-login-btn \{[\s\S]*min-height: 44px/);

  // Signed in: one account disclosure holding profile, install, workspace switch and log out.
  const memberNav = renderNav({
    currentPath: '/', isAuthenticated: true, isRunnerWorkspace: true, canUseOrganizerWorkspace: true,
    csrfToken: 'tok', user: { firstName: 'Runner' }
  });
  assert.match(memberNav, /<button type="button" class="nav-account-toggle" aria-expanded="false" aria-controls="nav-account-panel" data-account-toggle>/);
  const panel = memberNav.slice(memberNav.indexOf('id="nav-account-panel"'));
  assert.match(panel, /href="\/runner\/profile" class="nav-account-item"/);
  assert.match(panel, /data-pwa-install-action/);
  assert.match(panel, /action="\/workspace\/organizer"/);
  assert.match(panel, /<form action="\/logout" method="POST" class="logout-form">\s*<input type="hidden" name="_csrf" value="tok">\s*<button type="submit" class="nav-account-item nav-account-logout">/);
  assert.equal((memberNav.match(/data-pwa-install-action/g) || []).length, 1, 'one install control per screen');

  assert.match(css, /\.nav \.nav-account-logout:hover,[\s\S]*color: #b42318/);
  assert.match(css, /\.nav \.nav-account\[data-account-ready\] \.nav-account-panel:not\(\.is-open\) \{[\s\S]*?opacity: 0;[\s\S]*?visibility: hidden;[\s\S]*?pointer-events: none;/);
  assert.doesNotMatch(css, /\.nav \.nav-account\[data-account-ready\] \.nav-account-panel:not\(\.is-open\) \{\s*display: none;/);
  assert.match(main, /function initAccountMenu\(\)[\s\S]*event\.key === 'Escape' && isOpen\(\)\) setOpen\(false, \{ returnFocus: true \}\)/);
});

test('signup role intent is allowlisted, preselected, and reflected in organizer messaging', () => {
  const route = read('src/routes/authRoutes.js');
  const signup = read('src/views/auth/signup.ejs');

  assert.match(route, /value === 'runner' \|\| value === 'organiser'/);
  assert.match(route, /options\.formData \|\| \(requestedRole \? \{ role: requestedRole \} : null\)/);
  assert.match(signup, /selectedSignupRole === 'organiser'/);
  assert.match(signup, /Create Your Organizer Account/);
  assert.match(signup, /Publish virtual and on-site events/);
});

test('homepage fixes background ownership and exposes carousel status accessibly', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');
  const js = read('src/public/js/main.js');

  assert.match(css, /\.audience \{[\s\S]*background:[\s\S]*#f8fafc;/);
  assert.match(view, /aria-roledescription="carousel"/);
  assert.match(view, /data-carousel-status aria-live="polite" aria-atomic="true"/);
  assert.match(js, /Featured events page \$\{page \+ 1\} of \$\{pageCount\}/);
  assert.match(css, /\.featured-events-dot \{[\s\S]*width: 44px;[\s\S]*height: 44px/);
});

test('homepage blog keeps the newest posts with at most one organizer guide', () => {
  const { mergeHomepagePosts } = require('../src/controllers/page/home.controller');
  const post = (slug, publishedAt) => ({ slug, publishedAt });
  const runner = [post('r1', '2026-12-23'), post('r2', '2026-12-21'), post('r3', '2026-12-19'), post('r4', '2026-12-17')];

  assert.deepEqual(
    mergeHomepagePosts(runner, [post('g1', '2026-12-27'), post('g2', '2026-12-25')]).map((item) => item.slug),
    ['g1', 'r1', 'r2', 'r3']
  );
  assert.deepEqual(mergeHomepagePosts(runner, [post('old', '2026-12-01')]).map((item) => item.slug), ['r1', 'r2', 'r3', 'r4']);
  assert.deepEqual(mergeHomepagePosts([], []), []);
});

test('featured event controls stay outside the cards and hide when nothing scrolls', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');
  const js = read('src/public/js/main.js');

  assert.match(view, /data-carousel-controls hidden>[\s\S]*data-carousel-prev[\s\S]*data-carousel-dots[\s\S]*data-carousel-next/);
  assert.match(js, /controls\.hidden = pageCount <= 1/);
  assert.doesNotMatch(css, /\.featured-events-nav \{[^}]*position: absolute/);
  assert.match(css, /\.featured-event-description \{[^}]*-webkit-line-clamp: 3/);
});

test('audience section presents distinct runner and organizer journey cards', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');

  assert.match(view, /id="audienceTitle"/);
  assert.match(view, /Runner journey/);
  assert.match(view, /Organizer journey/);
  assert.match(view, /aria-label="Runner benefits"/);
  assert.match(view, /aria-label="Organizer benefits"/);
  assert.match(css, /\.audience-grid[\s\S]*grid-template-columns: repeat\(2[\s\S]*gap: 0;[\s\S]*overflow: hidden/);
  assert.match(css, /\.audience-card-runner[\s\S]*linear-gradient\(135deg, #7c2d12/);
  assert.match(css, /\.audience-card-organizer[\s\S]*background: #ffffff/);
  assert.match(css, /\.audience-card-runner \.audience-action[\s\S]*background: #ffffff/);
  assert.match(css, /@media \(max-width: 768px\)[\s\S]*\.audience-grid[\s\S]*grid-template-columns: 1fr/);
});

test('closing CTA actions use equal dimensions and balanced treatments', () => {
  const view = read('src/views/pages/home.ejs');
  const css = read('src/public/css/helloRun.css');

  assert.match(view, /href="\/signup" class="cta-action cta-action-primary">Start running today/);
  assert.match(view, /href="\/events" class="cta-action cta-action-secondary">View Events/);
  assert.match(css, /\.cta-action \{[\s\S]*width: 230px;[\s\S]*min-height: 52px[\s\S]*white-space: nowrap/);
  assert.match(css, /\.cta-action-primary \{[\s\S]*background: #ffffff/);
  assert.match(css, /\.cta-action-secondary \{[\s\S]*background: rgba\(255, 255, 255, 0\.08\)/);
});
