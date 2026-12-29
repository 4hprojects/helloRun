'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');

process.env.R2_PUBLIC_BASE_URL = 'https://files.hellorun.test';
const { renderShareCard, renderLinkImage, resolvePictureSource } = require('../src/services/share-card.service');

// The controller reads these when it loads, so they are replaced first.
const shared = require('../src/controllers/page/_shared');
const certificates = require('../src/services/certificateVerification.service');
const state = {};
const found = (value) => ({ select: () => ({ lean: async () => value }) });
shared.loadPublicBadgeVerification = async () => state.badge;
shared.getRunnerEarnedBadges = async () => state.badges;
shared.getRunnerPerformanceSnapshot = async () => state.snapshot;
shared.getPublishedEventBySlug = async () => state.event;
shared.User.findOne = (query) => { state.runnerQuery = query; return found(state.runner); };
shared.Blog.findOne = (query) => { state.blogQuery = query; return found(state.post); };
certificates.verifyCertificateNumber = async () => state.certificate;
const { getBlogLinkImage, ...controller } = require('../src/controllers/page/share-card.controller');

test.beforeEach(() => {
  Object.assign(state, {
    badge: { name: '50K Club', runnerName: 'Ana Cruz', earnedAt: new Date('2026-12-01'), imageUrl: '/images/badges/global-distance-50k.webp' },
    badges: [{ name: '50K Club', imageUrl: '/images/badges/global-distance-50k.webp', isFeatured: true }],
    snapshot: { metrics: { totalDistanceKm: 120.5, completedEvents: 3 } },
    runner: { _id: '1', userId: 'HR1', firstName: 'Ana', lastName: 'Cruz', avatarUrl: '' },
    event: { title: 'Sunrise Run', eventStartAt: new Date('2027-01-01'), posterImageUrl: '' },
    post: { title: 'How to pace', coverImageUrl: '' },
    certificate: { found: true, certificate: { status: 'valid', eventTitle: 'Sunrise Run', runnerName: 'Ana Cruz', distance: '10K', finishTime: '00:50:00', eventLogoUrl: '' } }
  });
});

async function request(handler) {
  const response = { statusCode: 200, headers: {} };
  const res = {
    status(code) { response.statusCode = code; return res; },
    set(name, value) { response.headers[name] = value; return res; },
    type(value) { response.type = value; return res; },
    send(body) { response.body = body; return res; }
  };
  await handler({ params: { userBadgeId: '1', userId: 'HR1', slug: 'run', certificateNumber: 'C1' } }, res);
  return response;
}

test('every shared page type has one 1080 by 1350 JPEG', async () => {
  for (const [name, handler] of Object.entries(controller)) {
    const response = await request(handler);
    assert.equal(response.statusCode, 200, name);
    assert.equal(response.type, 'image/jpeg', name);
    assert.equal(response.headers['Cache-Control'], 'public, max-age=3600', name);
    const { format, width, height } = await sharp(response.body).metadata();
    assert.deepEqual({ format, width, height }, { format: 'jpeg', width: 1080, height: 1350 }, name);
  }
});

test('pages that are not public have no image', async () => {
  Object.assign(state, { badge: null, runner: null, event: null, post: null, certificate: { found: true, certificate: { status: 'revoked' } } });
  for (const [name, handler] of Object.entries(controller)) {
    if (name === 'getEventsListShareImage') continue;
    const response = await request(handler);
    assert.equal(response.statusCode, 404, name);
    assert.equal(response.headers['Cache-Control'], undefined, name);
  }
  assert.equal(state.runnerQuery.role, 'runner');
  assert.equal(state.blogQuery.status, 'published');
  assert.deepEqual(state.blogQuery.isDeleted, { $ne: true });
  assert.ok(state.blogQuery.publishedAt.$lte instanceof Date);
});

test('pictures load only from public files and HelloRun image storage', async () => {
  assert.deepEqual(resolvePictureSource('https://files.hellorun.test/a.webp'), { url: 'https://files.hellorun.test/a.webp' });
  assert.match(resolvePictureSource('/images/helloRun-icon.png').file, /src[\\/]public[\\/]images[\\/]helloRun-icon\.png$/);
  assert.match(resolvePictureSource('/../../.env').file, /src[\\/]public[\\/]\.env$/);
  for (const address of [
    '', '//evil.test/a.png', 'http://files.hellorun.test/a.png', 'https://files.hellorun.test.evil.test/a.png',
    'https://user@files.hellorun.test/a.png', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'data:image/png;base64,AA'
  ]) assert.equal(resolvePictureSource(address), null, address);
});

test('a storage address that redirects or sends another file type is not used', async (t) => {
  const calls = [];
  t.mock.method(global, 'fetch', async (address, options) => {
    calls.push({ address, options });
    return new Response('<svg/>', { headers: { 'content-type': 'image/svg+xml' } });
  });
  const image = await renderShareCard({ kicker: 'Badge', title: 'Wrong type', details: [], imageUrl: 'https://files.hellorun.test/a.svg' });
  assert.equal(calls[0].options.redirect, 'error');
  assert.ok(calls[0].options.signal);
  assert.equal((await sharp(image).metadata()).width, 1080);
});

test('long names stay inside the image', async () => {
  const image = await renderShareCard({
    kicker: 'Running event', title: `${'Extraordinarily long title '.repeat(12)}${'W'.repeat(80)}`, details: ['W'.repeat(200), 'Peña – Ñuñez'], imageUrl: ''
  });
  // The 60 pixels at the right edge hold only the pale background.
  const edge = await sharp(image).extract({ left: 1020, top: 830, width: 60, height: 500 }).png().toBuffer();
  const { channels } = await sharp(edge).stats();
  assert.ok(channels.every((channel) => channel.min > 200));
});

test('the same card is drawn once', async () => {
  const card = { kicker: 'A', title: 'B', details: [], imageUrl: '' };
  assert.equal(renderShareCard(card), renderShareCard({ ...card }));
  await renderShareCard(card);
});

test('a blog link preview is a 1200 by 630 JPEG', async () => {
  state.post = { title: 'How to pace', coverImageUrl: '/images/badges/global-distance-50k.webp' };
  const response = await request(getBlogLinkImage);
  assert.equal(response.type, 'image/jpeg');
  const { format, width, height } = await sharp(response.body).metadata();
  assert.deepEqual({ format, width, height }, { format: 'jpeg', width: 1200, height: 630 });
});

test('a link preview needs a published post with allowed artwork', async () => {
  assert.equal(await renderLinkImage('https://evil.test/a.png'), null);
  for (const post of [null, { coverImageUrl: '' }, { coverImageUrl: 'https://evil.test/a.png' }]) {
    state.post = post;
    assert.equal((await request(getBlogLinkImage)).statusCode, 404);
  }
});
