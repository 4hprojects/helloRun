'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { Window } = require('happy-dom');

const { buildRunnerProfilePresentation } = require('../src/services/runner-profile-presentation.service');

const ROOT = path.join(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

function renderConnections({ viewer = true, connection = {} } = {}) {
  const p = buildRunnerProfilePresentation({
    user: { email: 'runner@example.test' }, profileData: {}, profileCompleteness: {},
    stravaPrivateViewerEnabled: viewer, stravaConnection: connection
  });
  const source = read('src/views/runner/partials/profile-main.ejs');
  const start = source.lastIndexOf('<% if (p.connection.viewerEnabled ||', source.indexOf('id="integrations"'));
  const end = source.indexOf('<section class="runner-profile-group" id="account"');
  const window = new Window();
  window.document.body.innerHTML = ejs.render(source.slice(start, end), { p, _csrfToken: 'token' });
  return { section: window.document.getElementById('integrations'), navigation: p.navigation.map((item) => item.href) };
}

test('a refused connection offers reconnect and delete', () => {
  const { section, navigation } = renderConnections({ connection: { connected: false, needsReconnect: true } });
  assert.match(section.textContent, /Reconnect needed/);
  assert.ok(section.querySelector('[data-open-strava-connect-confirm]'));
  assert.ok(section.querySelector('form[data-strava-disconnect-form] input[name="_csrf"]'));
  assert.equal(section.querySelector('[data-load-private-strava]'), null);
  assert.ok(navigation.includes('#integrations'));
});

test('connection data can be deleted while the viewer is switched off', () => {
  for (const connection of [{ connected: true, scope: 'activity:read,read' }, { connected: false, needsReconnect: true }]) {
    const { section } = renderConnections({ viewer: false, connection });
    assert.ok(section.querySelector('form[data-strava-disconnect-form]'));
    assert.equal(section.querySelector('a[href*="/connect"]'), null);
  }
  assert.equal(renderConnections({ viewer: false }).section, null);
});

test('a live connection shows the permission granted and no event-proof promise', () => {
  const { section } = renderConnections({ connection: { connected: true, scope: 'activity:read,read' } });
  assert.match(section.textContent, /Permission you granted: Read your Strava activities/);
  assert.match(section.textContent, /shown only to you/);
  assert.ok(section.querySelector('[data-load-private-strava]'));
  assert.doesNotMatch(section.textContent, /COROS MCP|Partner API|automatic(?:ally)? submit/i);
});

test('both confirmation dialogs exist for a refused connection', () => {
  const shell = read('src/views/runner/profile.ejs');
  assert.match(shell, /if \(stravaConnection\.connected \|\| stravaConnection\.needsReconnect\)[\s\S]{0,120}stravaDisconnectConfirmModal/);
});

test('the admin page renders counts and is limited to administrators', () => {
  assert.match(read('src/routes/admin.routes.js'), /router\.get\('\/integrations', requireAdmin, adminController\.renderIntegrations\)/);
  const jobs = { pending: 1, processing: 0, failed: 2, exhausted: 0, oldestAt: null };
  const template = read('src/views/admin/integrations.ejs').replace(/<%- include\([\s\S]*?\) %>/g, '');
  const html = ejs.render(template, {
    title: 'x', formatDateTime: String,
    health: {
      providers: [{ label: 'Strava', flag: 'STRAVA_PRIVATE_VIEWER_ENABLED', flagOn: false, available: [] }],
      readiness: 'disabled', subscriptionCheckOn: false,
      connections: { connected: 3, revoked: 1, disconnected: 0 }, revocations: jobs, webhooks: jobs,
      receipts: { queued: 1, completed: 4, exhausted: 1, manual_action_required: 0, not_needed: 0 },
      needsAttention: 1, quota: { limits: null, usage: null, observedAt: null, backoffUntil: null }
    }
  });
  assert.match(html, /1 access removal could not be confirmed/);
  assert.match(html, /No Strava requests since/);
});
