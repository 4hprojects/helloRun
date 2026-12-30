const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const sharp = require('sharp');

const Event = require('../src/models/Event');
const CertificateTemplate = require('../src/models/CertificateTemplate');
const { buildCertificateRenderData } = require('../src/services/certificate.service');
const { CERTIFICATE_COPY, buildGlobalEnduranceChallengePayload } = require('../src/content/events/global-endurance-challenge-2027');
const { findMissingBadgeCodes } = require('../src/scripts/create-accumulated-challenge');
const { assetFiles } = require('../src/scripts/create-kickstart-run');
const { buildDefaultEventBadges } = require('../src/services/event-badge.service');
const { isCompletionBadgeEligible } = require('../src/services/badge-progress.service');
const { buildPublicEventSeo, buildPublicEventView } = require('../src/utils/event-public-view');
const { getPublishReadinessErrors } = require('../src/services/event-form.service');
const { isSubmissionWindowOpen, isRunDateAlignedWithEvent } = require('../src/utils/submission-window');
const { resolveAccumulatedTargetDistanceKm } = require('../src/services/accumulated-target.service');
const { buildAccumulatedProgress } = require('../src/services/accumulated-activity.service');

const SLUG = 'global-endurance-challenge-2027';
const PUBLISHED_AT = new Date('2026-12-29T18:00:00+08:00');
const ASSET_DIR = path.join(__dirname, '../docs/campaigns', SLUG);

function buildEvent() {
  return new Event(buildGlobalEnduranceChallengePayload({
    organizerId: new mongoose.Types.ObjectId(),
    approvedBy: new mongoose.Types.ObjectId(),
    referenceCode: 'CYC-TEST',
    registrationOpenAt: PUBLISHED_AT,
    media: { socialImageUrl: 'https://cdn.example.test/link.jpg' },
    now: PUBLISHED_AT
  }));
}

test('Global Endurance Challenge validates and passes the publish readiness check', () => {
  const event = buildEvent();
  assert.equal(event.validateSync(), undefined);
  assert.deepEqual(getPublishReadinessErrors(event), []);
  assert.equal(event.slug, SLUG);
  assert.equal(event.status, 'published');
  assert.equal(event.feeMode, 'free');
  assert.equal(event.autoEmailPromotionEnabled, false);
  assert.equal(event.physicalRewardsEnabled, false);
  assert.match(event.eventDetailsMarkdown, /independent HelloRun event/);
});

test('activity, registration and proof windows are Manila instants', () => {
  const event = buildEvent();
  assert.equal(event.eventStartAt.toISOString(), '2027-09-09T16:00:00.000Z');
  assert.equal(event.eventEndAt.toISOString(), '2027-09-19T15:59:59.000Z');
  assert.equal(event.registrationCloseAt.toISOString(), '2027-09-19T15:59:59.000Z');
  assert.equal(event.finalSubmissionDeadlineAt.toISOString(), '2027-10-03T15:59:59.000Z');

  const allowed = (runDate) => isRunDateAlignedWithEvent({ event, runDate: new Date(runDate) });
  assert.equal(allowed('2027-09-09T23:59:59+08:00'), false);
  assert.equal(allowed('2027-09-10T00:00:00+08:00'), true);
  assert.equal(allowed('2027-09-19T23:59:59+08:00'), true);
  assert.equal(allowed('2027-09-20T00:00:00+08:00'), false);

  const registration = { participationMode: 'virtual', registeredAt: PUBLISHED_AT };
  const open = (now) => isSubmissionWindowOpen({ registration, event, now: new Date(now) });
  assert.equal(open('2027-10-03T23:59:59+08:00'), true);
  assert.equal(open('2027-10-04T00:00:00+08:00'), false);
});

test('only approved activities complete each distance', () => {
  const event = buildEvent();
  assert.deepEqual(event.raceCategories.map((item) => item.name), ['5K', '10K', '21K']);
  for (const category of event.raceCategories) {
    const registration = { pricingSnapshot: { raceCategoryId: category.categoryId }, raceDistance: category.name };
    const targetDistanceKm = resolveAccumulatedTargetDistanceKm(registration, event);
    assert.equal(targetDistanceKm, category.distanceKm);
    const half = { status: 'approved', distanceKm: targetDistanceKm / 2 };
    assert.equal(buildAccumulatedProgress({ activities: [half, { ...half }], targetDistanceKm }).completed, true);
    for (const status of ['submitted', 'rejected']) {
      const other = { ...half, status };
      assert.equal(buildAccumulatedProgress({ activities: [half, other], targetDistanceKm }).completed, false);
    }
  }
});

test('the event expects 13 distinct badges and reports any that are not linked', () => {
  const event = buildEvent();
  const codes = buildDefaultEventBadges(event).map((badge) => badge.badgeCode);
  assert.equal(codes.length, 13);
  assert.equal(new Set(codes).size, 13);
  assert.deepEqual(findMissingBadgeCodes(event, codes.map((badgeCode) => ({ badgeCode }))), []);
  assert.deepEqual(findMissingBadgeCodes(event, codes.slice(1).map((badgeCode) => ({ badgeCode }))), [codes[0]]);
});

test('the certificate copy uses only tokens the renderer knows', () => {
  const tokens = [...CERTIFICATE_COPY.bodyText.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
  assert.deepEqual(tokens, ['goalDistance', 'eventTitle', 'verifiedDistance']);
});

test('the public page offers free registration and search tags', () => {
  const event = buildEvent().toObject();
  assert.equal(buildPublicEventView(event, { now: PUBLISHED_AT, registrationCount: 0 }).primaryCta.label, 'Register for free');
  const seo = buildPublicEventSeo(event, 'https://hellorun.online', PUBLISHED_AT);
  assert.equal(seo.title, 'Global Endurance Challenge | Free Virtual Run | HelloRun');
  assert.equal(seo.canonicalUrl, `https://hellorun.online/events/${SLUG}`);
  assert.equal(seo.ogImage, 'https://cdn.example.test/link.jpg');
  assert.ok(event.metaDescription.length <= 160);
});

test('every artwork file exists at its stated size', async () => {
  const sizes = [
    ['cover.webp', 1800, 600], ['square.jpg', 1080, 1080], ['portrait.jpg', 1080, 1350], ['story.jpg', 1080, 1920],
    ['link-preview.jpg', 1200, 630], ['badge-200.png', 200, 200], ['badge-1024.png', 1024, 1024],
    ['hero-wide.webp', 2000, 667], ['hero-phone.webp', 900, 576]
  ];
  for (const [suffix, width, height] of sizes) {
    const metadata = await sharp(path.join(ASSET_DIR, `${SLUG}-${suffix}`)).metadata();
    assert.deepEqual([metadata.width, metadata.height], [width, height], suffix);
  }
  for (const name of Object.values(assetFiles(SLUG))) {
    assert.ok(fs.statSync(path.join(ASSET_DIR, name)).size < 5 * 1024 * 1024, name);
  }
});

test('a saved template keeps its own heading, body and footer when rendered', async () => {
  const event = buildEvent();
  const template = new CertificateTemplate({ eventId: event._id, content: { ...CERTIFICATE_COPY } });
  const data = await buildCertificateRenderData({
    submission: { _id: 'sample' },
    registration: { raceDistance: '5K' },
    event,
    runner: { firstName: 'Sample', lastName: 'Runner' },
    template,
    certificateNumber: 'SAMPLE',
    verificationUrl: 'https://hellorun.online/verify/SAMPLE',
    accumulatedSnapshot: { completionMetric: 'distance', goalDistanceKm: 5, verifiedDistanceKm: 5, approvedActivityCount: 1 }
  });
  assert.equal(data.content.heading, CERTIFICATE_COPY.heading);
  assert.equal(data.content.bodyText, CERTIFICATE_COPY.bodyText);
  assert.equal(data.content.footerText, CERTIFICATE_COPY.footerText);
});

test('finisher badges need the selected goal and match the selected distance and mode', () => {
  const badges = buildDefaultEventBadges(buildEvent()).map((badge) => ({
    code: badge.badgeCode, requirement_type: badge.requirementType, requirement_value: badge.requirementValue
  }));
  const completionTypes = ['result_approved', 'distance_completed', 'mode_completed'];
  const earned = (context) => badges
    .filter((badge) => completionTypes.includes(badge.requirement_type) && isCompletionBadgeEligible(context, badge))
    .map((badge) => badge.code);
  const context = {
    eventSeriesKey: '', primaryMetric: 'distance', participationMode: 'virtual',
    selectedRaceDistance: '10K', selectedTargetDistanceKm: 10, approvedDistanceKm: 10
  };

  assert.deepEqual(earned(context), [`${SLUG}-finisher`, `${SLUG}-10k-finisher`, `${SLUG}-virtual-finisher`]);
  assert.deepEqual(earned({ ...context, approvedDistanceKm: 9.99 }), []);
  assert.deepEqual(earned({ ...context, eventSeriesKey: 'active-quest' }), []);
});
