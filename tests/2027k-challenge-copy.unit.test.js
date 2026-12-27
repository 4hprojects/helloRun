'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const Event = require('../src/models/Event');
const { buildPublicEventView, renderEventDetailsContent } = require('../src/utils/event-public-view');
const { MERCHANDISE_PHOTOS, HERO_PHOTO_FILES } = require('../src/content/events/2027k-hellorun-challenge');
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

const IMAGES = MERCHANDISE_PHOTOS.map(({ alt }, index) => ({ url: `https://cdn.example.test/${index}.webp`, key: `k${index}`, alt }));
const HERO = { wideUrl: 'https://cdn.example.test/wide.webp', phoneUrl: 'https://cdn.example.test/phone.webp' };
const live = (change = {}) => new Event({ ...NEW_COPY, 'finisherMerchandise.imageItems': IMAGES, heroPhoto: HERO, ...change });

test('the update lists only changed fields and stops when the live text moved', () => {
  const plan = planUpdate(live({ tagline: 'Old' }));
  assert.deepEqual(plan.changes, { tagline: NEW_COPY.tagline });
  assert.equal(plan.current.tagline, 'Old');
  assert.doesNotThrow(() => assertExpected(plan.fingerprint, plan.fingerprint));
  assert.throws(() => assertExpected(planUpdate(live({ tagline: 'Edited' })).fingerprint, plan.fingerprint), /does not match/);
  assert.throws(() => assertExpected(plan.fingerprint, ''), /does not match/);
  assert.deepEqual(planUpdate(live()).changes, {});
});

test('the update publishes the approved photos once, and an older backup leaves merch alone', () => {
  const event = live({ 'finisherMerchandise.imageItems': [{ url: 'https://cdn.example.test/old.webp', key: 'old', alt: 'Finisher medal' }] });
  assert.deepEqual(planUpdate(event).photos, MERCHANDISE_PHOTOS);
  assert.equal(planUpdate(live()).photos, null);
  const restored = planUpdate(event, { tagline: 'Before' });
  assert.deepEqual([restored.changes, restored.photos], [{ tagline: 'Before' }, null]);
  for (const { file } of MERCHANDISE_PHOTOS) assert.ok(fs.existsSync(path.join(__dirname, '../docs/campaigns/2027k-merch', file)), file);
});

test('the merch preview says it cannot be ordered yet and matches the agreed prices', () => {
  const event = live();
  event.finisherMerchandise.enabled = true;
  const offer = buildPublicEventView(event.toObject()).merchandiseOffer;
  assert.equal(offer.availabilityLabel, 'Coming soon');
  assert.deepEqual(offer.items.map((item) => [item.name, item.priceLabel]), [
    ['Participant shirt', '₱599'], ['Medal', '₱599'], ['Medal + finisher shirt', '₱1,099']
  ]);
  assert.match(offer.items[1].shippingNote, /verified finish\. If you do not finish, the participant shirt ships after January 14, 2028/);
  for (const item of offer.items.slice(1)) assert.match(item.description, /do not finish, you receive the participant shirt instead/);
  assert.match(offer.note, /cannot order yet/);
  assert.doesNotMatch(JSON.stringify(offer), /international|I covered|PayPal/i);

  event.finisherMerchandise.orderingState = 'open';
  assert.deepEqual(buildPublicEventView(event.toObject()).merchandiseOffer.items, []);
});

test('the update adds the hero photo once and clears the short name that hides the goal', () => {
  const plan = planUpdate(live({ shortTitle: '2027k Challenge', heroPhoto: undefined }));
  assert.deepEqual([plan.changes, plan.heroPhotos], [{ shortTitle: '' }, HERO_PHOTO_FILES]);
  assert.equal(planUpdate(live()).heroPhotos, null);
  assert.deepEqual(planUpdate(live(), plan.current).changes, { shortTitle: '2027k Challenge', heroPhoto: { wideUrl: '', phoneUrl: '' } });
  for (const file of Object.values(HERO_PHOTO_FILES)) assert.ok(fs.existsSync(path.join(__dirname, '../docs/campaigns/2027k-launch', file)), file);
});

test('only an event with a hero photo leaves the banner background', () => {
  const view = (heroPhoto) => buildPublicEventView({ title: 'Run', bannerImageUrl: 'https://cdn.example.test/b.webp', heroPhoto });
  assert.equal(view().heroPhoto, null);
  assert.equal(view({ wideUrl: '', phoneUrl: '' }).heroPhoto, null);
  assert.equal(view().heroImageUrl, 'https://cdn.example.test/b.webp');
  assert.deepEqual(view(HERO).heroPhoto, HERO);
  assert.equal(view({ wideUrl: HERO.wideUrl }).heroPhoto.phoneUrl, HERO.wideUrl);
  const source = fs.readFileSync(path.join(__dirname, '../src/views/pages/event-details.ejs'), 'utf8');
  assert.match(source, /if \(!details\.heroPhoto\) \{ %> style="--event-hero-image/);
  assert.match(source, /<img src="<%= details\.heroPhoto\.wideUrl %>" alt="" fetchpriority="high"/);
});
