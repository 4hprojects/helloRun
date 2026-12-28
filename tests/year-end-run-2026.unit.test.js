const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const sharp = require('sharp');

const Event = require('../src/models/Event');
const { DATES, buildYearEndRunPayload } = require('../src/content/events/year-end-run-2026');
const { assetFiles } = require('../src/scripts/create-kickstart-run');
const { buildPublicEventSeo } = require('../src/utils/event-public-view');
const { getPublishReadinessErrors } = require('../src/services/event-form.service');
const { isRunDateAlignedWithEvent } = require('../src/utils/submission-window');
const { resolveAccumulatedTargetDistanceKm } = require('../src/services/accumulated-target.service');
const { buildAccumulatedProgress } = require('../src/services/accumulated-activity.service');
const { buildDefaultEventBadges } = require('../src/services/event-badge.service');
const { roundKm } = require('../src/utils/round-distance');

const PUBLISHED_AT = new Date('2026-12-29T12:00:00+08:00');
const ASSET_DIR = path.join(__dirname, '../docs/campaigns/year-end-run-2026');

const buildEvent = () => new Event(buildYearEndRunPayload({
  organizerId: new mongoose.Types.ObjectId(),
  approvedBy: new mongoose.Types.ObjectId(),
  referenceCode: 'YER-TEST',
  registrationOpenAt: PUBLISHED_AT,
  now: PUBLISHED_AT
}));

test('the year-end run validates and passes the publish readiness check', () => {
  const event = buildEvent();
  assert.equal(event.validateSync(), undefined);
  assert.deepEqual(getPublishReadinessErrors(event), []);
  assert.equal(event.slug, '20-26k-year-end-run-2026');
  assert.equal(event.feeMode, 'free');
  assert.equal(DATES.registrationCloseAt.toISOString(), '2026-12-31T15:59:59.000Z');
  assert.equal(event.finalSubmissionDeadlineAt.toISOString(), '2027-01-14T15:59:59.000Z');
  const seo = buildPublicEventSeo(event.toObject(), 'https://hellorun.online', PUBLISHED_AT);
  assert.equal(seo.title, '20.26K Year-End Run | Free Virtual Run | HelloRun');
  assert.ok(seo.description.length <= 200);
});

test('activities from December 25 count, including ones recorded before publication', () => {
  const event = buildEvent();
  const allowed = (runDate) => isRunDateAlignedWithEvent({ event, runDate: new Date(runDate) });
  assert.equal(allowed('2026-12-24T23:59:59+08:00'), false);
  assert.equal(allowed('2026-12-25T00:00:00+08:00'), true);
  assert.equal(allowed('2026-12-31T23:59:59+08:00'), true);
  assert.equal(allowed('2027-01-01T00:00:00+08:00'), false);
});

test('activities adding up to exactly 20.26 km finish despite floating-point noise', () => {
  const event = buildEvent();
  const registration = { pricingSnapshot: { raceCategoryId: 'year-end-20-26k' }, raceDistance: '20.26K' };
  const targetDistanceKm = resolveAccumulatedTargetDistanceKm(registration, event);
  assert.equal(targetDistanceKm, 20.26);
  const activities = [5.1, 5.1, 10.06].map((distanceKm) => ({ status: 'approved', distanceKm }));
  assert.ok(5.1 + 5.1 + 10.06 < 20.26, 'the raw sum falls short');
  assert.equal(buildAccumulatedProgress({ activities, targetDistanceKm }).completed, true);
  activities[2].distanceKm = 10.05;
  assert.equal(buildAccumulatedProgress({ activities, targetDistanceKm }).completed, false);
  assert.equal(roundKm(20.259999999999998), 20.26);
  assert.equal(roundKm(undefined), 0);
});

test('the year-end run has distinct finisher badges', () => {
  const codes = buildDefaultEventBadges(buildEvent()).map((badge) => badge.badgeCode);
  assert.equal(new Set(codes).size, codes.length);
});

test('every year-end artwork file exists at its stated size', async () => {
  const sizes = [
    ['cover.webp', 1800, 600], ['square.jpg', 1080, 1080], ['story.jpg', 1080, 1920],
    ['link-preview.jpg', 1200, 630], ['badge-200.png', 200, 200], ['badge-1024.png', 1024, 1024],
    ['hero-wide.webp', 2000, 667], ['hero-phone.webp', 900, 576]
  ];
  for (const [suffix, width, height] of sizes) {
    const metadata = await sharp(path.join(ASSET_DIR, `year-end-run-2026-${suffix}`)).metadata();
    assert.deepEqual([metadata.width, metadata.height], [width, height], suffix);
  }
  for (const name of Object.values(assetFiles('year-end-run-2026'))) {
    assert.ok(fs.existsSync(path.join(ASSET_DIR, name)), name);
  }
});
