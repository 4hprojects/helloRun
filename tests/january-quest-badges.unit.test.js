const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require('sharp');
const { BADGES, toNavy } = require('../src/scripts/build-january-quest-badges');
const { artworkFor } = require('../src/scripts/update-january-quest-badges');

const DIR = path.join(__dirname, '../docs/campaigns/january-active-quest-2027/badges');

test('every badge image exists at 512 px', async () => {
  for (const name of [...Object.values(BADGES), 'edition']) {
    const metadata = await sharp(path.join(DIR, `${name}.webp`)).metadata();
    assert.deepEqual([metadata.width, metadata.height], [512, 512], name);
  }
});

test('greens turn navy and warm colours are left alone', () => {
  const [r, g, b] = toNavy(Buffer.from([20, 83, 45, 255]));
  assert.ok(b > g && g > r);
  assert.deepEqual([...toNavy(Buffer.from([255, 176, 0, 255]))], [255, 176, 0, 255]);
});

test('distance badges use their distance art and all others the edition badge', () => {
  const distance = { requirementType: 'distance_completed', requirementValue: { raceDistance: '25K' } };
  assert.equal(artworkFor(distance), '25k-starter-quest');
  assert.equal(artworkFor({ requirementType: 'rank_achieved', requirementValue: { rank: 1, raceDistance: '25K' } }), 'edition');
  assert.equal(artworkFor({ requirementType: 'registration_confirmed' }), 'edition');
});
