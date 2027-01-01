'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const Event = require('../src/models/Event');
const User = require('../src/models/User');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const engine = require('../src/services/leaderboard.service');

const DATABASE = 'hellorun_leaderboard_standing_test';
const DAY = 86_400_000;
const past = new Date(Date.now() - DAY);
const RUNNERS = 620;
const eventId = new mongoose.Types.ObjectId();
const users = Array.from({ length: RUNNERS }, () => new mongoose.Types.ObjectId());
const extra = { tenK: new mongoose.Types.ObjectId(), hidden: new mongoose.Types.ObjectId(), pending: new mongoose.Types.ObjectId(), idle: new mongoose.Types.ObjectId() };
const slug = 'standing-event';

async function register(userId, raceDistance, fields = {}) {
  const _id = new mongoose.Types.ObjectId();
  await Registration.collection.insertOne({ _id, eventId, userId, raceDistance, consentToLeaderboard: true, confirmationCode: `HR-${_id}`, ...fields });
  return _id;
}

const submission = (registrationId, runnerId, raceDistance, elapsedMs, status = 'approved') => ({
  eventId, registrationId, runnerId, raceDistance, distanceKm: 5, elapsedMs, status,
  submittedAt: past, reviewedAt: past, updatedAt: past
});

test.before(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${DATABASE}`;
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  await Event.collection.insertOne({
    _id: eventId, slug, title: 'Standing Event', status: 'published', updatedAt: past,
    eventStartAt: past, eventEndAt: new Date(Date.now() + DAY), raceDistances: ['5K', '10K'],
    leaderboardRecognitionEnabled: true,
    leaderboardSettings: { enabled: true, visibility: 'public', type: 'race_result', publicRankCutoff: 5 }
  });
  await User.collection.insertMany([...users, ...Object.values(extra)].map((_id, i) => (
    { _id, userId: `st-${i}`, email: `st-${i}@example.invalid`, firstName: 'Stand', lastName: `Runner${i}` }
  )));
  const registrations = users.map((userId) => ({
    _id: new mongoose.Types.ObjectId(), eventId, userId, raceDistance: '5K', consentToLeaderboard: true
  }));
  await Registration.collection.insertMany(registrations.map((r, i) => ({ ...r, confirmationCode: `HR-${i}` })));
  await Submission.collection.insertMany(registrations.map((r, i) => submission(r._id, r.userId, '5K', 1_000_000 + i * 1000)));
  await Submission.collection.insertOne(submission(await register(extra.tenK, '10K'), extra.tenK, '10K', 3_000_000));
  await Submission.collection.insertOne(submission(await register(extra.hidden, '5K', { consentToLeaderboard: false }), extra.hidden, '5K', 900_000));
  await Submission.collection.insertOne(submission(await register(extra.pending, '10K'), extra.pending, '10K', 3_100_000, 'submitted'));
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const standing = (userId) => engine.findRunnerStanding(slug, String(userId));

test('ranks far past the page size are found', async () => {
  for (const rank of [1, 10, 11, 500, 501, RUNNERS]) {
    const result = await standing(users[rank - 1]);
    assert.equal(result.state, 'ranked', `rank ${rank}`);
    assert.equal(result.own.rank, rank);
    assert.equal(result.population, RUNNERS);
  }
});

test('listed rows stop at the public cutoff while the own rank is still given', async () => {
  const result = await standing(users[39]);
  assert.equal(result.entries.length, 5);
  assert.equal(result.own.rank, 40);
  assert.equal(result.entries.some((entry) => entry.isCurrentUser), false);
  assert.equal((await standing(users[2])).entries[2].isCurrentUser, true);
});

test('rows carry no identifiers', async () => {
  const result = await standing(users[39]);
  for (const row of [...result.entries, result.own]) {
    assert.deepEqual(Object.keys(row).filter((key) => /id$|Id$|email/i.test(key)), []);
  }
});

test('the runner is ranked in the category they registered for', async () => {
  const result = await standing(extra.tenK);
  assert.equal(result.groupKey, '10K');
  assert.equal(result.own.rank, 1);
});

test('states without a rank are told apart and invent none', async () => {
  assert.equal((await standing(new mongoose.Types.ObjectId())).state, 'not_registered');
  assert.equal((await standing(extra.hidden)).state, 'not_listed');
  assert.equal((await standing(extra.pending)).state, 'pending');
  await register(extra.idle, '5K');
  assert.equal((await standing(extra.idle)).state, 'unranked');
  assert.equal(await engine.findRunnerStanding('no-such-event', String(extra.idle)), null);
});

test('the homepage lists five rows by default and ten with the flag', async () => {
  await Event.updateOne({ _id: eventId }, { $set: { 'leaderboardSettings.publicRankCutoff': 0 } });
  const rows = async () => (await engine.getHomepageLeaderboardSlides()).find((s) => s.eventSlug === slug).entries.length;
  assert.equal(await rows(), 5);
  process.env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED = 'true';
  assert.equal(await rows(), 10);
  process.env.LEADERBOARD_HOMEPAGE_TOP10_ENABLED = '';
});
