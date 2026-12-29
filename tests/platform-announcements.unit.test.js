'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const { getActiveAnnouncement } = require('../src/config/platform-announcements');

const at = (value, yearInMotionEnabled = true) => getActiveAnnouncement({ now: new Date(value), yearInMotionEnabled });
const view = (name) => path.join(__dirname, '../src/views/runner', name);

test('year summary follows the December preview and January recap windows in Manila time', () => {
  assert.equal(at('2026-11-30T23:59:59+08:00'), null);
  assert.equal(at('2026-12-01T00:00:00+08:00').title, 'Your 2026 year-to-date preview');
  assert.equal(at('2027-01-01T00:00:00+08:00').title, 'Your 2026 full-year recap');
  assert.equal(at('2027-01-15T12:00:00+08:00').href, '/runner/year-in-motion?year=2026');
  assert.equal(at('2027-02-01T00:00:00+08:00'), null);
});

test('year summary stays hidden unless the feature is available to the account', () => {
  assert.equal(at('2026-12-15T12:00:00+08:00', false), null);
  assert.equal(getActiveAnnouncement({ now: new Date('2026-12-15T12:00:00+08:00') }), null);
});

test('a fixed announcement shows only inside its window', () => {
  const announcements = [{ id: 'notice', startsAt: '2027-03-01T00:00:00+08:00', endsAt: '2027-03-31T23:59:59+08:00',
    title: 'Title', message: 'Message', href: '/events', ctaLabel: 'Open' }];
  const read = (value) => getActiveAnnouncement({ now: new Date(value), announcements });
  assert.equal(read('2027-02-28T23:59:59+08:00'), null);
  assert.equal(read('2027-03-01T00:00:00+08:00').id, 'notice');
  assert.equal(read('2027-04-01T00:00:00+08:00'), null);
});

test('the card renders escaped text inside the dashboard hero, with no second copy below it', async () => {
  const html = await ejs.renderFile(view('partials/dashboard-announcement.ejs'), {
    announcement: { id: 'notice', title: '<b>x</b>', message: 'Message', href: '/events', ctaLabel: 'Open' }
  });
  assert.match(html, /href="\/events"/);
  assert.doesNotMatch(html, /<b>x<\/b>/);
  const dashboard = fs.readFileSync(view('dashboard.ejs'), 'utf8');
  const include = dashboard.indexOf('partials/dashboard-announcement');
  assert.ok(include > dashboard.indexOf('dashboard-header') && include < dashboard.indexOf('class="header-actions"'));
  assert.doesNotMatch(dashboard, /yimAnnouncement|yearInMotionAnnouncement/);
});
