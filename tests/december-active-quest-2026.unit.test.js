const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const {
  SLUG, DESCRIPTION, buildCorrectedText, isDecemberActiveQuest2026
} = require('../src/content/events/december-active-quest-2026');
const { readAssets, replaceArtwork } = require('../src/scripts/update-january-quest-artwork');

const ASSET_DIR = path.join(__dirname, '../docs/campaigns', SLUG);
const SUMMARY = 'Join November Active Quest 2026, a free challenge. Your Distance. Your Pace. Your Quest.';
const RANGE = '**December 24, 2026** through **December 22, 2026**';
const page = {
  description: SUMMARY,
  eventDetailsMarkdown: `## About\n\n${SUMMARY}\n\nRegister from ${RANGE} in Asia/Manila.\n\n- Registration: ${RANGE}.\n- Final proof deadline: **January 14, 2027**.`
};

test('corrects the November text and the registration range, and nothing else', () => {
  const text = buildCorrectedText(page);
  assert.equal(text.description, DESCRIPTION);
  assert.doesNotMatch(text.eventDetailsMarkdown, /November|December 22/);
  assert.equal(text.eventDetailsMarkdown.split('through **December 30, 2026**').length, 3);
  assert.match(text.eventDetailsMarkdown, /Final proof deadline: \*\*January 14, 2027\*\*/);
  assert.ok(text.metaDescription.length <= 160);
});

test('refuses a page that no longer matches', () => {
  assert.throws(() => buildCorrectedText({ ...page, eventDetailsMarkdown: 'Edited by hand.' }), /check it by hand/);
  assert.throws(() => buildCorrectedText({ ...page, description: 'Edited by hand.' }), /check it by hand/);
});

test('artwork files have the sizes the event pages expect', async () => {
  const files = readAssets(ASSET_DIR, SLUG);
  const sizes = {
    banner: [1800, 600], poster: [1080, 1620], social: [1200, 630], heroWide: [2000, 667], heroPhone: [900, 576]
  };
  for (const [key, size] of Object.entries(sizes)) {
    const metadata = await sharp(files[key].buffer).metadata();
    assert.deepEqual([metadata.width, metadata.height], size, key);
  }
});

test('the image replacement applies only to this edition', async () => {
  const event = { slug: SLUG, seriesKey: 'active-quest', seriesYear: 2026, seriesMonth: 12 };
  assert.equal(isDecemberActiveQuest2026(event), true);
  assert.equal(isDecemberActiveQuest2026({ ...event, seriesMonth: 11 }), false);
  await assert.rejects(replaceArtwork({ ...event, seriesYear: 2027 }, {}, {}, isDecemberActiveQuest2026), /expected Active Quest edition/);
});
