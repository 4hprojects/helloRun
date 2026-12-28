const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');
const mongoose = require('mongoose');
const Event = require('../src/models/Event');
const { CAMPAIGN } = require('../src/content/events/january-active-quest-2027');
const {
  buildBaselineSeriesInput,
  buildBaselineTemplateInput,
  buildSeriesEditionProvenance
} = require('../src/services/active-quest-foundation.service');
const { buildActiveQuestSchedule } = require('../src/services/active-quest-schedule.service');
const { buildActiveQuestContent } = require('../src/services/active-quest-content.service');
const {
  buildActiveQuestEventPayload,
  generateActiveQuestEdition,
  getRewardReadiness
} = require('../src/services/active-quest-generator.service');
const { prepareActiveQuestPublication } = require('../src/services/event-approval.service');
const { getActiveQuestPublicationErrors } = require('../src/services/active-quest-readiness.service');
const { buildPublicEventView, buildPublicEventSeo } = require('../src/utils/event-public-view');
const { isPublicEventVisible } = require('../src/utils/public-event-visibility');
const { buildRegistrationPagePresentation } = require('../src/services/registration-page-presentation.service');
const { isRunDateAlignedWithEvent, isSubmissionWindowOpen } = require('../src/utils/submission-window');

function fixture({ year = 2027, month = 1, monthName = 'January', readyRewards = true } = {}) {
  const actor = { _id: new mongoose.Types.ObjectId(), role: 'admin', adminTier: 'full' };
  const series = {
    ...buildBaselineSeriesInput({ organizerId: new mongoose.Types.ObjectId(), actorId: actor._id }),
    _id: new mongoose.Types.ObjectId(),
    featureFlags: { activeQuestSeriesEnabled: true, activeQuestDraftGenerationEnabled: true },
    brandAssets: { bannerUrl: 'https://cdn.example.test/banner.webp', posterUrl: 'https://cdn.example.test/poster.webp' }
  };
  const template = {
    ...buildBaselineTemplateInput({ seriesId: series._id, actorId: actor._id }),
    _id: new mongoose.Types.ObjectId(),
    status: 'published', frozen: true, effectiveAt: new Date('2026-10-28T00:00:00Z'),
    contentBlocks: [{ key: 'summary', markdown: 'Join November Active Quest 2026.' }]
  };
  if (readyRewards) {
    template.categories = template.categories.map((category) => ({
      ...category, badgeAssetUrl: `https://cdn.example.test/${category.key}.webp`
    }));
    template.rewardRequirements.certificateTemplate = {
      content: { heading: 'Certificate of Completion', bodyText: 'Completed {{distance}} in {{eventTitle}}.' },
      displayOptions: { showCertificateNumber: true, showQrCode: true }
    };
  }
  series.currentTemplateVersionId = template._id;
  const provenance = buildSeriesEditionProvenance({ series, template, year, month, actor });
  const schedule = buildActiveQuestSchedule({ year, month, scheduleDefaults: series.scheduleDefaults });
  const rewardReadiness = getRewardReadiness(provenance.seriesSnapshot);
  const content = buildActiveQuestContent({ monthName, year, templateSnapshot: provenance.seriesSnapshot, schedule, rewardReadiness });
  const event = new Event(buildActiveQuestEventPayload({
    series, year, month, monthName, slug: `${monthName.toLowerCase()}-active-quest-${year}`,
    schedule, provenance, content, rewardReadiness
  }));
  return { actor, series, template, schedule, event };
}

test('January edition has requested content, six free targets, frozen rules and approved artwork mappings', async () => {
  const { event } = fixture();
  await event.validate();
  assert.equal(event.title, CAMPAIGN.title);
  assert.equal(event.organiserName, 'Active Quest');
  assert.equal(event.tagline, 'Your First Challenge of the Year.');
  assert.equal(event.description, CAMPAIGN.description);
  assert.ok(event.eventDetailsMarkdown.includes(CAMPAIGN.fullDescription));
  assert.ok(event.eventDetailsMarkdown.includes(CAMPAIGN.callToAction));
  assert.ok(event.eventDetailsMarkdown.includes(CAMPAIGN.dualCounting));
  assert.doesNotMatch(event.eventDetailsMarkdown, /November|December Active Quest/);
  assert.equal(event.seriesKey, 'active-quest');
  assert.equal(event.seriesYear, 2027);
  assert.equal(event.seriesMonth, 1);
  assert.equal(event.status, 'draft');
  assert.equal(isPublicEventVisible(event), false);
  assert.equal(event.feeMode, 'free');
  assert.equal(event.pricingMode, 'free');
  assert.equal(event.eventType, 'virtual');
  assert.equal(event.virtualCompletionMode, 'accumulated_distance');
  assert.equal(event.minimumActivityDistanceKm, 1);
  assert.equal(event.requireActivityScreenshot, true);
  assert.equal(event.requireTrackingAppDevice, true);
  assert.deepEqual([...event.acceptedRunTypes], ['run', 'walk', 'hike', 'trail_run', 'treadmill']);
  assert.deepEqual(event.raceCategories.map((item) => item.distanceKm), [25, 50, 75, 100, 150, 200]);
  assert.equal(event.bannerImageUrl, 'https://cdn.example.test/banner.webp');
  assert.equal(event.posterImageUrl, 'https://cdn.example.test/poster.webp');
  assert.equal(event.leaderboardSettings.rankingBasis, 'highest_verified_distance');
  assert.equal(event.leaderboardSettings.showPending, false);
  assert.equal(event.leaderboardSettings.hideFlagged, true);
  assert.deepEqual(getActiveQuestPublicationErrors(event), []);
});

test('January Manila boundaries accept January activities and February proof without counting February activity', () => {
  const { event } = fixture();
  assert.equal(event.registrationOpenAt.toISOString(), '2026-12-24T16:00:00.000Z');
  assert.equal(event.registrationCloseAt.toISOString(), '2027-01-22T15:59:59.999Z');
  assert.equal(event.eventStartAt.toISOString(), '2026-12-31T16:00:00.000Z');
  assert.equal(event.eventEndAt.toISOString(), '2027-01-31T15:59:59.999Z');
  assert.equal(event.finalSubmissionDeadlineAt.toISOString(), '2027-02-14T15:59:59.999Z');
  for (const [runDate, expected] of [
    ['2026-12-31T15:59:59.999Z', false], ['2026-12-31T16:00:00.000Z', true],
    ['2027-01-31T15:59:59.999Z', true], ['2027-01-31T16:00:00.000Z', false]
  ]) assert.equal(isRunDateAlignedWithEvent({ event, runDate: new Date(runDate) }), expected, runDate);
  event.status = 'published';
  const registration = { participationMode: 'virtual' };
  assert.equal(isSubmissionWindowOpen({ event, registration, now: new Date('2027-02-14T15:59:59.999Z') }), true);
  assert.equal(isSubmissionWindowOpen({ event, registration, now: new Date('2027-02-14T16:00:00.000Z') }), false);
});

test('publication refresh preserves January campaign and opens free registration immediately', () => {
  const { event, actor } = fixture();
  const now = new Date('2026-12-29T02:00:00.000Z');
  assert.equal(prepareActiveQuestPublication(event, now, actor._id), true);
  assert.equal(event.registrationOpenAt.toISOString(), now.toISOString());
  assert.equal(event.description, CAMPAIGN.description);
  assert.ok(event.eventDetailsMarkdown.includes(CAMPAIGN.fullDescription));
  assert.ok(event.eventDetailsMarkdown.includes('December 29, 2026'));
  assert.deepEqual(getActiveQuestPublicationErrors(event), []);
  event.status = 'published';
  assert.equal(isPublicEventVisible(event, now), true);
  const view = buildPublicEventView(event.toObject(), { now });
  assert.equal(view.registrationState.tone, 'open');
  assert.equal(view.primaryCta.disabled, false);
  assert.equal(view.primaryCta.href, '/events/january-active-quest-2027/register');
  assert.equal(view.heroTagline, CAMPAIGN.tagline);
  assert.equal(view.categoryGoalOptions.length, 6);
});

test('January rewards remain blocked when existing template assets are incomplete', () => {
  const { event } = fixture({ readyRewards: false });
  assert.equal(event.digitalBadgeEnabled, false);
  assert.equal(event.digitalCertificateEnabled, false);
  assert.match(getActiveQuestPublicationErrors(event).join(' '), /badge assets must be mapped/);
  assert.match(getActiveQuestPublicationErrors(event).join(' '), /certificate template design/);
  assert.match(event.eventDetailsMarkdown, /rewards remain disabled/i);
});

test('registration offers all six January categories as available and free', () => {
  const { event } = fixture();
  for (const selected of event.raceDistances) {
    const presentation = buildRegistrationPagePresentation({
      event, allowedModes: ['virtual'], allowedRaceDistances: event.raceDistances,
      raceCategoryOptions: event.raceCategories, formData: { raceDistance: selected }
    });
    assert.equal(presentation.distances.items.length, 6);
    assert.ok(presentation.distances.items.every((choice) => choice.available && choice.priceLabel === 'Free'));
    assert.deepEqual(presentation.distances.items.filter((choice) => choice.selected).map((choice) => choice.value), [selected]);
  }
});

test('January metadata renders exact title, description, canonical and social artwork without physical-event schema', async () => {
  const { event } = fixture();
  const seo = buildPublicEventSeo(event, 'https://hellorun.online/', new Date('2026-12-29T00:00:00Z'));
  assert.equal(seo.title, CAMPAIGN.seoTitle);
  assert.equal(seo.ogTitle, CAMPAIGN.seoTitle);
  assert.equal(seo.twitterTitle, CAMPAIGN.seoTitle);
  assert.equal(seo.description, CAMPAIGN.metaDescription);
  assert.equal(seo.canonicalUrl, 'https://hellorun.online/events/january-active-quest-2027');
  assert.equal(seo.ogImage, event.posterImageUrl);
  assert.equal(seo.structuredDataJson, '');
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/layouts/head.ejs'), { title: seo.title, seo, locals: {} });
  assert.ok(html.includes(`<title>${CAMPAIGN.seoTitle}</title>`));
  assert.ok(html.includes(`name="description" content="${CAMPAIGN.metaDescription}"`));
  assert.ok(html.includes(`property="og:url" content="${seo.canonicalUrl}"`));
});

test('December and unrelated events retain template content and default metadata', () => {
  const { event } = fixture({ year: 2026, month: 12, monthName: 'December' });
  assert.equal(event.description, 'Join November Active Quest 2026.');
  assert.equal(event.tagline, '');
  assert.doesNotMatch(event.eventDetailsMarkdown, /Your First Challenge|2027K HelloRun/);
  const seo = buildPublicEventSeo(event, 'https://hellorun.online');
  assert.equal(seo.title, 'December Active Quest 2026 - HelloRun');
  assert.equal(seo.description, event.description);
  const unrelated = buildPublicEventSeo({ slug: CAMPAIGN.slug, title: 'Another Event', description: 'Custom copy' });
  assert.equal(unrelated.title, 'Another Event - HelloRun');
  assert.equal(unrelated.description, 'Custom copy');
});

test('January generator is idempotent under concurrent creation and preserves subsequent edits', async () => {
  const { actor, series, template } = fixture();
  const rows = [];
  class MemoryEvent {
    constructor(payload) {
      const event = new Event(payload);
      event.save = async () => {
        await new Promise((resolve) => setImmediate(resolve));
        if (rows.length) throw Object.assign(new Error('duplicate key'), { code: 11000 });
        rows.push(event);
        return event;
      };
      return event;
    }
    static async findOne(query) {
      return rows.find((row) => Object.entries(query).every(([key, value]) => String(row[key]) === String(value))) || null;
    }
  }
  const dependencies = {
    EventModel: MemoryEvent, SeriesModel: { findOne: async () => series },
    TemplateModel: { findById: async () => template },
    CertificateTemplateModel: false, auditRecorder: () => {}
  };
  const input = { seriesKey: 'active-quest', year: 2027, month: 1, requestedBy: actor };
  const results = await Promise.all([generateActiveQuestEdition(input, dependencies), generateActiveQuestEdition(input, dependencies)]);
  assert.equal(rows.length, 1);
  assert.equal(results[0].eventId, results[1].eventId);
  assert.deepEqual(results.map((result) => result.created).sort(), [false, true]);
  rows[0].description = 'Organizer refinement';
  const repeated = await generateActiveQuestEdition(input, dependencies);
  assert.equal(repeated.created, false);
  assert.equal(rows[0].description, 'Organizer refinement');
});
