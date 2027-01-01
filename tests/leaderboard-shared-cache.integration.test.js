'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const Event = require('../src/models/Event');
const User = require('../src/models/User');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const service = require('../src/services/leaderboard.service');

const DATABASE = 'hellorun_leaderboard_cache_test';
const ids = { event: new mongoose.Types.ObjectId(), user: new mongoose.Types.ObjectId(), registration: new mongoose.Types.ObjectId() };

function setFlag(value) {
  process.env.LEADERBOARD_SHARED_CACHE_ENABLED = value;
}

test.before(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${DATABASE}`;
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  const past = new Date(Date.now() - 86_400_000);
  await User.collection.insertOne({ _id: ids.user, userId: 'cache-1', email: 'cache@example.invalid', firstName: 'Cache', lastName: 'Runner' });
  await Event.collection.insertOne({
    _id: ids.event,
    slug: 'shared-cache-event',
    title: 'Shared Cache Event',
    status: 'published',
    eventStartAt: past,
    eventEndAt: new Date(Date.now() + 86_400_000),
    updatedAt: past,
    leaderboardRecognitionEnabled: true,
    leaderboardSettings: { enabled: true, visibility: 'public', type: 'race_result' }
  });
  await Registration.collection.insertOne({ _id: ids.registration, eventId: ids.event, userId: ids.user, raceDistance: '5K', consentToLeaderboard: true });
  await Submission.collection.insertOne({
    eventId: ids.event, registrationId: ids.registration, runnerId: ids.user, raceDistance: '5K',
    distanceKm: 5, elapsedMs: 1_500_000, status: 'approved', submittedAt: past, reviewedAt: past, updatedAt: past
  });
});

test.after(async () => {
  setFlag('');
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const read = async () => ({
  slides: await service.getHomepageLeaderboardSlides(),
  directory: (await service.getLeaderboardDiscoveryData({})).cards,
  board: (await service.getEventLeaderboard('shared-cache-event', {})).entries
});

test('cached reads match uncached reads, cold and warm', async () => {
  setFlag('');
  const uncached = await read();
  setFlag('true');
  assert.deepEqual(await read(), uncached);
  assert.deepEqual(await read(), uncached);
  assert.equal(uncached.board.length, 1);
});

test('withdrawn consent disappears on the next read after invalidation', async () => {
  setFlag('true');
  await read();
  await Registration.updateOne({ _id: ids.registration }, { $set: { consentToLeaderboard: false } });
  await service.invalidateLeaderboardCache('shared-cache-event');
  assert.equal((await read()).board.length, 0);
});

test('an event visibility change needs no invalidation call', async () => {
  setFlag('true');
  assert.equal((await read()).slides.length, 1);
  await Event.updateOne({ _id: ids.event }, { $set: { 'leaderboardSettings.visibility': 'private_until_published' } });
  assert.equal((await read()).slides.length, 0);
});

test('the public endpoint answers 304 until something changes, including below the listed rows', async () => {
  const controller = require('../src/controllers/page/leaderboard.controller');
  await Event.updateOne({ _id: ids.event }, { $set: { 'leaderboardSettings.visibility': 'public' } });
  process.env.LEADERBOARD_LIVE_REFRESH_ENABLED = 'true';
  setFlag('true');
  const call = (etag) => new Promise((resolve) => {
    const headers = {};
    const res = {
      setHeader: (name, value) => { headers[name] = value; },
      status(code) { this.code = code; return this; },
      json: (body) => resolve({ code: 200, body, headers }),
      end() { resolve({ code: this.code, headers }); }
    };
    controller.getPublicHomepageLeaderboards({ get fresh() { return etag === headers.ETag; } }, res);
  });

  const first = await call('');
  assert.equal(first.code, 200);
  assert.equal(first.headers['Cache-Control'], 'private, no-cache');
  assert.doesNotMatch(JSON.stringify(first.body), /registrationId|userId|submissionId|@/);
  assert.equal((await call(first.headers.ETag)).code, 304);
  await service.invalidateLeaderboardCache('shared-cache-event');
  assert.equal((await call(first.headers.ETag)).code, 200);

  process.env.LEADERBOARD_LIVE_REFRESH_ENABLED = '';
  assert.equal(await new Promise((resolve) => {
    controller.getPublicHomepageLeaderboards({}, { status(code) { return { json: () => resolve(code) }; } });
  }), 404);
});
