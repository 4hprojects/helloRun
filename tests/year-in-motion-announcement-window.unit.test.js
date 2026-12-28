'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { announcementForDate } = require('../src/services/year-in-motion-announcement-window');

test('announcement windows follow Manila calendar and refer to the correct year', () => {
  assert.equal(announcementForDate(new Date('2026-11-30T15:59:59Z')), null);
  assert.deepEqual(announcementForDate(new Date('2026-11-30T16:00:00Z')), {
    year: 2026, period: 'preview', title: 'Your 2026 year-to-date preview',
    message: 'Explore your approved HelloRun activity so far. Your recap continues to update.',
    href: '/runner/year-in-motion?year=2026'
  });
  assert.equal(announcementForDate(new Date('2026-12-31T15:59:59Z')).period, 'preview');
  assert.equal(announcementForDate(new Date('2026-12-31T16:00:00Z')).period, 'recap');
  assert.equal(announcementForDate(new Date('2026-12-31T16:00:00Z')).year, 2026);
  assert.equal(announcementForDate(new Date('2027-01-31T16:00:00Z')), null);
  assert.equal(announcementForDate(new Date('2025-12-01T00:00:00Z')), null);
});
