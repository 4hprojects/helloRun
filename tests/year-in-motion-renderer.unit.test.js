'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { aggregateYear } = require('../src/services/year-in-motion-aggregate.service');
const { normalizeDesign, validateGoal, SIZES } = require('../src/services/year-in-motion.service');
const { renderPng, buildSvg, shareProjection } = require('../src/services/year-in-motion-renderer.service');
const summary = aggregateYear({ owner: 'private-owner', year: 2026, rows: [{ _id: 'private-source', runnerId: 'private-owner', status: 'approved', source: 'manual_upload', runDate: '2026-05-06T00:00:00Z', runType: 'run', distanceKm: 123.456, elapsedMs: 40000000, activityTiming: 'elapsed' }], awards: [] });
test('fixed formats render PNG magic, exact sizes and no private metadata', async () => {
  for (const [size, dimensions] of Object.entries(SIZES)) {
    const png = await renderPng(summary, { size });
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    const metadata = await sharp(png).metadata();
    assert.deepEqual([metadata.width, metadata.height], dimensions);
    assert.equal(metadata.exif, undefined);
    assert.equal(metadata.xmp, undefined);
  }
});
test('projection excludes source identity, proof, owner and email', async () => {
  const settings = normalizeDesign({ showName: true, alias: 'My running year' });
  const data = JSON.stringify(shareProjection({ ...summary, email: 'secret@example.com', proof: { key: 'secret-proof' } }, settings));
  for (const privateValue of ['private-owner', 'private-source', 'secret@example.com', 'secret-proof']) assert.equal(data.includes(privateValue), false);
  const svg = (await buildSvg(summary, settings)).toString();
  assert.match(svg, /123\.46 km/);
  assert.match(svg, /My running year/);
});
test('design and goal contracts reject injection, arbitrary metrics, dimensions and invalid targets', () => {
  for (const value of [-1, 0, Infinity, NaN, '2027', 100001, 0.1234]) assert.throws(() => validateGoal(value));
  assert.equal(validateGoal(2027), 2027000);
  assert.throws(() => normalizeDesign({ alias: '<script>bad</script>' }));
  assert.throws(() => normalizeDesign({ metrics: ['email'] }));
  assert.throws(() => normalizeDesign({ size: '5000x5000' }));
});
test('render concurrency rejects excess work and releases capacity afterward', async () => {
  const results = await Promise.allSettled([renderPng(summary, {}), renderPng(summary, {}), renderPng(summary, {})]);
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 2);
  assert.equal(results.find((result) => result.status === 'rejected').reason.status, 429);
  assert.ok((await renderPng(summary, {})).length > 0);
});
