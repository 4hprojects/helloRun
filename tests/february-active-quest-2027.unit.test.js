const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const mongoose = require('mongoose');
const { CAMPAIGN, isFebruaryActiveQuestEdition } = require('../src/content/events/february-active-quest-2027');
const { getActiveQuestCampaign } = require('../src/content/events/active-quest-campaigns');
const { buildActiveQuestContent } = require('../src/services/active-quest-content.service');
const { buildActiveQuestSchedule } = require('../src/services/active-quest-schedule.service');
const { buildBaselineTemplateInput } = require('../src/services/active-quest-foundation.service');
const { readAssets, replaceArtwork } = require('../src/scripts/update-january-quest-artwork');
const { artworkFor } = require('../src/scripts/update-january-quest-badges');
const { BADGES } = require('../src/scripts/build-january-quest-badges');

const ASSET_DIR = path.join(__dirname, '../docs/campaigns', CAMPAIGN.slug);

test('only the editions up to December 2027 have their own copy', () => {
  assert.equal(getActiveQuestCampaign({ year: 2027, monthName: 'February' }), CAMPAIGN);
  assert.equal(getActiveQuestCampaign({ year: 2027, monthName: 'January' }).slug, 'january-active-quest-2027');
  assert.equal(getActiveQuestCampaign({ year: 2027, monthName: 'December' }).slug, 'december-active-quest-2027');
  assert.equal(getActiveQuestCampaign({ year: 2028, monthName: 'February' }), null);
});

test('the page text is February text, not the series template or January text', () => {
  const template = buildBaselineTemplateInput({
    seriesId: new mongoose.Types.ObjectId(), actorId: new mongoose.Types.ObjectId()
  });
  Object.assign(template, { status: 'published', frozen: true, effectiveAt: new Date('2026-10-28T00:00:00Z') });
  template.contentBlocks = [{ key: 'summary', markdown: 'Join November Active Quest 2026.' }];
  const content = buildActiveQuestContent({
    monthName: 'February',
    year: 2027,
    templateSnapshot: template,
    schedule: buildActiveQuestSchedule({ year: 2027, month: 2 }),
    rewardReadiness: { badgesReady: true, certificateReady: true }
  });
  assert.equal(content.description, CAMPAIGN.description);
  assert.match(content.markdown, /Can my February activities count/);
  assert.doesNotMatch(content.markdown, /November|January activit/);
  assert.match(content.markdown, /January 25, 2027/);
  assert.match(content.markdown, /March 14, 2027/);
});

test('artwork files have the sizes the event pages expect', async () => {
  const files = readAssets(ASSET_DIR, CAMPAIGN.slug);
  const sizes = {
    banner: [1800, 600], poster: [1080, 1620], social: [1200, 630], heroWide: [2000, 667], heroPhone: [900, 576]
  };
  for (const [key, size] of Object.entries(sizes)) {
    const metadata = await sharp(files[key].buffer).metadata();
    assert.deepEqual([metadata.width, metadata.height], size, key);
  }
});

test('every badge has February art', async () => {
  for (const name of [...Object.values(BADGES), 'edition']) {
    const metadata = await sharp(path.join(ASSET_DIR, 'badges', `${name}.webp`)).metadata();
    assert.equal(metadata.width, metadata.height, name);
  }
  assert.equal(artworkFor({ requirementType: 'distance_completed', requirementValue: { raceDistance: '100K' } }), '100k-endurance-quest');
  assert.equal(artworkFor({ requirementType: 'event_completed' }), 'edition');
});

test('the image replacement accepts February only when told to', async () => {
  const event = { slug: CAMPAIGN.slug, seriesKey: 'active-quest', seriesYear: 2027, seriesMonth: 2 };
  assert.equal(isFebruaryActiveQuestEdition(event), true);
  assert.equal(isFebruaryActiveQuestEdition({ ...event, seriesMonth: 1 }), false);
  await assert.rejects(replaceArtwork(event, {}, {}), /not the January/);
});
