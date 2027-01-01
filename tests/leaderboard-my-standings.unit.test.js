'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const controller = require('../src/controllers/page/leaderboard.controller');

function call(req) {
  return new Promise((resolve) => {
    const res = {
      headers: {},
      statusCode: 200,
      setHeader(name, value) { this.headers[name] = value; },
      status(code) { this.statusCode = code; return this; },
      json(body) { resolve({ status: this.statusCode, body, headers: this.headers }); }
    };
    controller.getMyLeaderboardStandings(req, res);
  });
}

test.beforeEach(() => { process.env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED = 'true'; });
test.after(() => { process.env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED = ''; });

test('own standings need a session, ignore a supplied user id and are never cached', async () => {
  const response = await call({ session: {}, query: { events: 'a', userId: '507f1f77bcf86cd799439011' } });
  assert.equal(response.status, 401);
  assert.equal(response.headers['Cache-Control'], 'private, no-store');
});

test('the endpoint does not exist while the flag is off', async () => {
  process.env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED = '';
  assert.equal((await call({ session: { userId: 'u' }, query: { events: 'a' } })).status, 404);
});

test('the request is capped and validated', async () => {
  for (const events of ['', 'Bad Slug', Array.from({ length: 21 }, (_, i) => `e${i}`).join(',')]) {
    assert.equal((await call({ session: { userId: 'u' }, query: { events } })).status, 400, events);
  }
});

test('the public carousel asks for own standings only when told to', () => {
  const template = fs.readFileSync(path.join(__dirname, '../src/views/pages/partials/home-leaderboard-carousel.ejs'), 'utf8');
  const slides = [{
    type: 'standings', eventSlug: 'e', categoryKey: '5K', eventTitle: 'E', lifecycle: 'active', lifecycleLabel: 'Active',
    rankingExplanation: '', categoryLabel: '5K', href: '/x', eventHref: '/y',
    entries: Array.from({ length: 10 }, (_, i) => ({ rank: i + 1, runnerName: `R${i}`, primaryMetric: '1', secondaryMetric: '' }))
  }];
  const guest = ejs.render(template, { slides });
  assert.doesNotMatch(guest, /data-my-standings/);
  assert.match(guest, /home-leaderboard-table-compact/);
  assert.equal((guest.match(/<th scope="row"/g) || []).length, 10);
  assert.match(ejs.render(template, { slides, myStandings: true }), /data-my-standings/);
});
