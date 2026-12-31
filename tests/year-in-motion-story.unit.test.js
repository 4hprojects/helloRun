'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { aggregateYear } = require('../src/services/year-in-motion-aggregate.service');
const { buildRecapStory, findShareCard, formatRecapDate, safeArtwork } = require('../src/services/year-in-motion-story.service');
const activity = (id, type, extra = {}) => ({ _id: id, runnerId: 'owner', source: 'manual_upload', status: 'approved', runType: type, distanceKm: 5, runDate: '2026-06-01T00:00:00Z', ...extra });
const summary = (rows, extra = {}) => ({ ...aggregateYear({ owner: 'owner', year: 2026, rows, awards: [], ...extra }), period: 'Year to date', goal: { targetMeters: null, version: 0 } });
test('story puts dominant walking first, omits irrelevant cards and uses distinct active dates', () => {
  const s = summary([activity('run', 'run'), activity('walk1', 'walk'), activity('walk2', 'walk', { runDate: '2026-07-01T00:00:00Z' })]);
  const story = buildRecapStory(s);
  assert.equal(story.primaryActivity, 'walking');
  assert.deepEqual(story.cards.map(card => card.id), ['intro', 'walking', 'running', 'rhythm', 'highlights', 'closing']);
  assert.equal(s.metrics.activityActiveDays, 2);
  assert.equal(s.metrics.activeDays, 1);
  assert.equal(story.cards.find(card => card.id === 'rhythm').months.length, 12);
  assert.match(story.cards[0].facts[0].value, /June/);
  assert.equal(story.cards.find(card => card.id === 'highlights').facts.length, 2);
});
test('equal activity counts resolve by distance and then running', () => {
  assert.equal(buildRecapStory(summary([activity('run', 'run'), activity('walk', 'walk', { distanceKm: 6 })])).primaryActivity, 'walking');
  assert.equal(buildRecapStory(summary([activity('run', 'run'), activity('walk', 'walk')])).primaryActivity, 'running');
  assert.deepEqual(buildRecapStory(summary([activity('walk', 'walk')])).cards.filter(card => card.type === 'distance').map(card => card.id), ['walking']);
});
test('empty stories are honest and unavailable highlights are rejected', () => {
  const s = summary([]);
  assert.equal(buildRecapStory(s).primaryActivity, null);
  assert.match(buildRecapStory(s).cards[0].description, /No eligible approved runs or walks/);
  assert.throws(() => findShareCard(s, 'walking'), /no qualifying data/);
  for (const id of ['https://example.com', '../proof', 'intro', null]) assert.throws(() => findShareCard(s, id));
});
test('earned metadata is bounded, ordered deterministically and does not expose source references in cards', () => {
  const awards = ['d','c','b','a'].map(id => ({ id, year: 2026, name: `Badge ${id}`, earnedAt: '2026-07-01T00:00:00Z', imageUrl: 'javascript:bad' }));
  const completions = ['z','x','y','w'].map(key => ({ key, year: 2026, title: `Event ${key}`, date: '2026-07-01T00:00:00Z', href: '/events/approved-event' }));
  const s = summary([activity('private-source-id', 'run')], { awards, completions });
  assert.deepEqual(s.achievements.badges.map(b => b.id), ['a','b','c']);
  assert.deepEqual(s.achievements.events.map(e => e.id), ['w','x','y']);
  const story = buildRecapStory(s); const card = story.cards.find(card => card.id === 'achievements');
  assert.ok(card.badges.every(b => b.imageUrl === ''));
  assert.equal(JSON.stringify(story).includes('private-source-id'), false);
  assert.equal(card.events.length, 3);
});
test('goal versions and presentation metadata invalidate recap revision without changing running totals', () => {
  const s = summary([activity('run', 'run')], { awards: [{ id: 'award', year: 2026, name: 'Badge one' }] });
  const first = buildRecapStory(s).revision;
  assert.notEqual(buildRecapStory({ ...s, goal: { targetMeters: 10000, version: 1 } }).revision, first);
  assert.notEqual(buildRecapStory({ ...s, achievements: { ...s.achievements, badges: [{ name: 'Renamed badge', date: '' }] } }).revision, first);
  const goal = buildRecapStory({ ...s, goal: { targetMeters: 4000, version: 2 } }).cards.find(card => card.id === 'goal');
  assert.equal(goal.progress, 100);
  assert.match(goal.headline, /125%/);
});
test('dates preserve calendar values and use the runner timezone for earned instants', () => {
  assert.match(formatRecapDate('2026-01-01', 'America/Los_Angeles'), /January 1, 2026/);
  assert.match(formatRecapDate('2025-12-31T20:00:00Z', 'Asia/Manila'), /January 1, 2026/);
  assert.equal(formatRecapDate('invalid'), '');
  assert.equal(safeArtwork('https://foreign.invalid/tracking.png'), '');
  assert.equal(safeArtwork('/images/../private.png'), '');
  assert.equal(safeArtwork('/images/badges/hellorun-community.webp'), '/images/badges/hellorun-community.webp');
});
