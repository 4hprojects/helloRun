'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
require('dotenv').config();

const Event = require('../src/models/Event');
const User = require('../src/models/User');
const Registration = require('../src/models/Registration');
const Submission = require('../src/models/Submission');
const Job = require('../src/models/LeaderboardUpdateJob');
const Publication = require('../src/models/LeaderboardPublication');
const Standing = require('../src/models/LeaderboardStanding');
const engine = require('../src/services/leaderboard.service');
const dirty = require('../src/services/leaderboard-dirty.service');
const updates = require('../src/services/leaderboard-update.service');

const DATABASE = 'hellorun_leaderboard_update_test';
const DAY = 86_400_000;
const past = new Date(Date.now() - DAY);
const eventId = new mongoose.Types.ObjectId();
const people = [0, 1, 2].map(() => ({
  user: new mongoose.Types.ObjectId(),
  registration: new mongoose.Types.ObjectId(),
  submission: new mongoose.Types.ObjectId()
}));
const later = () => new Date(Date.now() + 60_000);

const enable = () => { process.env.LEADERBOARD_READ_MODEL_ENABLED = 'true'; };
const eventDoc = () => engine.getLeaderboardEventBySlug('update-event');
const current = async () => updates.getCurrentPublication(await eventDoc(), { startedAt: past });
const job = () => Job.findById(eventId).lean();
async function runDue() {
  const claimed = await updates.claimJob(later());
  return claimed ? updates.processJob(claimed) : null;
}
const names = async () => {
  const publication = await current();
  const rows = await Standing.find({ eventId, generation: publication.generation }).sort({ position: 1 }).lean();
  return rows.map((row) => row.entry.runnerName);
};

test.before(async () => {
  const uri = new URL(process.env.MONGODB_URI);
  uri.pathname = `/${DATABASE}`;
  await mongoose.connect(uri.toString());
  await mongoose.connection.dropDatabase();
  await Promise.all([Job, Publication, Standing].map((model) => model.createIndexes()));
  await Event.collection.insertOne({
    _id: eventId, slug: 'update-event', title: 'Update Event', status: 'published', updatedAt: past,
    eventStartAt: past, eventEndAt: new Date(Date.now() + DAY), raceDistances: ['5K'],
    leaderboardRecognitionEnabled: true,
    leaderboardSettings: { enabled: true, visibility: 'public', type: 'race_result' }
  });
  for (const [i, person] of people.entries()) {
    await User.collection.insertOne({ _id: person.user, userId: `up-${i}`, email: `up-${i}@example.invalid`, firstName: `Name${i}`, lastName: 'Runner' });
    await Registration.collection.insertOne({ _id: person.registration, eventId, userId: person.user, raceDistance: '5K', consentToLeaderboard: true, updatedAt: past });
    await Submission.collection.insertOne({
      _id: person.submission, eventId, registrationId: person.registration, runnerId: person.user, raceDistance: '5K',
      distanceKm: 5, elapsedMs: 1_500_000 + i * 1000, status: 'approved', submittedAt: past, reviewedAt: past, updatedAt: past
    });
  }
});

test.after(async () => {
  process.env.LEADERBOARD_READ_MODEL_ENABLED = '';
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('nothing is marked or served while the read model is off', async () => {
  process.env.LEADERBOARD_READ_MODEL_ENABLED = '';
  await Submission.updateOne({ _id: people[0].submission }, { $set: { distanceKm: 5 } });
  assert.equal(await Job.countDocuments(), 0);
  assert.equal(await current(), null);
});

test('reconciliation builds a missing publication', async () => {
  enable();
  assert.equal((await updates.reconcile()).dirtied, 1);
  assert.equal((await runDue()).status, 'published');
  assert.equal((await names()).length, 3);
});

test('rapid changes share one job with a bounded wait', async () => {
  const start = new Date();
  await dirty.markEventsDirty(eventId, start);
  await dirty.markEventsDirty(eventId, new Date(start.getTime() + 2000));
  assert.equal((await job()).runAfter.getTime(), start.getTime() + 7000);
  await dirty.markEventsDirty(eventId, new Date(start.getTime() + 28_000));
  assert.equal((await job()).runAfter.getTime(), start.getTime() + dirty.MAX_WAIT_MS);
  assert.equal(await updates.claimJob(start), null);
  await runDue();
  assert.equal(await runDue(), null);
});

test('a withdrawn consent stops the publication at once and the rebuild drops the runner', async () => {
  await Registration.updateOne({ _id: people[0].registration }, { $set: { consentToLeaderboard: false } });
  assert.equal(await current(), null);
  await runDue();
  assert.deepEqual(await names(), ['Name1 R.', 'Name2 R.']);
});

test('saved documents, name changes and deletes mark the event', async () => {
  const submission = await Submission.findById(people[1].submission);
  submission.status = 'rejected';
  await submission.save({ validateBeforeSave: false });
  assert.equal(await current(), null);
  await runDue();
  assert.deepEqual(await names(), ['Name2 R.']);

  await User.updateOne({ _id: people[2].user }, { $set: { firstName: 'Renamed' } });
  assert.equal(await current(), null);
  await runDue();
  assert.deepEqual(await names(), ['Renamed R.']);

  const before = (await job()).requestedRevision;
  await User.updateOne({ _id: people[2].user }, { $set: { lastLoginAt: new Date() } });
  assert.equal((await job()).requestedRevision, before);

  await Submission.deleteOne({ _id: people[2].submission });
  await runDue();
  assert.deepEqual(await names(), []);
});

test('a write that marked nothing is found by reconciliation', async () => {
  await Submission.collection.updateOne({ _id: people[1].submission }, { $set: { status: 'approved', updatedAt: new Date() } });
  assert.equal((await updates.reconcile()).dirtied, 1);
  await runDue();
  assert.deepEqual(await names(), ['Name1 R.']);
  assert.equal((await updates.reconcile()).dirtied, 0);
});

test('a change during a build keeps the job dirty', async () => {
  await dirty.markEventsDirty(eventId);
  const claimed = await updates.claimJob(later());
  await updates.processJob(claimed, {
    deps: { build: async () => { await dirty.markEventsDirty(eventId); return { status: 'published' }; } }
  });
  assert.equal(await current(), null);
  await runDue();
  assert.ok(await current());
});

test('a leased job is not taken twice, and an expired lease is fenced off', async () => {
  await dirty.markEventsDirty(eventId);
  const first = await updates.claimJob(later());
  assert.equal(await updates.claimJob(later()), null);
  const second = await updates.claimJob(new Date(later().getTime() + updates.LEASE_MS));
  assert.ok(second);
  await updates.processJob(first, { deps: { build: async () => ({ status: 'published' }) } });
  assert.equal((await job()).leaseToken, second.leaseToken);
  await updates.processJob(second);
  assert.ok(await current());
});

test('a failed build is retried later and the event stays on the live path', async () => {
  await dirty.markEventsDirty(eventId);
  const claimed = await updates.claimJob(later());
  await updates.processJob(claimed, { deps: { build: async () => { throw new Error('boom'); } } });
  const failed = await job();
  assert.equal(failed.attempts, 1);
  assert.equal(failed.lastError, 'boom');
  assert.ok(failed.runAfter > new Date());
  assert.equal(await current(), null);
  await runDue();
  assert.equal((await job()).attempts, 0);
});

test('a restart trusts nothing until the sources are checked again', async () => {
  const restartedAt = new Date(Date.now() + 1);
  assert.equal(await updates.getCurrentPublication(await eventDoc(), { startedAt: restartedAt }), null);
  await updates.reconcile(new Date(restartedAt.getTime() + 1));
  assert.ok(await updates.getCurrentPublication(await eventDoc(), { startedAt: restartedAt }));
});

test('an event that stops being public loses its published copy', async () => {
  await Event.updateOne({ _id: eventId }, { $set: { status: 'draft' } });
  await runDue();
  assert.equal(await Publication.countDocuments(), 0);
  assert.equal(await Standing.countDocuments(), 0);
});

test('reconciliation removes replaced generations after an hour, not before', async () => {
  await Submission.collection.insertOne({
    eventId, registrationId: people[2].registration, runnerId: people[2].user, raceDistance: '5K',
    distanceKm: 5, elapsedMs: 1_700_000, status: 'approved', submittedAt: past, reviewedAt: past, updatedAt: past
  });
  await Event.updateOne({ _id: eventId }, { $set: { status: 'published' } });
  await updates.reconcile();
  await runDue();
  await dirty.markEventsDirty(eventId);
  await runDue();
  await updates.reconcile();
  assert.equal((await Standing.distinct('generation', { eventId })).length, 2);
  await updates.reconcile(new Date(Date.now() + 2 * 60 * 60 * 1000));
  const publication = await Publication.findById(eventId).lean();
  assert.deepEqual(await Standing.distinct('generation', { eventId }), [publication.generation]);
});
