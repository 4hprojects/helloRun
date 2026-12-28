const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const sharp = require('sharp');

const Event = require('../src/models/Event');
const { getEdition, buildKickstartRunPayload } = require('../src/content/events/kickstart-run');
const { assetFiles } = require('../src/scripts/create-kickstart-run');
const { buildPublicEventSeo, buildPublicEventView } = require('../src/utils/event-public-view');
const { getPublishReadinessErrors } = require('../src/services/event-form.service');
const { isSubmissionWindowOpen, isRunDateAlignedWithEvent } = require('../src/utils/submission-window');
const { resolveAccumulatedTargetDistanceKm } = require('../src/services/accumulated-target.service');
const { buildAccumulatedProgress } = require('../src/services/accumulated-activity.service');

const PUBLISHED_AT = new Date('2026-12-29T12:00:00+08:00');
const ASSET_DIR = path.join(__dirname, '../docs/campaigns/kickstart-run-2027');

function buildPayload(options = {}) {
  return buildKickstartRunPayload({
    year: 2027,
    organizerId: new mongoose.Types.ObjectId(),
    approvedBy: new mongoose.Types.ObjectId(),
    referenceCode: 'KSR-TEST',
    registrationOpenAt: PUBLISHED_AT,
    media: {
      bannerImageUrl: 'https://cdn.example.test/cover.webp',
      posterImageUrl: 'https://cdn.example.test/square.jpg',
      socialImageUrl: 'https://cdn.example.test/link.jpg'
    },
    now: PUBLISHED_AT,
    ...options
  });
}

test('Kickstart Run 2027 validates, is published and passes the publish readiness check', () => {
  const event = new Event(buildPayload());
  assert.equal(event.validateSync(), undefined);
  assert.deepEqual(getPublishReadinessErrors(event), []);
  assert.equal(event.title, 'Kickstart Run 2027');
  assert.equal(event.slug, 'kickstart-run-2027');
  assert.equal(event.status, 'published');
  assert.equal(event.feeMode, 'free');
  assert.equal(event.autoEmailPromotionEnabled, false);
  assert.equal(event.physicalRewardsEnabled, false);
  assert.equal(event.excludeFromSitemap, false);
  assert.equal(event.venueName, 'Anywhere');
  assert.equal(event.country, '');
});

test('Kickstart Run dates are Manila instants with a 14-day proof period', () => {
  const event = new Event(buildPayload());
  assert.equal(event.eventStartAt.toISOString(), '2026-12-31T16:00:00.000Z');
  assert.equal(event.eventEndAt.toISOString(), '2027-01-14T15:59:59.000Z');
  assert.equal(event.registrationCloseAt.toISOString(), '2027-01-14T15:59:59.000Z');
  assert.equal(event.finalSubmissionDeadlineAt.toISOString(), '2027-01-28T15:59:59.000Z');

  const allowed = (runDate) => isRunDateAlignedWithEvent({ event, runDate: new Date(runDate) });
  assert.equal(allowed('2026-12-31T23:59:59+08:00'), false);
  assert.equal(allowed('2027-01-01T00:00:00+08:00'), true);
  assert.equal(allowed('2027-01-14T23:59:59+08:00'), true);
  assert.equal(allowed('2027-01-15T00:00:00+08:00'), false);

  const registration = { participationMode: 'virtual', registeredAt: PUBLISHED_AT };
  const open = (now) => isSubmissionWindowOpen({ registration, event, now: new Date(now) });
  assert.equal(open('2027-01-28T23:59:59+08:00'), true);
  assert.equal(open('2027-01-29T00:00:00+08:00'), false);
});

test('each Kickstart distance is selectable and several activities complete it', () => {
  const event = new Event(buildPayload());
  assert.deepEqual(event.raceCategories.map((item) => item.name), ['5K', '10K', '21K']);
  for (const category of event.raceCategories) {
    const registration = { pricingSnapshot: { raceCategoryId: category.categoryId }, raceDistance: category.name };
    const targetDistanceKm = resolveAccumulatedTargetDistanceKm(registration, event);
    assert.equal(targetDistanceKm, category.distanceKm);
    const half = { status: 'approved', distanceKm: targetDistanceKm / 2 };
    assert.equal(buildAccumulatedProgress({ activities: [half], targetDistanceKm }).completed, false);
    assert.equal(buildAccumulatedProgress({ activities: [half, { ...half }], targetDistanceKm }).completed, true);
    const pending = { ...half, status: 'submitted' };
    assert.equal(buildAccumulatedProgress({ activities: [half, pending], targetDistanceKm }).completed, false);
  }
});

test('the public page offers free registration with the requested search wording', () => {
  const event = new Event(buildPayload()).toObject();
  const view = buildPublicEventView(event, { now: PUBLISHED_AT, registrationCount: 0 });
  assert.equal(view.primaryCta.label, 'Register for free');
  assert.equal(view.primaryCta.disabled, false);

  const seo = buildPublicEventSeo(event, 'https://hellorun.online', PUBLISHED_AT);
  assert.equal(seo.title, 'Kickstart Run 2027 | Free Virtual Run | HelloRun');
  assert.equal(seo.description, 'Start strong with Kickstart Run 2027. Join this free 14-day virtual running challenge, choose from 5K, 10K or 21K and celebrate your first achievement of the year.');
  assert.equal(seo.canonicalUrl, 'https://hellorun.online/events/kickstart-run-2027');
  assert.equal(seo.ogImage, 'https://cdn.example.test/link.jpg');
  assert.equal(seo.ogImageWidth, 1200);

  const schema = JSON.parse(seo.structuredDataJson);
  assert.equal(schema.eventAttendanceMode, 'https://schema.org/OnlineEventAttendanceMode');
  assert.deepEqual(schema.location, { '@type': 'VirtualLocation', url: seo.canonicalUrl });
  assert.equal(schema.offers.price, 0);
});

test('later editions reuse the builder with their own year and settings', () => {
  assert.equal(getEdition(2028).slug, 'kickstart-run-2028');
  const event = new Event(buildPayload({
    year: 2028,
    registrationOpenAt: new Date('2027-12-01T00:00:00+08:00'),
    overrides: { distancesKm: [3, 7], feeMode: 'paid', feeAmount: 150 }
  }));
  assert.equal(event.validateSync(), undefined);
  assert.equal(event.title, 'Kickstart Run 2028');
  assert.equal(event.eventEndAt.toISOString(), '2028-01-14T15:59:59.000Z');
  assert.deepEqual([...event.raceDistances], ['3K', '7K']);
  assert.equal(event.targetDistanceKm, 7);
  assert.equal(event.feeAmount, 150);
  assert.match(event.metaDescription, /choose from 3K or 7K/);
  assert.throws(() => buildPayload({ overrides: { slug: 'other' } }), /Unknown Kickstart Run override/);
  assert.throws(() => getEdition(2026), /edition year/);
});

test('every Kickstart Run 2027 artwork file exists at its stated size', async () => {
  const sizes = {
    cover: ['cover.webp', 1800, 600],
    square: ['square.jpg', 1080, 1080],
    story: ['story.jpg', 1080, 1920],
    link: ['link-preview.jpg', 1200, 630],
    badge: ['badge-200.png', 200, 200],
    badgeMaster: ['badge-1024.png', 1024, 1024],
    heroWide: ['hero-wide.webp', 2000, 667],
    heroPhone: ['hero-phone.webp', 900, 576]
  };
  for (const [suffix, width, height] of Object.values(sizes)) {
    const metadata = await sharp(path.join(ASSET_DIR, `kickstart-run-2027-${suffix}`)).metadata();
    assert.deepEqual([metadata.width, metadata.height], [width, height], suffix);
  }
  for (const name of Object.values(assetFiles('kickstart-run-2027'))) {
    assert.ok(fs.statSync(path.join(ASSET_DIR, name)).size < 5 * 1024 * 1024, name);
  }
});
