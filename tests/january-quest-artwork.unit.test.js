const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const { CAMPAIGN } = require('../src/content/events/january-active-quest-2027');
const { ASSET_FILES, readAssets, replaceArtwork } = require('../src/scripts/update-january-quest-artwork');

const ASSET_DIR = path.join(__dirname, '../docs/campaigns/january-active-quest-2027');

function januaryEvent(overrides = {}) {
  return {
    slug: CAMPAIGN.slug,
    seriesKey: 'active-quest',
    seriesYear: 2027,
    seriesMonth: 1,
    organizerId: 'organizer-1',
    logoUrl: 'old-logo',
    bannerImageUrl: 'old-banner',
    posterImageUrl: 'old-poster',
    saves: 0,
    async save() { this.saves += 1; },
    ...overrides
  };
}

function fakeUploads() {
  const deleted = [];
  const item = (name) => ({ key: name, url: `https://cdn.example.test/${name}` });
  return {
    deleted,
    uploadEventBrandingToR2: async () => ({ banner: item('banner'), poster: item('poster') }),
    uploadEventSocialImageToR2: async () => item('social'),
    uploadEventHeroPhotosToR2: async () => ({ wide: item('wide'), phone: item('phone') }),
    deleteObjects: async (keys) => { deleted.push(...keys); }
  };
}

test('artwork files have the sizes the event pages expect', async () => {
  const expected = {
    banner: [1800, 600], poster: [1080, 1620], social: [1200, 630], heroWide: [2000, 667], heroPhone: [900, 576]
  };
  const files = readAssets(ASSET_DIR);
  assert.deepEqual(Object.keys(files), Object.keys(ASSET_FILES));
  for (const [key, [width, height]] of Object.entries(expected)) {
    const metadata = await sharp(files[key].buffer).metadata();
    assert.deepEqual([metadata.width, metadata.height], [width, height], key);
  }
});

test('square and story social images have their stated sizes', async () => {
  for (const [name, size] of [['square', [1080, 1080]], ['story', [1080, 1920]]]) {
    const metadata = await sharp(path.join(ASSET_DIR, `${CAMPAIGN.slug}-${name}.jpg`)).metadata();
    assert.deepEqual([metadata.width, metadata.height], size, name);
  }
});

test('replaces only the event images and saves once', async () => {
  const event = januaryEvent();
  await replaceArtwork(event, {}, fakeUploads());
  assert.equal(event.saves, 1);
  assert.equal(event.logoUrl, 'old-logo');
  assert.equal(event.bannerImageUrl, 'https://cdn.example.test/banner');
  assert.equal(event.posterImageUrl, 'https://cdn.example.test/poster');
  assert.equal(event.socialImageUrl, 'https://cdn.example.test/social');
  assert.deepEqual(event.heroPhoto, {
    wideUrl: 'https://cdn.example.test/wide', phoneUrl: 'https://cdn.example.test/phone'
  });
});

test('removes only the new uploads when the save fails', async () => {
  const uploads = fakeUploads();
  const event = januaryEvent({ save: async () => { throw new Error('save failed'); } });
  await assert.rejects(replaceArtwork(event, {}, uploads), /save failed/);
  assert.deepEqual(uploads.deleted, ['banner', 'poster', 'social', 'wide', 'phone']);
});

test('refuses any other edition', async () => {
  const event = januaryEvent({ seriesMonth: 12, seriesYear: 2026 });
  await assert.rejects(replaceArtwork(event, {}, fakeUploads()), /not the January/);
  assert.equal(event.saves, 0);
});
