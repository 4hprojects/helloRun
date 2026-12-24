'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Event = require('../src/models/Event');
const { buildPublicEventView, renderEventDetailsContent } = require('../src/utils/event-public-view');
const { NEW_COPY, planUpdate, assertExpected } = require('../src/scripts/update-2027k-copy');

test('the 2027k copy gives no pace and mentions no price or merch sale', () => {
  const { tagline, description, eventDetailsMarkdown, faqItems } = NEW_COPY;
  const text = JSON.stringify({ tagline, description, eventDetailsMarkdown, faqItems });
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

const IMAGES = [{ url: 'https://cdn.example.test/1.webp', key: 'k1', alt: 'Bronze medal' }, { url: 'https://cdn.example.test/2.webp', key: 'k2', alt: 'Black finisher shirt' }];
const live = (change = {}) => new Event({ ...NEW_COPY, 'finisherMerchandise.imageItems': [IMAGES[0]], ...change });

test('the update lists only changed fields and stops when the live text moved', () => {
  const plan = planUpdate(live({ tagline: 'Old' }));
  assert.deepEqual(plan.changes, { tagline: NEW_COPY.tagline });
  assert.equal(plan.current.tagline, 'Old');
  assert.doesNotThrow(() => assertExpected(plan.fingerprint, plan.fingerprint));
  assert.throws(() => assertExpected(planUpdate(live({ tagline: 'Edited' })).fingerprint, plan.fingerprint), /does not match/);
  assert.throws(() => assertExpected(plan.fingerprint, ''), /does not match/);
  assert.deepEqual(planUpdate(live()).changes, {});
});

test('the update removes the old shirt photo only, and an older backup leaves merch alone', () => {
  const event = live({ 'finisherMerchandise.imageItems': IMAGES });
  assert.deepEqual(planUpdate(event).changes, { 'finisherMerchandise.imageItems': [IMAGES[0]] });
  assert.throws(() => planUpdate(live({ 'finisherMerchandise.imageItems': [IMAGES[1]] })), /No merchandise photo/);
  assert.deepEqual(planUpdate(event, { tagline: 'Before' }).changes, { tagline: 'Before' });
});

test('the merch preview says it cannot be ordered yet and matches the agreed prices', () => {
  const event = live();
  event.finisherMerchandise.enabled = true;
  const offer = buildPublicEventView(event.toObject()).merchandiseOffer;
  assert.equal(offer.availabilityLabel, 'Coming soon');
  assert.deepEqual(offer.previewItems.map((item) => [item.name, item.priceLabel]), [
    ['Challenger shirt', '₱599'], ['Medal', '₱599'], ['Medal + finisher shirt', '₱1,099']
  ]);
  assert.match(offer.previewItems[1].shippingNote, /verified finish, or after January 14, 2028/);
  assert.match(offer.note, /cannot order yet/);
  assert.doesNotMatch(JSON.stringify(offer), /international|I covered|PayPal/i);

  event.finisherMerchandise.orderingState = 'open';
  assert.deepEqual(buildPublicEventView(event.toObject()).merchandiseOffer.previewItems, []);
});
