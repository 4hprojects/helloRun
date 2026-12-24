'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Event = require('../src/models/Event');
const { renderEventDetailsContent } = require('../src/utils/event-public-view');
const { NEW_COPY, planUpdate, assertExpected } = require('../src/scripts/update-2027k-copy');

test('the 2027k copy gives no pace and mentions no price or merch sale', () => {
  const text = JSON.stringify(NEW_COPY);
  assert.doesNotMatch(text, /\b39\b|(per|a|each) (day|week|month)\b|weekly|monthly/i);
  assert.doesNotMatch(text, /PHP|₱|250/);
  assert.match(NEW_COPY.description, /^2,027 km in 2027\. Are you in\?/);
});

test('the 2027k copy fits the event fields and the guide renders as headings and lists', () => {
  const limit = (path) => Event.schema.path(path).options.maxlength;
  for (const field of ['tagline', 'description', 'eventDetailsMarkdown']) assert.ok(NEW_COPY[field].length <= limit(field), field);
  assert.ok(NEW_COPY.description.length <= 160, 'search results and shared links cut longer text');
  const html = renderEventDetailsContent(NEW_COPY.eventDetailsMarkdown);
  assert.equal((html.match(/<h2/g) || []).length, 5);
  assert.equal((html.match(/<li/g) || []).length, 11);
  assert.match(html, /<strong>50%:<\/strong> about 1,014 km/);
});

test('milestone distances match the badges runners earn', () => {
  for (const percent of [25, 50, 75]) {
    const km = Math.round((2027 * percent) / 100).toLocaleString('en-US');
    assert.ok(NEW_COPY.eventDetailsMarkdown.includes(`**${percent}%:** about ${km} km`), `${percent}%`);
  }
});

test('the update lists only changed fields and stops when the live text moved', () => {
  const live = { ...NEW_COPY, tagline: 'Old' };
  const plan = planUpdate(live);
  assert.deepEqual(Object.keys(plan.changes), ['tagline']);
  assert.equal(plan.current.tagline, 'Old');
  assert.doesNotThrow(() => assertExpected(plan.fingerprint, plan.fingerprint));
  assert.throws(() => assertExpected(planUpdate({ ...live, tagline: 'Edited' }).fingerprint, plan.fingerprint), /does not match/);
  assert.throws(() => assertExpected(plan.fingerprint, ''), /does not match/);
  assert.deepEqual(planUpdate(NEW_COPY).changes, {});
});
