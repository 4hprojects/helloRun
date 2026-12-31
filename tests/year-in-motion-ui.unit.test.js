'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');
const { aggregateYear, formatMetric } = require('../src/services/year-in-motion-aggregate.service');
const { METRICS, SIZES, normalizeDesign } = require('../src/services/year-in-motion.service');
const { buildRecapStory } = require('../src/services/year-in-motion-story.service');
const summary = aggregateYear({ owner: 'a', year: 2026, rows: [], awards: null });
const locals = { buildRecapStory, title: 'Year in Motion', summary: { ...summary, period: 'Year to date', goal: { version: 0, targetMeters: null } },
  user: { firstName: '<script>bad</script>' }, formatMetric, metricLabels: METRICS, sizes: SIZES, design: normalizeDesign(), designVersion: 0,
  currentYear: 2026, exportsEnabled: true, isAuthenticated: false, isAdmin: false, currentPath: '', ads: null,
  csrfToken: 'test', cspNonce: 'test', canUseAnalytics: false, canUseFunctionalStorage: false, cookiePreferences: { hasChoice: false } };
test('private dashboard renders truthful empty state, year form, all months and goal ownership copy', async () => {
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/runner/year-in-motion/dashboard.ejs'), locals);
  assert.match(html, /Your year starts with an approved run/);
  assert.match(html, /Private to you/);
  assert.match(html, /Monthly numbers/);
  assert.match(html, /does not enroll you in an event/);
  assert.doesNotMatch(html, /<script>bad/);
});
test('recap supports keyboard next/back/replay without timers or autoplay', async () => {
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/runner/year-in-motion/recap.ejs'), locals);
  const window = new Window();
  window.document.write(html);
  window.eval(fs.readFileSync(path.join(__dirname, '../src/public/js/year-in-motion.js'), 'utf8'));
  const doc = window.document;
  assert.equal(doc.querySelector('[data-slide-status]').textContent, 'Card 1 of 2');
  doc.querySelector('[data-slide-next]').click();
  assert.equal(doc.querySelector('[data-slide-status]').textContent, 'Card 2 of 2');
  doc.querySelector('[data-slide-replay]').click();
  assert.equal(doc.querySelector('[data-slide-back]').disabled, true);
  window.happyDOM.abort();
});
test('incomplete coverage never presents an unqualified unique run total', async () => {
  for (const view of ['dashboard', 'recap']) {
    const html = await ejs.renderFile(path.join(__dirname, `../src/views/runner/year-in-motion/${view}.ejs`), { ...locals, summary: { ...locals.summary, status: 'incomplete' } });
    assert.match(html, view === 'dashboard' ? /confirmed approved runs; coverage incomplete/ : /Confirmed totals only/);
    assert.doesNotMatch(html, /unique approved runs/);
  }
});
test('service worker never caches private summaries, settings or image downloads', async () => {
  const vm = require('node:vm');
  const handlers = {};
  let cacheCalls = 0;
  let networkCalls = 0;
  const context = { URL, Response, self: { location: { origin: 'https://hellorun.online' }, addEventListener: (name, handler) => { handlers[name] = handler; } },
    caches: { open: async () => { cacheCalls += 1; throw new Error('Private route entered static cache.'); } },
    fetch: async () => { networkCalls += 1; return new Response('private fixture'); } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/public/sw.js'), 'utf8'), context);
  for (const [route, method] of [['/api/runner/year-in-motion/2026', 'GET'], ['/api/runner/year-in-motion/2026/design', 'GET'], ['/api/runner/year-in-motion/2026/goal', 'PUT'], ['/api/runner/year-in-motion/2026/export', 'POST']]) {
    let intercepted = false;
    handlers.fetch({ request: { url: `https://hellorun.online${route}`, method, mode: 'cors' }, respondWith: () => { intercepted = true; } });
    assert.equal(intercepted, false);
  }
  let navigation;
  handlers.fetch({ request: { url: 'https://hellorun.online/runner/year-in-motion', method: 'GET', mode: 'navigate' }, respondWith: (promise) => { navigation = promise; } });
  assert.equal(await (await navigation).text(), 'private fixture');
  assert.equal(networkCalls, 1);
  assert.equal(cacheCalls, 0);
});

test('dashboard and recap show walking separately and explain partial badge coverage', async () => {
  const mixed = aggregateYear({ owner: 'a', year: 2026, rows: [
    { _id: 'run', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'run', distanceKm: 5, runDate: '2026-06-01T00:00:00Z' },
    { _id: 'walk', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 3, runDate: '2026-07-01T00:00:00Z' }
  ], awards: [{ id: 'confirmed', year: 2026 }, { id: 'unresolved', year: 2026, unavailable: true }] });
  for (const view of ['dashboard', 'recap', 'studio']) {
    const html = await ejs.renderFile(path.join(__dirname, `../src/views/runner/year-in-motion/${view}.ejs`), { ...locals, summary: { ...mixed, period: 'Year to date', goal: { targetMeters: 10000, version: 1 } }, metricLabels: { ...METRICS, badges: 'Confirmed badges' } });
    const window = new Window(); window.document.write(html);
    const text = window.document.body.textContent;
    assert.match(text, /Walking|walking/);
    if (view !== 'studio') { assert.match(text, /3 km/); assert.match(text, /5 km/); assert.match(text, /not your full badge count/); }
    if (view === 'dashboard') { assert.match(text, /50%/); assert.match(text, /Monthly walking numbers/); }
    window.happyDOM.abort();
  }
});
test('a walking-only year is not presented as an empty year', async () => {
  const walking = aggregateYear({ owner: 'a', year: 2026, rows: [{ _id: 'walk', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 3, runDate: '2026-07-01T00:00:00Z' }], awards: [] });
  for (const view of ['dashboard', 'recap']) {
    const html = await ejs.renderFile(path.join(__dirname, `../src/views/runner/year-in-motion/${view}.ejs`), { ...locals, summary: { ...walking, goal: locals.summary.goal } });
    assert.doesNotMatch(html, /Your year starts with|No eligible runs or walks yet/);
    assert.match(html, /unique approved walks|unique approved walks, counted once/);
  }
});
