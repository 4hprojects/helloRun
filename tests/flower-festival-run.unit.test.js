const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const mongoose = require('mongoose');
const sharp = require('sharp');
const Event = require('../src/models/Event');
const { SLUG, buildFlowerFestivalDraft } = require('../src/content/events/flower-festival-run-2027');
const { assetFiles } = require('../src/scripts/create-kickstart-run');
const { isPublicEventVisible } = require('../src/utils/public-event-visibility');

const build = () => new Event(buildFlowerFestivalDraft({
  organizerId: new mongoose.Types.ObjectId(),
  referenceCode: 'FLOWER-TEST',
  registrationOpenAt: new Date('2026-12-29T12:00:00+08:00')
}));

test('the event is only ever a private draft while its dates are unconfirmed', () => {
  const event = build();
  assert.equal(event.validateSync(), undefined);
  assert.equal(event.status, 'draft');
  assert.equal(event.excludeFromSitemap, true);
  assert.equal(event.approvedAt, null);
  assert.equal(isPublicEventVisible(event, new Date('2027-02-10T00:00:00+08:00')), false);
  assert.match(event.eventDetailsMarkdown, /dates on this draft are provisional/);
  assert.match(event.eventDetailsMarkdown, /not affiliated with or endorsed by/);
  assert.deepEqual(event.raceDistances, ['5K', '10K', '21K', '50K']);
});

test('the artwork the draft uploads exists', async () => {
  for (const name of Object.values(assetFiles(SLUG))) {
    const metadata = await sharp(path.join(__dirname, '../docs/campaigns', SLUG, name)).metadata();
    assert.ok(metadata.width > 0, name);
  }
});
