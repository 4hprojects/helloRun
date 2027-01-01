'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const Event = require('../src/models/Event');
const User = require('../src/models/User');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const Accumulated = require('../src/models/AccumulatedActivitySubmission');
const Publication = require('../src/models/LeaderboardPublication');
const Standing = require('../src/models/LeaderboardStanding');
const engine = require('../src/services/leaderboard.service');
const build = require('../src/services/leaderboard-build.service');

const DATABASE = 'hellorun_leaderboard_model_test';
const DAY = 86_400_000;
const past = new Date(Date.now() - DAY);

async function seedEvent(slug, accumulated) {
  const eventId = new mongoose.Types.ObjectId();
  await Event.collection.insertOne({
    _id: eventId,
    slug,
    title: `Model Event ${slug}`,
    status: 'published',
    eventStartAt: new Date(Date.now() - 40 * DAY),
    eventEndAt: new Date(Date.now() + DAY),
    updatedAt: past,
    raceDistances: ['5K', '10K'],
    virtualCompletionMode: accumulated ? 'accumulated_distance' : 'single_activity',
    targetDistanceKm: accumulated ? 100 : null,
    challengeMetrics: accumulated ? ['distance', 'steps'] : undefined,
    leaderboardRecognitionEnabled: true,
    leaderboardSettings: {
      enabled: true,
      visibility: 'public',
      type: accumulated ? 'accumulated_challenge' : 'race_result',
      showPending: true,
      showHighestElevationCard: accumulated,
      showMostConsistentCard: accumulated
    }
  });

  // Runners 0..5: two categories, tied totals, one without consent, one pending.
  for (let i = 0; i < 6; i += 1) {
    const userId = new mongoose.Types.ObjectId();
    const registrationId = new mongoose.Types.ObjectId();
    await User.collection.insertOne({ _id: userId, userId: `${slug}-${i}`, email: `${slug}-${i}@example.invalid`, firstName: 'Model', lastName: `Runner${i}` });
    const raceDistance = i % 3 === 0 ? '10K' : '5K';
    await Registration.collection.insertOne({
      _id: registrationId, eventId, userId, raceDistance, confirmationCode: `HR-${slug}-${i}`, consentToLeaderboard: i !== 4
    });
    const activity = (day, extra = {}) => ({
      eventId, registrationId, runnerId: userId, raceDistance, participationMode: 'virtual',
      distanceKm: i < 2 ? 5 : 5 - i * 0.5, elapsedMs: 1_500_000 + i * 1000, steps: 3000 + i, elevationGain: 10 * i,
      status: i === 5 ? 'submitted' : 'approved', suspiciousFlag: false,
      runDate: new Date(Date.now() - day * DAY), submittedAt: past, reviewedAt: past, updatedAt: past, ...extra
    });
    if (accumulated) {
      // Runner 1 has enough active days to appear in the consistency ranking.
      const days = i === 1 ? 16 : 2;
      await Accumulated.collection.insertMany(Array.from({ length: days }, (_, day) => activity(day + 1)));
    } else {
      await Submission.collection.insertOne(activity(1));
    }
  }
  return eventId;
}

let raceId;

test.before(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${DATABASE}`;
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  await Promise.all([Standing.createIndexes(), Publication.createIndexes()]);
  raceId = await seedEvent('model-race', false);
  await seedEvent('model-accumulated', true);
});

test.after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

const plain = (value) => JSON.parse(JSON.stringify(value));

test('a published generation matches the engine for every variant', async () => {
  for (const slug of ['model-race', 'model-accumulated']) {
    const result = await build.buildEventReadModel(slug);
    assert.equal(result.status, 'published');
    const event = await engine.getLeaderboardEventBySlug(slug);
    const publication = await Publication.findById(event._id).lean();
    const variants = build.listVariants(event);
    assert.ok(variants.length >= (slug === 'model-race' ? 1 : 5), `${slug} variants: ${variants.length}`);
    for (const variant of variants) {
      const expected = await variant.load();
      assert.ok(expected.some((group) => group.entries.length), `${slug} ${variant.key} has no entries`);
      assert.deepEqual(plain(await build.readBaseGroups(publication, variant.key)), plain(expected), `${slug} ${variant.key}`);
    }
    assert.equal(publication.rowCount, await Standing.countDocuments({ eventId: event._id, generation: publication.generation }));
  }
});

test('rebuilding keeps only the current and previous generations', async () => {
  await build.buildEventReadModel('model-race');
  await build.buildEventReadModel('model-race');
  await build.buildEventReadModel('model-race');
  assert.equal((await Standing.distinct('generation', { eventId: raceId })).length, 2);
});

test('a dry run writes nothing', async () => {
  const before = await Standing.countDocuments();
  const result = await build.buildEventReadModel('model-race', { apply: false });
  assert.equal(result.status, 'dry-run');
  assert.ok(result.rowCount > 0 && result.bytes > 0);
  assert.equal(await Standing.countDocuments(), before);
});

test('a failure before publication leaves the current generation untouched', async () => {
  const before = await Publication.findById(raceId).lean();
  const rows = await Standing.countDocuments({ eventId: raceId });
  await assert.rejects(build.buildEventReadModel('model-race', {
    deps: { beforePublish: async () => { throw new Error('crash'); } }
  }), /crash/);
  assert.equal((await Publication.findById(raceId).lean()).generation, before.generation);
  assert.equal(await Standing.countDocuments({ eventId: raceId }), rows);
});

test('a build overtaken by another does not overwrite it', async () => {
  let winner;
  const result = await build.buildEventReadModel('model-race', {
    deps: { beforePublish: async () => { winner = await build.buildEventReadModel('model-race'); } }
  });
  assert.equal(result.status, 'superseded');
  assert.equal((await Publication.findById(raceId).lean()).generation, winner.generation);
});

test('ordered and own-standing reads use their indexes', async () => {
  const { generation } = await Publication.findById(raceId).lean();
  const row = await Standing.findOne({ eventId: raceId, generation }).lean();
  for (const query of [
    Standing.find({ eventId: raceId, generation, variant: row.variant, groupKey: row.groupKey }).sort({ position: 1 }),
    Standing.find({ runnerId: row.runnerId, eventId: raceId, generation })
  ]) {
    const explained = JSON.stringify((await query.explain('queryPlanner')).queryPlanner.winningPlan);
    assert.match(explained, /IXSCAN/);
    assert.doesNotMatch(explained, /COLLSCAN|"SORT"/);
  }
});
