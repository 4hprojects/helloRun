'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const Blog = require('../src/models/Blog');
const User = require('../src/models/User');
const Event = require('../src/models/Event');
const pageController = require('../src/controllers/page.controller');
const blogController = require('../src/controllers/blog.controller');
const { getGuidesAndResources } = require('../src/services/blog-guides.service');
const { buildPublicBlogListPage } = require('../src/services/public-blog-list.service');
const { disableAdLocals } = require('../src/middleware/ad.middleware');
const { buildPublicEventSeo, isFinishedEvent } = require('../src/utils/event-public-view');

const ROOT = path.join(__dirname, '..');
const NOW = new Date('2026-12-28T00:00:00Z');

function chain(result) {
  const query = { then: (resolve, reject) => Promise.resolve(result).then(resolve, reject) };
  for (const method of ['populate', 'sort', 'skip', 'limit', 'select', 'lean']) query[method] = () => query;
  return query;
}

function mockBlog(t, { count = 0, categories = [] } = {}) {
  const queries = [];
  const record = (result) => (query) => { queries.push(query); return chain(result); };
  t.mock.method(Blog, 'find', record([]));
  t.mock.method(Blog, 'findOne', record(null));
  t.mock.method(Blog, 'aggregate', () => ({ exec: async () => [] }));
  t.mock.method(Blog, 'countDocuments', async (query) => { queries.push(query); return count; });
  t.mock.method(Blog, 'distinct', async (field, query) => { queries.push(query); return categories; });
  t.mock.method(User, 'findById', () => chain(null));
  return queries;
}

function mockResponse() {
  return {
    locals: {}, headers: {}, statusCode: 200, body: '',
    set(key, value) { this.headers[key] = value; return this; },
    setHeader(key, value) { this.headers[key] = value; },
    type() { return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    send(body) { this.body = body; return this; },
    render(view, data) { this.view = view; this.data = data; return this; }
  };
}

function assertOnlyIndexed(queries) {
  assert.ok(queries.length > 0);
  for (const query of queries) assert.match(JSON.stringify(query), /"searchIndexingStatus":"index"/);
}

test('blog listing, search, guides, trending and feed query only posts approved for indexing', async (t) => {
  const queries = mockBlog(t);
  const search = await buildPublicBlogListPage({ q: 'proof' });
  assert.equal(search.seo.robots, 'noindex, follow');
  const searchQuery = queries.find((query) => query.$or);
  assert.equal(searchQuery.$or.length, 6, 'search terms must not replace the review conditions');

  await buildPublicBlogListPage({});
  await getGuidesAndResources();
  const req = { query: {}, protocol: 'https', get: () => 'hellorun.test' };
  const trending = mockResponse();
  await blogController.getTrendingBlogs(req, trending);
  assert.equal(trending.statusCode, 200);
  const feed = mockResponse();
  await blogController.getBlogFeed(req, feed);
  assert.equal(feed.statusCode, 200);
  assertOnlyIndexed(queries);
});

test('homepage and related posts use the indexed-only query', () => {
  for (const file of ['home.controller.js', 'blog-public.controller.js']) {
    const source = fs.readFileSync(path.join(ROOT, 'src/controllers/page', file), 'utf8');
    assert.match(source, /Blog\.find\(getSearchIndexablePublicBlogQuery\(/);
    assert.doesNotMatch(source, /getEligiblePublicBlogQuery/);
  }
});

test('a noindex post still opens by direct URL without ads', async (t) => {
  const queries = mockBlog(t);
  const post = { _id: 'p1', slug: 'unreviewed', title: 'Unreviewed', status: 'published', contentHtml: '<p>Text</p>', authorId: { _id: 'a1' }, tags: [], category: 'Training', searchIndexingStatus: 'noindex' };
  Blog.findOne.mock.mockImplementation(() => chain(post));
  const res = mockResponse();
  res.locals = { user: { _id: 'a1' }, ads: { loadConsentScript: true, canRender: () => true } };
  t.mock.method(require('../src/models/BlogLike'), 'exists', async () => null);
  await pageController.getBlogPost({ params: { slug: 'unreviewed' }, headers: {}, session: {} }, res);
  assert.equal(res.view, 'pages/blog-post');
  assert.equal(res.headers['X-Robots-Tag'], 'noindex, follow');
  assert.equal(res.data.seo.robots, 'noindex, follow');
  assert.equal(res.locals.ads.loadConsentScript, false);
  assertOnlyIndexed(queries);
});

test('category pages need three approved posts to be indexed', async (t) => {
  mockBlog(t, { count: 2 });
  const load = () => buildPublicBlogListPage({ category: 'Community' }, { listingKind: 'category', categorySlug: 'community' });
  assert.equal((await load()).seo.robots, 'noindex, follow');
  Blog.countDocuments.mock.mockImplementation(async () => 3);
  assert.equal((await load()).seo.robots, '');
});

test('topic shortcuts appear only for categories with listed posts', () => {
  const source = fs.readFileSync(path.join(ROOT, 'src/views/pages/blog.ejs'), 'utf8');
  const nav = source.match(/<nav class="blog-topic-paths"[\s\S]*?<\/nav>/)[0];
  const html = ejs.render(nav, { categories: ['Virtual Run Guide'] });
  assert.match(html, /category\/virtual-run-guide/);
  assert.doesNotMatch(html, /category\/training/);
});

test('only events with a past end date are finished', () => {
  const past = { slug: 'past', eventEndAt: '2026-11-30T00:00:00Z' };
  const active = { slug: 'active', eventEndAt: '2026-12-31T00:00:00Z' };
  assert.equal(isFinishedEvent(past, NOW), true);
  assert.equal(isFinishedEvent(active, NOW), false);
  assert.equal(isFinishedEvent({ slug: 'open' }, NOW), false);
  assert.equal(isFinishedEvent(null, NOW), false);
  assert.equal(buildPublicEventSeo(past, '', NOW).robots, 'noindex, follow');
  assert.equal(buildPublicEventSeo(active, '', NOW).robots, '');
});

test('the sitemap omits finished events', async (t) => {
  mockBlog(t);
  t.mock.method(Event, 'find', () => chain([
    { slug: 'finished-event', eventEndAt: new Date(Date.now() - 86400000) },
    { slug: 'current-event', eventEndAt: new Date(Date.now() + 86400000) },
    { slug: 'open-ended-event' }
  ]));
  const res = mockResponse();
  await pageController.getSitemapXml({ protocol: 'https', get: () => 'hellorun.test', headers: {} }, res);
  assert.doesNotMatch(res.body, /finished-event/);
  assert.match(res.body, /current-event/);
  assert.match(res.body, /open-ended-event/);
});

test('event and leaderboard controllers apply the finished-event rule', () => {
  const read = (file) => fs.readFileSync(path.join(ROOT, 'src/controllers/page', file), 'utf8');
  assert.match(read('event.controller.js'), /if \(isFinishedEvent\(event, now\)\) \{\s*res\.setHeader\('X-Robots-Tag', 'noindex, follow'\);\s*disableAdLocals\(res\);/);
  assert.match(read('leaderboard.controller.js'), /robots: isFinished \? 'noindex, follow' : ''/);
});

test('disableAdLocals turns off scripts and placements', () => {
  const res = { locals: { ads: { publisherId: 'x', loadConsentScript: true, renderScript: true, canRender: () => true } } };
  disableAdLocals(res);
  assert.equal(res.locals.ads.loadConsentScript, false);
  assert.equal(res.locals.ads.renderScript, false);
  assert.equal(res.locals.ads.canRender(), false);
});

test('proof guides show recreated examples and link to both first-hand articles', () => {
  for (const name of ['how-to-submit-run-proof', 'valid-run-proof-guide', 'virtual-run-submission-rejection-guide']) {
    const { contentHtml } = require(`../src/content/${name}`).buildArticlePayload({ coverImageUrl: '/images/cover.webp' });
    const images = [...contentHtml.matchAll(/<img src="([^"]+)" alt="[^"]+"/g)].map((match) => match[1]);
    assert.ok(images.length >= 2, name);
    for (const image of images) assert.ok(fs.existsSync(path.join(ROOT, 'src/public', image)), image);
    for (const image of images) assert.match(image, /^\/images\/blog\/examples\//);
    assert.match(contentHtml, /href="\/blog\/virtual-run-proof-submission-lessons"/);
    assert.match(contentHtml, /href="\/blog\/common-gps-screenshot-problems-virtual-run"/);
  }
});
