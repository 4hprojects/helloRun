const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const mongoose = require('mongoose');
const { CAMPAIGN, isDecemberActiveQuestEdition } = require('../src/content/events/december-active-quest-2027');
const { getActiveQuestCampaign } = require('../src/content/events/active-quest-campaigns');
const { buildActiveQuestContent } = require('../src/services/active-quest-content.service');
const { buildActiveQuestSchedule } = require('../src/services/active-quest-schedule.service');
const { buildBaselineTemplateInput } = require('../src/services/active-quest-foundation.service');
const { readAssets, replaceArtwork } = require('../src/scripts/update-january-quest-artwork');
const { artworkFor } = require('../src/scripts/update-january-quest-badges');
const { BADGES } = require('../src/scripts/build-january-quest-badges');

const ASSET_DIR = path.join(__dirname, '../docs/campaigns', CAMPAIGN.slug);

test('the page text is December text, not the series template', () => {
  const template = buildBaselineTemplateInput({
    seriesId: new mongoose.Types.ObjectId(), actorId: new mongoose.Types.ObjectId()
  });
  Object.assign(template, { status: 'published', frozen: true, effectiveAt: new Date('2026-10-28T00:00:00Z') });
  template.contentBlocks = [{ key: 'summary', markdown: 'Join March Active Quest 2026.' }];
  const content = buildActiveQuestContent({
    monthName: 'December',
    year: 2027,
    templateSnapshot: template,
    schedule: buildActiveQuestSchedule({ year: 2027, month: 12 }),
    rewardReadiness: { badgesReady: true, certificateReady: true }
  });
  assert.equal(content.description, CAMPAIGN.description);
  assert.match(content.markdown, /Can my December activities count/);
  assert.doesNotMatch(content.markdown, /March Active Quest|November activit/);
  assert.match(content.markdown, /November 24, 2027/);
  assert.match(content.markdown, /January 14, 2028/);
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

test('every badge has December art', async () => {
  for (const name of [...Object.values(BADGES), 'edition']) {
    const metadata = await sharp(path.join(ASSET_DIR, 'badges', `${name}.webp`)).metadata();
    assert.equal(metadata.width, metadata.height, name);
  }
  assert.equal(artworkFor({ requirementType: 'distance_completed', requirementValue: { raceDistance: '100K' } }), '100k-endurance-quest');
  assert.equal(artworkFor({ requirementType: 'event_completed' }), 'edition');
});

test('the image replacement accepts December only when told to', async () => {
  const event = { slug: CAMPAIGN.slug, seriesKey: 'active-quest', seriesYear: 2027, seriesMonth: 12 };
  assert.equal(isDecemberActiveQuestEdition(event), true);
  assert.equal(isDecemberActiveQuestEdition({ ...event, seriesMonth: 11 }), false);
  await assert.rejects(replaceArtwork(event, {}, {}), /not the January/);
});
