'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const Event = require('../src/models/Event');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const Accumulated = require('../src/models/AccumulatedActivitySubmission');
const engine = require('../src/services/leaderboard.service');
const build = require('../src/services/leaderboard-build.service');
const dirty = require('../src/services/leaderboard-dirty.service');

const DATABASE = 'hellorun_leaderboard_directory_test';
const DAY = 86_400_000;
const past = new Date(Date.now() - DAY);
const events = [];

test.before(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${DATABASE}`;
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  for (let e = 0; e < 5; e += 1) {
    const accumulated = e % 2 === 1;
    const eventId = new mongoose.Types.ObjectId();
    const slug = `directory-${e}`;
    events.push({ eventId, slug, accumulated });
    await Event.collection.insertOne({
      _id: eventId, slug, title: `Directory Event ${e}`, status: 'published', updatedAt: past,
      eventStartAt: new Date(Date.now() - (e + 1) * DAY), eventEndAt: new Date(Date.now() + DAY),
      raceDistances: [e < 3 ? '5K' : '10K'], eventType: 'virtual',
      virtualCompletionMode: accumulated ? 'accumulated_distance' : 'single_activity',
      targetDistanceKm: accumulated ? 100 : null,
      leaderboardRecognitionEnabled: true,
      leaderboardSettings: { enabled: true, visibility: 'public', type: accumulated ? 'accumulated_challenge' : 'race_result' }
    });
    for (let i = 0; i <= e; i += 1) {
      // An accumulated runner has several activities; a race entry has one result, so a
      // waiting race result belongs to another registration.
      const statuses = ['approved', 'approved', 'submitted'];
      const Model = accumulated ? Accumulated : Submission;
      let registrationId;
      for (const [n, status] of statuses.entries()) {
        if (!accumulated || n === 0) {
          registrationId = new mongoose.Types.ObjectId();
          await Registration.collection.insertOne({ _id: registrationId, eventId, userId: new mongoose.Types.ObjectId(), raceDistance: '5K', paymentStatus: 'paid' });
        }
        await Model.collection.insertOne({
          eventId, registrationId, runnerId: new mongoose.Types.ObjectId(), status, distanceKm: 5, elapsedMs: 1000 + n,
          runDate: past, submittedAt: past, reviewedAt: past, updatedAt: past
        });
      }
    }
  }
});

test.after(async () => {
  process.env.LEADERBOARD_DIRECTORY_SUMMARY_ENABLED = '';
  process.env.LEADERBOARD_READ_MODEL_ENABLED = '';
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const FILTERS = [{}, { sort: 'most-results' }, { sort: 'recent' }, { sort: 'event-date' }, { type: 'accumulated_challenge' }, { distance: '10K' }, { q: 'Event 3' }, { limit: 2, page: 2 }];

async function snapshot() {
  const out = [];
  for (const filters of FILTERS) {
    const data = await engine.getLeaderboardDiscoveryData(filters);
    out.push({ cards: data.cards, stats: data.stats, total: data.pagination.total });
  }
  return out;
}

// Count the source aggregations one directory read makes.
async function aggregations() {
  let count = 0;
  mongoose.set('debug', (collection, method) => {
    if (/submissions$/.test(collection) && method === 'aggregate') count += 1;
  });
  await engine.getLeaderboardDiscoveryData({});
  mongoose.set('debug', false);
  return count;
}

test('summaries give the same directory as live counting, without aggregating', async () => {
  const live = await snapshot();
  assert.equal(await aggregations(), 2);

  process.env.LEADERBOARD_READ_MODEL_ENABLED = 'true';
  process.env.LEADERBOARD_DIRECTORY_SUMMARY_ENABLED = 'true';
  for (const { slug } of events) await build.buildEventReadModel(slug);
  assert.deepEqual(await snapshot(), live);
  assert.equal(await aggregations(), 0);
});

test('an event with a pending change is counted live until it is rebuilt', async () => {
  const [first] = events;
  const row = await Submission.findOne({ eventId: first.eventId, status: 'submitted' });
  await Submission.updateOne({ _id: row._id }, { $set: { status: 'approved' } });
  assert.equal(await aggregations(), 2);
  const card = (await engine.getLeaderboardDiscoveryData({ q: 'Event 0' })).cards[0];
  assert.equal(card.verifiedCount, 3);
  assert.equal(card.pendingCount, 0);

  await build.buildEventReadModel(first.slug);
  await mongoose.model('LeaderboardUpdateJob').updateOne({ _id: first.eventId }, [{ $set: { processedRevision: '$requestedRevision' } }]);
  assert.equal(await aggregations(), 0);
  assert.equal((await engine.getLeaderboardDiscoveryData({ q: 'Event 0' })).cards[0].verifiedCount, 3);
  assert.ok(dirty.isReadModelEnabled());
});
