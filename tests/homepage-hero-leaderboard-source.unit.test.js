const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const ROOT = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
const PARTIAL = path.join(ROOT, 'src/views/pages/partials/home-leaderboard-carousel.ejs');
const render = (slides) => ejs.renderFile(PARTIAL, { slides });

const base = {
  eventTitle: 'Tom & Bea <Run>',
  eventSlug: 'run',
  eventHref: '/events/run',
  lifecycle: 'active',
  lifecycleLabel: 'Active',
  dateLabel: 'Dec 1, 2026 – Dec 31, 2026',
  modeLabel: 'Virtual',
  distanceLabel: '10K',
  registrationHelper: 'Registration closes in 2 days.',
  isRegistrationOpen: true,
  isRegistrationClosed: false
};
const standings = {
  ...base,
  type: 'standings',
  href: '/events/run/leaderboard?distance=10K',
  categoryLabel: '10K',
  rankingExplanation: 'Ranked by fastest verified time.',
  lastUpdatedAt: '2026-12-20T08:00:00Z',
  lastUpdatedLabel: 'Dec 20, 2026',
  entries: [{ rank: 1, runnerName: 'Ari S.', primaryMetric: '00:44:00', secondaryMetric: '4:24/km' }]
};
const eventOnly = { ...base, type: 'event', hasVerifiedResults: false };

test('homepage hero includes the carousel only when slides exist', () => {
  const view = read('src/views/pages/home.ejs');
  assert.match(view, /homeLeaderboardSlides\.length \? ' has-leaderboard' : ''/);
  assert.match(view, /if \(homeLeaderboardSlides\.length\)[\s\S]*include\('\.\/partials\/home-leaderboard-carousel'/);
});

test('three slides render standings, event details and hidden-until-ready controls', async () => {
  const html = await render([standings, eventOnly, { ...eventOnly, lifecycle: 'upcoming', lifecycleLabel: 'Upcoming' }]);

  assert.equal((html.match(/data-leaderboard-slide /g) || []).length, 3);
  assert.equal((html.match(/data-leaderboard-dot /g) || []).length, 3);
  assert.match(html, /data-leaderboard-controls hidden/);
  assert.match(html, /aria-label="Pause automatic slides"/);
  assert.match(html, /<caption>Top verified standings for/);
  assert.match(html, /View full standings/);
  assert.match(html, />Join event</);
  assert.match(html, /No verified results yet\.[\s\S]*Be the first on the board\./);
  assert.match(html, /View &amp; register/);
  assert.match(html, /Tom &amp; Bea &lt;Run&gt;/);
  assert.doesNotMatch(html, /<Run>/);
});

test('a single slide renders without carousel controls', async () => {
  const html = await render([standings]);
  assert.doesNotMatch(html, /data-leaderboard-carousel|data-leaderboard-controls|aria-roledescription/);
});

test('closed registration removes joining prompts', async () => {
  const closed = { isRegistrationOpen: false, isRegistrationClosed: true };
  const html = await render([{ ...standings, ...closed }, { ...eventOnly, ...closed }]);
  assert.doesNotMatch(html, /Join event|View &amp; register|Be the first/);
  assert.match(html, /<span>View event<\/span>/);
});

test('event slides show a banner only when the event has one', async () => {
  assert.match(await render([{ ...eventOnly, bannerUrl: '/uploads/run.webp' }]), /<img src="\/uploads\/run\.webp" alt=""/);
  assert.doesNotMatch(await render([eventOnly]), /<img/);
});

test('withheld standings do not claim there are no results', async () => {
  const html = await render([{ ...eventOnly, hasVerifiedResults: true }]);
  assert.match(html, /Standings are not available yet\./);
  assert.doesNotMatch(html, /No verified results yet/);
});

test('homepage controller degrades leaderboard failures without failing the page', () => {
  const controller = read('src/controllers/page/home.controller.js');
  assert.match(controller, /getHomepageLeaderboardSlides\(\{ now \}\)\.catch[\s\S]*return \[\];/);
});

test('homepage leaderboard is not tied to one event', () => {
  assert.doesNotMatch(read('src/services/leaderboard.service.js'), /2026k-hellorun-challenge/);
});

test('carousel script supports pausing, reduced motion and track-only scrolling', () => {
  const js = read('src/public/js/main.js');
  const source = js.slice(js.indexOf('function initLeaderboardCarousel'));
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /track\.scrollTo/);
  assert.match(source, /slide\.inert = /);
  assert.match(source, /IntersectionObserver/);
  assert.doesNotMatch(source, /\.scrollIntoView\(/);
});

test('homepage CSS keeps the balanced hero, AA highlight colour and left-aligned underline', () => {
  const css = read('src/public/css/helloRun.css');
  assert.match(css, /\.highlight\s*\{\s*color: var\(--home-orange\)/);
  assert.match(css, /\.section-title-left::after\s*\{\s*left: 0;\s*transform: none/);
  assert.match(css, /\.hero-container\.has-leaderboard\s*\{[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\) 430px/);
  assert.match(css, /@media \(max-width: 1199px\)[\s\S]*\.hero-container\.has-leaderboard\s*\{\s*display: block/);
  assert.match(css, /\.home-leaderboard-track\s*\{[\s\S]*?scroll-snap-type: x mandatory/);
  assert.match(css, /\.home-leaderboard-control,\s*\.home-leaderboard-dot\s*\{[\s\S]*?width: 44px;\s*height: 44px/);
  assert.match(css, /\.home-leaderboard-link\s*\{[^}]*min-height: 44px/);
  assert.doesNotMatch(css, /max-height: 314px/);
});
