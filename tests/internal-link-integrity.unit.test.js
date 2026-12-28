'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const {
  auditInternalLinks,
  extractLinks,
  extractRoutes,
  findShadowedRoutes,
  findSkipLinkFailure,
  matchesRoute
} = require('../src/scripts/audit-internal-links');
const { classify, extractExternalLinks } = require('../src/scripts/audit-external-links');
const { getCanonicalBlogSlug } = require('../src/utils/blog-canonical');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('every internal link, form action, and skip link in the repository resolves', () => {
  const result = auditInternalLinks();
  assert.ok(result.linkCount > 1000, 'the scan should find the repository links');
  assert.ok(result.routeCount > 400, 'the scan should find the repository routes');
  assert.deepEqual(result.failures, []);
});

test('route extraction reads prefixes, arrays, and methods', () => {
  const routes = extractRoutes("router.get('/', a);\nrouter.post(['/x', '/y/:id'], b);", '/organizer');
  assert.deepEqual(routes.map((route) => [route.method, route.path, route.line]), [
    ['get', '/organizer', 1], ['post', '/organizer/x', 2], ['post', '/organizer/y/:id', 2]
  ]);
});

test('links match by segment, with template output allowed to fill a segment', () => {
  const [link] = extractLinks('<a href="/events/<%= event.slug %>/shop?a=1#top">Shop</a>');
  assert.equal(matchesRoute('/events/:slug/shop', link.href), true);
  assert.equal(matchesRoute('/events/:slug', link.href), false);
  assert.equal(matchesRoute('/runner/profile', '/runner/achievements'), false);
});

test('forms and described actions keep their method', () => {
  assert.equal(extractLinks('<form method="POST" action="/a/b">')[0].method, 'post');
  assert.equal(extractLinks("{ href: '/a/b', method: 'post' }")[0].method, 'post');
  assert.equal(extractLinks("{ href: '/a/b', icon: 'x' }")[0].method, 'get');
});

test('a literal route after a matching parameter route is reported as shadowed', () => {
  const routes = extractRoutes("router.get('/blog/:slug', a);\nrouter.get('/blog/guides', b);");
  assert.equal(findShadowedRoutes(routes).length, 1);
  assert.equal(findShadowedRoutes([...routes].reverse()).length, 0);
});

test('pages with the shared navigation need one skip-link target', () => {
  const nav = "<%- include('../layouts/nav') %>";
  assert.match(findSkipLinkFailure(`${nav}<main>`, () => ''), /has no/);
  assert.equal(findSkipLinkFailure(`${nav}<main id="main-content">`, () => ''), '');
  assert.equal(findSkipLinkFailure(`${nav}<%- include('./body') %>`, () => '<main id="main-content">'), '');
  assert.equal(findSkipLinkFailure('<main>', () => ''), '');
});

test('workspace roots and blog hubs redirect instead of returning 404', () => {
  assert.match(read('src/routes/organizer.routes.js'), /router\.get\('\/', \(_req, res\) => res\.redirect\('\/organizer\/dashboard'\)\)/);
  assert.match(read('src/routes/admin.routes.js'), /router\.get\('\/', \(_req, res\) => res\.redirect\('\/admin\/dashboard'\)\)/);
  const pages = read('src/routes/pageRoutes.js');
  assert.ok(pages.indexOf("'/blog/guides'") > 0 && pages.indexOf("'/blog/guides'") < pages.indexOf("'/blog/:slug'"));
});

test('the retired valid-proof slug resolves to the published article', () => {
  assert.equal(getCanonicalBlogSlug('what-counts-as-valid-run-proof-for-a-virtual-event'), 'what-counts-as-valid-run-proof');
});

test('external results separate dead, blocked, moved, and working links', () => {
  assert.equal(classify('https://a.test/x', 404, 'https://a.test/x'), 'dead');
  assert.equal(classify('https://a.test/x', 403, 'https://a.test/x'), 'blocked');
  assert.equal(classify('https://a.test/x', 503, 'https://a.test/x'), 'unreachable');
  assert.equal(classify('https://a.test/x', 200, 'https://a.test/y'), 'moved');
  assert.equal(classify('https://a.test/x', 200, 'https://a.test/x/'), 'ok');
  assert.deepEqual(extractExternalLinks('<a class="x" href="https://a.test/?a=1&amp;b=2#c">x</a><a href="https://hellorun.online/">y</a>'), ['https://a.test/?a=1&b=2']);
});
