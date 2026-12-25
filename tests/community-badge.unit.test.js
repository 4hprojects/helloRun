const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');

const User = require('../src/models/User');
const communityBadge = require('../src/services/community-badge.service');
const runnerController = require('../src/controllers/runner.controller');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const DEFINITION = { id: 'def-1', name: 'HelloRun Community', is_active: true };
const MONGO_ID = '64b000000000000000000001';

function setup({ definition = DEFINITION, awards = [[]], inserted = [{ id: 'award-1' }], notify, audit, runnerUserId = 'app-1' } = {}) {
  const calls = { insert: 0, upsert: [], notify: [], audit: [] };
  let awardRead = 0;
  const sql = async (strings) => {
    const query = strings.join('?');
    if (query.includes('FROM badge_definitions')) return definition ? [definition] : [];
    if (query.includes('INSERT INTO user_badges')) { calls.insert += 1; return inserted; }
    if (query.includes('FROM user_badges')) return awards[Math.min(awardRead++, awards.length - 1)];
    throw new Error(`Unexpected query: ${query}`);
  };
  return {
    calls,
    deps: {
      sql,
      resolveAppUserId: async () => runnerUserId,
      upsertBadgeDefinition: async (payload) => { calls.upsert.push(payload); return DEFINITION; },
      logBadgeAudit: async (input) => { calls.audit.push(input); if (audit) await audit(); },
      notifyBadgeEarned: async (...args) => { calls.notify.push(args); if (notify) await notify(); }
    }
  };
}

test('first claim awards, audits, and notifies once', async () => {
  const { calls, deps } = setup();
  assert.deepEqual(await communityBadge.claimCommunityBadge(MONGO_ID, deps), { status: 'awarded', userBadgeId: 'award-1' });
  assert.equal(calls.insert, 1);
  assert.equal(calls.audit.length, 1);
  assert.equal(calls.notify.length, 1);
  assert.equal(calls.notify[0][1].user_badge_id, 'award-1');
  assert.equal(calls.upsert.length, 0, 'an existing definition must not be rewritten');
});

test('a missing definition is created without points or email', async () => {
  const { calls, deps } = setup({ definition: null });
  await communityBadge.claimCommunityBadge(MONGO_ID, deps);
  assert.equal(calls.upsert.length, 1);
  assert.equal(calls.upsert[0].points, 0);
  assert.equal(calls.upsert[0].emailNotificationLevel, 'none');
});

test('a repeat claim returns the existing badge without notifying again', async () => {
  const { calls, deps } = setup({ awards: [[{ id: 'award-0', verification_status: 'verified' }]] });
  assert.deepEqual(await communityBadge.claimCommunityBadge(MONGO_ID, deps), { status: 'already_awarded', userBadgeId: 'award-0' });
  assert.equal(calls.insert, 0);
  assert.equal(calls.notify.length, 0);
});

test('a claim that loses the insert race returns the winning badge', async () => {
  const { calls, deps } = setup({ inserted: [], awards: [[], [{ id: 'award-2', verification_status: 'verified' }]] });
  assert.deepEqual(await communityBadge.claimCommunityBadge(MONGO_ID, deps), { status: 'already_awarded', userBadgeId: 'award-2' });
  assert.equal(calls.notify.length, 0);
});

test('revoked badges and inactive definitions are not awarded', async () => {
  for (const options of [
    { awards: [[{ id: 'award-0', verification_status: 'revoked' }]] },
    { definition: { ...DEFINITION, is_active: false } }
  ]) {
    const { calls, deps } = setup(options);
    assert.equal((await communityBadge.claimCommunityBadge(MONGO_ID, deps)).status, 'unavailable');
    assert.equal(calls.insert, 0);
    assert.equal(calls.upsert.length, 0);
  }
});

test('audit and notification failures do not fail a stored award', async () => {
  const fail = async () => { throw new Error('down'); };
  const { deps } = setup({ notify: fail, audit: fail });
  assert.equal((await communityBadge.claimCommunityBadge(MONGO_ID, deps)).status, 'awarded');
});

test('a runner without a PostgreSQL record is reported as an error', async () => {
  const { calls, deps } = setup({ runnerUserId: null });
  await assert.rejects(communityBadge.claimCommunityBadge(MONGO_ID, deps));
  assert.equal(calls.insert, 0);
});

async function callController(t, claim, { userId = MONGO_ID } = {}) {
  const updates = [];
  t.mock.method(User, 'findById', async () => ({ _id: MONGO_ID, role: 'runner', emailVerified: true, accountStatus: 'active' }));
  t.mock.method(User, 'updateOne', async (...args) => { updates.push(args); });
  t.mock.method(communityBadge, 'claimCommunityBadge', claim);
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await runnerController.claimCommunityBadge({ session: { userId } }, res);
  return { res, updates };
}

test('controller hides the promotion only after a confirmed award', async (t) => {
  const { res, updates } = await callController(t, async () => ({ status: 'awarded', userBadgeId: 'award-1' }));
  assert.deepEqual(res.body, { success: true, badgeUrl: '/badges/award-1' });
  assert.equal(updates.length, 1);
  assert.ok(updates[0][1].$set.communityBadgeClaimedAt instanceof Date);
});

test('controller keeps the promotion claimable when the award fails', async (t) => {
  const { res, updates } = await callController(t, async () => { throw new Error('postgres down'); });
  assert.equal(res.statusCode, 503);
  assert.equal(updates.length, 0);
});

test('controller reports unavailable badges and missing sessions', async (t) => {
  const unavailable = await callController(t, async () => ({ status: 'unavailable', userBadgeId: '' }));
  assert.equal(unavailable.res.statusCode, 409);
  assert.equal(unavailable.updates.length, 0);
  t.mock.restoreAll();
  const loggedOut = await callController(t, async () => assert.fail('must not claim'), { userId: null });
  assert.equal(loggedOut.res.statusCode, 401);
});

function renderCard(locals) {
  const view = read('src/views/runner/dashboard.ejs');
  const start = view.indexOf('<% if (locals.showCommunityCard) { %>');
  const end = view.indexOf("<%- include('partials/dashboard-active-journey') %>");
  assert.ok(start > 0 && end > start);
  return ejs.render(view.slice(start, end), locals);
}

test('card renders only while unclaimed and does not trade a follow for the badge', () => {
  assert.equal(renderCard({ showCommunityCard: false }).trim(), '');
  const html = renderCard({ showCommunityCard: true, csrfToken: 'token-1' });
  assert.match(html, /data-csrf-token="token-1"/);
  assert.match(html, /data-claim-community-badge[^>]*disabled/);
  assert.doesNotMatch(html.replace(/<[^>]+>/g, ' '), /follow|\blike\b/i);
});

function element(attributes = {}, children = {}) {
  const listeners = {};
  return {
    attributes, hidden: false, disabled: false, textContent: '', href: '', focused: false,
    getAttribute: (name) => attributes[name] ?? null,
    querySelector: (selector) => children[selector] || null,
    querySelectorAll: (selector) => children[selector] || [],
    addEventListener: (type, handler) => { listeners[type] = handler; },
    fire: (type, event = {}) => listeners[type]?.(event),
    focus() { this.focused = true; }
  };
}

function bootCard({ storage = new Map(), fetch } = {}) {
  const links = ['instagram', 'facebook'].map((name) => element({ 'data-community-visit': name }, { '[data-visited-label]': element() }));
  const parts = {
    '[data-community-visit]': links,
    '[data-claim-community-badge]': Object.assign(element(), { disabled: true }),
    '[data-community-status]': element(),
    '[data-community-offer]': element(),
    '[data-community-badge-link]': Object.assign(element(), { hidden: true }),
    '#dashboard-social-title': element(),
    '[data-dismiss-social-follow]': element()
  };
  const card = element({ 'data-campaign-version': '2', 'data-csrf-token': 'token-1' }, parts);
  const context = vm.createContext({
    document: { readyState: 'loading', addEventListener() {}, querySelector: () => card },
    window: { localStorage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } },
    fetch
  });
  vm.runInContext(read('src/public/js/runner-dashboard.js'), context);
  context.setupSocialFollowCard();
  return { card, links, storage, claim: parts['[data-claim-community-badge]'], parts };
}

test('claim unlocks only after both visits, which survive a reload', () => {
  const first = bootCard();
  first.links[0].fire('click');
  assert.equal(first.claim.disabled, true);
  first.links[0].fire('click');
  assert.equal(first.claim.disabled, true, 'visiting one page twice is not enough');

  const reloaded = bootCard({ storage: first.storage });
  assert.equal(reloaded.claim.disabled, true);
  reloaded.links[1].fire('click');
  assert.equal(reloaded.claim.disabled, false);
});

test('successful claim sends the CSRF token and shows the badge link', async () => {
  let request;
  const ui = bootCard({ fetch: async (...args) => { request = args; return { ok: true, json: async () => ({ success: true, badgeUrl: '/badges/award-1' }) }; } });
  ui.links.forEach((link) => link.fire('click'));
  await ui.claim.fire('click');
  assert.equal(request[0], '/runner/community-badge/claim');
  assert.equal(request[1].headers['x-csrf-token'], 'token-1');
  assert.equal(ui.parts['[data-community-offer]'].hidden, true);
  assert.equal(ui.parts['[data-community-badge-link]'].hidden, false);
  assert.equal(ui.parts['[data-community-badge-link]'].href, '/badges/award-1');
  assert.equal(ui.parts['#dashboard-social-title'].focused, true);
});

test('failed claim, including an HTML error page, can be retried', async () => {
  const ui = bootCard({ fetch: async () => ({ ok: false, json: async () => { throw new SyntaxError('html'); } }) });
  ui.links.forEach((link) => link.fire('click'));
  await ui.claim.fire('click');
  assert.equal(ui.claim.disabled, false);
  assert.match(ui.parts['[data-community-status]'].textContent, /try again/);
  assert.equal(ui.parts['[data-community-offer]'].hidden, false);
});

test('claim route is authenticated and rate limited', () => {
  assert.match(read('src/routes/runner.routes.js'),
    /router\.post\('\/runner\/community-badge\/claim', requireAuth, communityBadgeLimiter, runnerController\.claimCommunityBadge\)/);
});
