'use strict';
// DB-free: every model and audit call is replaced before the router loads.
const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const ejs = require('ejs');
const { Window } = require('happy-dom');

const adminId = 'a'.repeat(24);
const runnerId = 'b'.repeat(24);
const audit = require('../src/services/critical-audit.service');
const auth = require('../src/middleware/auth.middleware');
const service = require('../src/services/year-in-motion.service');
const campaign = require('../src/services/year-in-motion-campaign.service');
const review = require('../src/services/year-in-motion-review.service');
const { Job } = require('../src/models/YearInMotion');
const view = path.join(__dirname, '../src/views/admin/year-in-motion.ejs');
const saved = { enabled: true, exportEnabled: false, campaignEnabled: false, analyticsEnabled: false, version: 3, publicCopy: 'Saved copy' };
const state = {};

const originals = [];
function replace(target, key, value) { originals.push([target, key, target[key]]); target[key] = value; }
let server;
let base;
before(async () => {
  replace(audit, 'recordCriticalAuditEvent', async () => { if (state.auditDown) throw new Error('ledger password leaked'); });
  replace(audit, 'recordCriticalAuditEventInBackground', () => {});
  replace(auth, 'requireAdmin', (req, res, next) => next());
  replace(auth, 'requireFullAdmin', (req, res, next) => next());
  replace(service, 'getSettings', async () => state.settings);
  replace(service, 'operatorEnabled', () => true);
  replace(service, 'runner', async () => ({}));
  replace(service.Settings, 'findOneAndUpdate', async (_filter, update) => { state.writes.push(update); return { version: 4 }; });
  replace(Job, 'aggregate', () => ({ option: async () => { if (state.panelsDown) throw new Error('down'); return []; } }));
  replace(Job, 'updateOne', async () => { if (state.jobRunning) throw Object.assign(new Error('duplicate'), { code: 11000 }); return {}; });
  replace(campaign, 'aggregates', async () => { if (state.panelsDown) throw new Error('down'); return []; });
  replace(review, 'reviewIdentity', async () => { throw service.fail('Source metrics conflict.', 409); });
  const app = express();
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, '../src/views'));
  app.use(express.urlencoded({ extended: true }));
  app.use((req, res, next) => {
    req.session = { userId: adminId, csrfToken: 'token' };
    Object.assign(res.locals, shell);
    next();
  });
  app.use(require('../src/routes/year-in-motion-admin.routes'));
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/admin/year-in-motion`;
});
after(async () => {
  await new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); });
  originals.reverse().forEach(([target, key, value]) => { target[key] = value; });
});
beforeEach(() => Object.assign(state, { settings: { ...saved }, writes: [], auditDown: false, panelsDown: false, jobRunning: false }));

const shell = { isAuthenticated: false, isAdmin: false, currentPath: '', ads: null, csrfToken: 'token', cspNonce: 'test',
  canUseAnalytics: false, canUseFunctionalStorage: false, cookiePreferences: { hasChoice: false } };
const parse = (html) => { const { document } = new Window(); document.write(html); return document; };
const render = async (overrides = {}) => parse(await ejs.renderFile(view, { ...shell, title: 'Year in Motion operations', settings: saved,
  health: { ...service.health }, jobs: [], analytics: [], operatorEnabled: true, message: null, failure: null, ...overrides }));
const post = (form, values) => fetch(`${base}/${form}`, { method: 'POST', redirect: 'manual', body: new URLSearchParams({ _csrf: 'token', ...values }) });
const badge = (doc) => doc.querySelector('.yim-admin-status .status-badge').textContent;

test('status separates live, blocked and off', async () => {
  assert.equal(badge(await render()), 'Live');
  assert.equal(badge(await render({ operatorEnabled: false })), 'Blocked by operator switch');
  assert.equal(badge(await render({ settings: { ...saved, enabled: false } })), 'Off');
});
test('metrics and events use plain labels and hide small counts', async () => {
  const doc = await render({ jobs: [{ _id: 'failed', count: 2 }], analytics: [{ day: '2026-12-28', campaign: 'yim-2026', event: 'CTA_click', count: null }] });
  const text = doc.querySelector('main').textContent;
  assert.match(text, /No data yet/);
  assert.match(text, /Campaign link opened/);
  assert.match(text, /Fewer than 5/);
  assert.doesNotMatch(text, /lastComputeMs|CTA_click/);
});
test('tools start collapsed and forms keep their field contract', async () => {
  const doc = await render();
  assert.equal(doc.querySelectorAll('details[open]').length, 0);
  const names = (form) => [...doc.querySelectorAll(`form[action$="/${form}"] [name]`)].map((field) => field.name);
  assert.deepEqual(names('settings'), ['_csrf', 'version', 'enabled', 'exportEnabled', 'campaignEnabled', 'analyticsEnabled', 'publicCopy', 'reason']);
  assert.deepEqual(names('recompute'), ['_csrf', 'runnerId', 'year', 'reason']);
  assert.deepEqual(names('identity'), ['_csrf', 'firstId', 'secondId', 'decision', 'reason']);
});
test('successful save redirects with a message', async () => {
  const response = await post('settings', { version: 3, enabled: 'on', publicCopy: 'New copy', reason: 'Approved change' });
  assert.equal(response.status, 302);
  assert.match(response.headers.get('location'), /type=success&msg=Rollout\+settings\+saved/);
  assert.equal(state.writes.length, 1);
});
test('invalid save keeps typed values, escaped, with the submitted version', async () => {
  const response = await post('settings', { version: 3, exportEnabled: 'on', publicCopy: '<script>bad</script>', reason: 'Typed reason' });
  assert.equal(response.status, 400);
  const html = await response.text();
  assert.doesNotMatch(html, /<script>bad/);
  const doc = parse(html);
  assert.equal(doc.querySelector('[name=exportEnabled]').checked, true);
  assert.equal(doc.querySelector('[name=enabled]').checked, false);
  assert.equal(doc.querySelector('[name=version]').value, '3');
  assert.equal(doc.querySelector('#rollout [name=reason]').value, 'Typed reason');
  assert.equal(state.writes.length, 0);
});
test('version conflict shows saved switches with the fresh version', async () => {
  const response = await post('settings', { version: 2, exportEnabled: 'on', publicCopy: 'Unsaved copy', reason: 'Typed reason' });
  assert.equal(response.status, 409);
  const doc = parse(await response.text());
  assert.equal(doc.querySelector('[name=version]').value, '3');
  assert.equal(doc.querySelector('[name=enabled]').checked, true);
  assert.equal(doc.querySelector('[name=exportEnabled]').checked, false);
  assert.equal(doc.querySelector('[name=publicCopy]').value, 'Saved copy');
  assert.match(doc.querySelector('#rollout').textContent, /Your unsaved copy: Unsaved copy/);
  assert.equal(state.writes.length, 0);
});
test('audit outage blocks the write without exposing the cause', async () => {
  state.auditDown = true;
  const response = await post('settings', { version: 3, publicCopy: 'New copy', reason: 'Approved change' });
  assert.equal(response.status, 503);
  const html = await response.text();
  assert.match(html, /could not be confirmed/);
  assert.doesNotMatch(html, /ledger password/);
  assert.equal(state.writes.length, 0);
});
test('failed panel queries leave rollout controls available', async () => {
  state.panelsDown = true;
  const response = await fetch(base);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /Job counts are unavailable/);
  assert.match(html, /Campaign counts are unavailable/);
  assert.match(html, /Save settings/);
});
test('recompute reports a running job instead of claiming a new one', async () => {
  const values = { runnerId, year: 2026, reason: 'Support case' };
  assert.match((await post('recompute', values)).headers.get('location'), /Recompute\+queued/);
  state.jobRunning = true;
  assert.match((await post('recompute', values)).headers.get('location'), /type=info&msg=.*already\+running/);
});
test('failed identity review opens its tool and keeps the decision', async () => {
  const response = await post('identity', { firstId: adminId, secondId: runnerId, decision: 'distinct', reason: 'Reviewed proof' });
  assert.equal(response.status, 409);
  const doc = parse(await response.text());
  assert.equal(doc.querySelector('#identity').hasAttribute('open'), true);
  assert.equal(doc.querySelector('#recompute').hasAttribute('open'), false);
  assert.equal(doc.querySelector('[name=decision] option[selected]').getAttribute('value'), 'distinct');
  assert.equal(doc.querySelector('[name=firstId]').value, adminId);
});
