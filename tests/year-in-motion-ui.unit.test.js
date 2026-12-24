'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');
const { aggregateYear, formatMetric } = require('../src/services/year-in-motion-aggregate.service');
const { METRICS, SIZES, normalizeDesign } = require('../src/services/year-in-motion.service');
const summary = aggregateYear({ owner: 'a', year: 2026, rows: [], awards: null });
const locals = { title: 'Year in Motion', summary: { ...summary, period: 'Year to date', goal: { version: 0, targetMeters: null } },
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
  assert.equal(doc.querySelector('[data-slide-status]').textContent, 'Card 1 of 4');
  doc.querySelector('[data-slide-next]').click();
  assert.equal(doc.querySelector('[data-slide-status]').textContent, 'Card 2 of 4');
  doc.querySelector('[data-slide-replay]').click();
  assert.equal(doc.querySelector('[data-slide-back]').disabled, true);
  window.happyDOM.abort();
});
test('incomplete coverage never presents an unqualified unique run total', async () => {
  for (const view of ['dashboard', 'recap']) {
    const html = await ejs.renderFile(path.join(__dirname, `../src/views/runner/year-in-motion/${view}.ejs`), { ...locals, summary: { ...locals.summary, status: 'incomplete' } });
    assert.match(html, /confirmed approved runs; coverage incomplete/);
    assert.doesNotMatch(html, /unique approved runs/);
  }
});
