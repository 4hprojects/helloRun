'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');

const { PLATFORM_BADGE_CODES, resolveBadgeImageUrl } = require('../src/utils/badge-artwork');
const { BADGES } = require('../src/scripts/build-platform-badges');
const { ACTIVE_QUEST_ACHIEVEMENTS } = require('../src/services/active-quest-achievement.service');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function platformCodesInServices() {
  const milestones = JSON.parse(read('src/services/badge-progress.service.js').match(/GLOBAL_DISTANCE_MILESTONES_KM = (\[[^\]]+\])/)[1]);
  const literals = ['src/services/achievement.service.js', 'src/services/community-badge.service.js']
    .flatMap((file) => Array.from(read(file).matchAll(/badgeCode: '([^']+)'/g), (match) => match[1]));
  return [...milestones.map((km) => `global-distance-${km}k`), ...literals, ...ACTIVE_QUEST_ACHIEVEMENTS.map((item) => item.code)].sort();
}

test('every badge HelloRun awards has artwork', async () => {
  const codes = platformCodesInServices();
  assert.equal(codes.length, 16);
  assert.deepEqual([...PLATFORM_BADGE_CODES].sort(), codes);
  assert.deepEqual(BADGES.map((badge) => badge.code).sort(), codes);
  for (const code of codes) {
    const file = path.join(ROOT, 'src/public', resolveBadgeImageUrl({ badge_code: code }));
    const { width, height, format, hasAlpha } = await sharp(file).metadata();
    assert.deepEqual([width, height, format, hasAlpha], [512, 512, 'webp', true], code);
    assert.ok(fs.statSync(file).size < 80 * 1024, code);
  }
});

test('an event or badge image wins over the built-in artwork', () => {
  const badge_code = 'global-distance-5k';
  assert.equal(resolveBadgeImageUrl({ badge_code, badge_image_url: 'event', definition_image_url: 'badge' }), 'event');
  assert.equal(resolveBadgeImageUrl({ badge_code, badge_image_url: null, definition_image_url: 'badge' }), 'badge');
  assert.equal(resolveBadgeImageUrl({ badge_code }), '/images/badges/global-distance-5k.webp');
});

test('other badges without an image keep their icon', () => {
  assert.equal(resolveBadgeImageUrl({ badge_code: 'event-1-participant' }), '');
  assert.equal(resolveBadgeImageUrl(), '');
});
