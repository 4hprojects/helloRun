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

test('the draft builder stays private and the page labels the dates as HelloRun dates', () => {
  const event = build();
  assert.equal(event.validateSync(), undefined);
  assert.equal(event.status, 'draft');
  assert.equal(event.excludeFromSitemap, true);
  assert.equal(event.approvedAt, null);
  assert.equal(isPublicEventVisible(event, new Date('2027-02-10T00:00:00+08:00')), false);
  assert.match(event.eventDetailsMarkdown, /HelloRun's own challenge dates/);
  assert.match(event.eventDetailsMarkdown, /not affiliated with or endorsed by/);
  assert.deepEqual(event.raceDistances, ['5K', '10K', '21K', '50K']);
});

test('the artwork the draft uploads exists', async () => {
  for (const name of Object.values(assetFiles(SLUG))) {
    const metadata = await sharp(path.join(__dirname, '../docs/campaigns', SLUG, name)).metadata();
    assert.ok(metadata.width > 0, name);
  }
});

test('the published payload is public and keeps the same dates', () => {
  const { buildFlowerFestivalRunPayload } = require('../src/content/events/flower-festival-run-2027');
  const event = new Event(buildFlowerFestivalRunPayload({
    organizerId: new mongoose.Types.ObjectId(),
    approvedBy: new mongoose.Types.ObjectId(),
    referenceCode: 'FLOWER-TEST',
    registrationOpenAt: new Date('2026-12-31T12:00:00+08:00')
  }));
  assert.equal(event.validateSync(), undefined);
  assert.equal(event.status, 'published');
  assert.equal(event.eventEndAt.toISOString(), '2027-02-28T15:59:59.000Z');
});
