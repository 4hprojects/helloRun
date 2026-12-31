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

test('mixed and walking-only PNGs label separate distances and confirmed badges in every format', async () => {
  const mixed = aggregateYear({ owner: 'a', year: 2026, rows: [
    { _id: 'run', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'run', distanceKm: 5, runDate: '2026-06-01T00:00:00Z' },
    { _id: 'walk', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 3, runDate: '2026-07-01T00:00:00Z' }
  ], awards: [{ id: 'good', year: 2026 }, { id: 'unresolved', year: 2026, unavailable: true }] });
  for (const [size, dimensions] of Object.entries(SIZES)) {
    const svg = (await buildSvg(mixed, { size, metrics: ['badges', 'walkingDistanceMeters', 'walks'] })).toString();
    assert.match(svg, /aria-label="Running distance"/);
    assert.match(svg, /aria-label="Walking distance"/);
    assert.match(svg, /aria-label="Confirmed badges"/);
    assert.match(svg, /aria-label="5 km"/);
    assert.match(svg, /aria-label="3 km"/);
    const metadata = await sharp(await renderPng(mixed, { size })).metadata();
    assert.deepEqual([metadata.width, metadata.height], dimensions);
  }
  const walkingOnly = aggregateYear({ owner: 'a', year: 2026, rows: [{ _id: 'walk', runnerId: 'a', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 3, runDate: '2026-07-01T00:00:00Z' }], awards: [] });
  const projection = shareProjection(walkingOnly, normalizeDesign());
  assert.equal(projection.distance, '0 km');
  assert.equal(projection.walkingDistance, '3 km');
  assert.equal(projection.splitActivity, true);
});

test('highlight exports use allowlisted story facts and preserve privacy in square and story PNGs', async () => {
  const mixed = { ...aggregateYear({ owner: 'private-owner', year: 2026, rows: [
    { _id: 'private-proof-source', runnerId: 'private-owner', source: 'manual_upload', status: 'approved', runType: 'run', distanceKm: 5, runDate: '2026-06-01T00:00:00Z' },
    { _id: 'private-walk-source', runnerId: 'private-owner', source: 'manual_upload', status: 'approved', runType: 'walk', distanceKm: 3, runDate: '2026-07-01T00:00:00Z' }
  ], awards: [{ id: 'private-award-id', year: 2026, name: 'A verified achievement', earnedAt: '2026-06-01T00:00:00Z', imageUrl: 'https://untrusted.invalid/image.png' }, { id: 'unresolved', year: 2026, unavailable: true }], completions: [{ key: 'private-registration', year: 2026, title: 'An approved event', date: '2026-06-01T00:00:00Z' }] }), goal: { targetMeters: 10000, version: 1 } };
  for (const card of ['overview', 'running', 'walking', 'rhythm', 'highlights', 'achievements', 'goal']) {
    for (const size of ['square', 'story']) {
      const svg = (await buildSvg(mixed, { size }, card)).toString();
      for (const privateValue of ['private-owner', 'private-proof-source', 'private-walk-source', 'private-award-id', 'private-registration', 'untrusted.invalid']) assert.equal(svg.includes(privateValue), false);
      assert.match(svg, /confirmed only/);
      const metadata = await sharp(await renderPng(mixed, { size }, card)).metadata();
      assert.deepEqual([metadata.width, metadata.height], SIZES[size]);
    }
  }
  await assert.rejects(buildSvg(mixed, { size: 'landscape' }, 'overview'), /square or story/);
  await assert.rejects(buildSvg(mixed, { size: 'square' }, '../proof'), /available recap highlight/);
  await assert.rejects(buildSvg({ ...mixed, allowedActions: { export: false } }, { size: 'square' }, 'overview'), /No complete eligible summary/);
});

test('approved local badge artwork becomes embedded PNG, with no remote image requests', async () => {
  const earned = { ...summary, achievements: { badges: [{ name: 'Community', date: '2026-06-01', imageUrl: '/images/badges/hellorun-community.webp' }], events: [] }, metrics: { ...summary.metrics, badges: 1 } };
  const svg = (await buildSvg(earned, { size: 'square' }, 'achievements')).toString();
  const artwork = await sharp(require('node:path').resolve(__dirname, '../src/public/images/badges/hellorun-community.webp')).png().toBuffer();
  assert.ok(svg.includes(`data:image/png;base64,${artwork.toString('base64')}`));
  assert.doesNotMatch(svg, /data:image\/webp/);
  assert.match(svg, /Community/);
});
