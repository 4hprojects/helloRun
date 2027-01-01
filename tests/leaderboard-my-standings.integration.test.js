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
  await Registration.collection.insertOne({ _id, eventId, userId, raceDistance, status: 'confirmed', consentToLeaderboard: true, confirmationCode: `HR-${_id}`, ...fields });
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
    _id: new mongoose.Types.ObjectId(), eventId, userId, raceDistance: '5K', status: 'confirmed', consentToLeaderboard: true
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

const build = require('../src/services/leaderboard-build.service');
const Job = require('../src/models/LeaderboardUpdateJob');
const Publication = require('../src/models/LeaderboardPublication');
const Standing = require('../src/models/LeaderboardStanding');

const plain = (value) => JSON.parse(JSON.stringify(value));

test('my-standing finds ranks past 500 with the right neighbours', async () => {
  for (const rank of [1, 500, 501, RUNNERS]) {
    const result = await engine.getMyStanding(slug, String(users[rank - 1]));
    assert.equal(result.standing.rank, rank);
    assert.equal(result.stats.verifiedEntries, RUNNERS);
    const expected = [rank - 2, rank - 1, rank, rank + 1, rank + 2].filter((value) => value >= 1 && value <= RUNNERS);
    assert.deepEqual(result.nearby.map((row) => row.rank), expected);
    assert.equal(result.nearby.filter((row) => row.isCurrentUser).length, 1);
  }
});

test('neighbours never pass the public cutoff', async () => {
  await Event.updateOne({ _id: eventId }, { $set: { 'leaderboardSettings.publicRankCutoff': 5 } });
  assert.deepEqual((await engine.getMyStanding(slug, String(users[4]))).nearby.map((row) => row.rank), [3, 4, 5]);
  const below = await engine.getMyStanding(slug, String(users[39]));
  assert.equal(below.standing.rank, 40);
  assert.deepEqual(below.nearby, []);
});

test('the indexed path returns the same standing and reads only a few rows', async () => {
  const people = [users[0], users[4], users[39], users[500], users[RUNNERS - 1], extra.tenK, extra.hidden, extra.pending, extra.idle];
  const snapshot = async () => {
    const out = [];
    for (const userId of people) out.push(plain(await engine.getMyStanding(slug, String(userId))));
    return out;
  };
  for (const cutoff of [5, 0]) {
    process.env.LEADERBOARD_DETAIL_SNAPSHOT_ENABLED = '';
    process.env.LEADERBOARD_READ_MODEL_ENABLED = '';
    await Event.updateOne({ _id: eventId }, { $set: { 'leaderboardSettings.publicRankCutoff': cutoff } });
    const live = await snapshot();

    process.env.LEADERBOARD_READ_MODEL_ENABLED = 'true';
    process.env.LEADERBOARD_DETAIL_SNAPSHOT_ENABLED = 'true';
    await Promise.all([Standing.createIndexes(), Publication.createIndexes()]);
    await build.buildEventReadModel(slug);
    await Job.deleteMany({});
    const published = await snapshot();
    for (let i = 0; i < people.length; i += 1) assert.deepEqual(published[i], live[i], `cutoff ${cutoff}, person ${i}`);
  }

  let rowsRead = 0;
  mongoose.set('debug', (collection, method, filter) => {
    if (collection === 'leaderboardstandings' && method === 'find' && !filter.position) rowsRead += 1;
  });
  assert.equal((await engine.getMyStanding(slug, String(users[500]))).standing.rank, 501);
  mongoose.set('debug', false);
  assert.equal(rowsRead, 0, 'no unbounded standings query');
  process.env.LEADERBOARD_DETAIL_SNAPSHOT_ENABLED = '';
  process.env.LEADERBOARD_READ_MODEL_ENABLED = '';
});
