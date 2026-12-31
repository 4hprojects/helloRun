'use strict';

// Suggested edits against the isolated development MongoDB (npm run test:isolated).

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });
const { assertTestDatabasesAreSafe } = require('../src/scripts/test-db-guard');
assertTestDatabasesAreSafe(['tests/submission-edit-suggestion.service.integration.test.js']);
process.env.SUBMISSION_EDIT_SUGGESTIONS_ENABLED = 'true';

const User = require('../src/models/User');
const Event = require('../src/models/Event');
const Submission = require('../src/models/Submission');
const AccumulatedActivitySubmission = require('../src/models/AccumulatedActivitySubmission');
const Notification = require('../src/models/Notification');
const runnerSubmissions = require('../src/services/runner-submissions.service');
const Suggestion = require('../src/models/SubmissionEditSuggestion');
const service = require('../src/services/submission-edit-suggestion.service');
const gate = require('../src/services/edit-suggestion-gate.service');
const { processEditSuggestions } = require('../src/services/edit-suggestion-schedule.service');
const { reviewSubmission } = require('../src/services/submission.service');
const { correctSubmissionValues } = require('../src/services/submission-correction.service');

const oid = () => new mongoose.Types.ObjectId();
const DAY = 24 * 60 * 60 * 1000;
const RUN_DATE = new Date('2026-09-18T00:00:00.000Z');

const ids = { organiser: oid(), runner: oid(), stranger: oid(), event: oid() };
const created = [];

async function insert(Model, document) {
  await Model.collection.insertOne(document);
  created.push([Model, document._id]);
  return document;
}

async function makeEntry(overrides = {}, Model = Submission) {
  return insert(Model, {
    _id: oid(),
    eventId: ids.event,
    runnerId: ids.runner,
    registrationId: oid(),
    participationMode: 'virtual',
    raceDistance: '5K',
    distanceKm: 5,
    elapsedMs: 1804000,
    runDate: RUN_DATE,
    runType: 'run',
    status: 'submitted',
    organizerCorrections: [],
    proof: { key: 'proof', url: 'https://example.test/proof.png' },
    ...overrides
  });
}

const propose = (entry, changes = { elapsedMs: 1840000 }, extra = {}) => service.propose({
  submissionId: entry._id,
  actorUserId: ids.organiser,
  actorRole: 'organiser',
  changes,
  note: 'The screenshot shows 30:40.',
  ...extra
});

const respond = (suggestion, decision, extra = {}) => service.respond({
  suggestionId: suggestion._id,
  submissionId: suggestion.submissionId,
  runnerId: ids.runner,
  decision,
  reply: decision === 'decline' ? 'My watch shows 30:04.' : '',
  ...extra
});

const review = (entry, action = 'approve') => reviewSubmission({
  submissionId: entry._id, organizerId: ids.organiser, reviewerRole: 'organiser', action, rejectionReason: 'unreadable'
});

const reload = (entry, Model = Submission) => Model.findById(entry._id).lean();

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await Suggestion.init();
  await insert(User, { _id: ids.organiser, email: `org-${ids.organiser}@example.test`, role: 'organiser', firstName: 'Org' });
  await insert(User, { _id: ids.runner, email: `run-${ids.runner}@example.test`, role: 'runner', firstName: 'Run' });
  await insert(Event, {
    _id: ids.event, organizerId: ids.organiser, title: 'Suggestion test', slug: `suggestion-test-${ids.event}`,
    referenceCode: `T${String(ids.event).slice(-8)}`, status: 'published'
  });
});

test.after(async () => {
  await Notification.deleteMany({ userId: { $in: [ids.organiser, ids.runner] } });
  const entryIds = created.map(([, id]) => id);
  await Suggestion.deleteMany({ submissionId: { $in: entryIds } });
  for (const [Model, id] of created) await Model.collection.deleteOne({ _id: id });
  await new Promise((resolve) => setTimeout(resolve, 1000));
  await mongoose.disconnect();
  setTimeout(() => process.exit(), 200).unref();
});

test('30:04 to 30:40 is suggested, accepted and applied, and still needs approval', async () => {
  const entry = await makeEntry();
  const suggestion = await propose(entry);
  assert.equal(suggestion.status, 'pending');
  assert.equal((await reload(entry)).elapsedMs, 1804000, 'nothing changes before the runner accepts');

  const result = await respond(suggestion, 'accept');
  assert.equal(result.outcome, 'accepted');
  const saved = await reload(entry);
  assert.equal(saved.elapsedMs, 1840000);
  assert.equal(saved.status, 'submitted');
  assert.equal(String(saved.organizerCorrections[0].editedBy), String(ids.organiser));
  assert.equal(String(saved.organizerCorrections[0].acceptedBy), String(ids.runner));
  assert.ok((await Suggestion.findById(suggestion._id).lean()).appliedAt);
  await assert.rejects(() => respond(suggestion, 'accept'), /no longer open/);
  await assert.rejects(() => respond(suggestion, 'decline'), /no longer open/);
});

test('a pending suggestion holds review until it is withdrawn', async () => {
  const entry = await makeEntry();
  const suggestion = await propose(entry);
  await assert.rejects(() => review(entry, 'approve'), /suggested edit waiting/);
  await assert.rejects(() => review(entry, 'reject'), /suggested edit waiting/);
  assert.equal((await reload(entry)).status, 'submitted');
  await assert.rejects(() => propose(entry), /already has a suggestion/);

  await service.withdraw({ suggestionId: suggestion._id, actorUserId: ids.organiser, actorRole: 'organiser' });
  assert.equal(await gate.hasPendingSuggestion(entry._id), false);
  await assert.rejects(() => respond(suggestion, 'accept'), /no longer open/);
});

test('declining needs a reason and changes nothing', async () => {
  const entry = await makeEntry();
  const suggestion = await propose(entry);
  await assert.rejects(() => respond(suggestion, 'decline', { reply: 'no' }), /at least 5 characters/);
  assert.equal((await respond(suggestion, 'decline')).outcome, 'declined');
  assert.equal((await reload(entry)).elapsedMs, 1804000);
  assert.equal(await gate.hasPendingSuggestion(entry._id), false);
});

test('a stale value, a late response and a direct edit all leave the entry alone', async () => {
  const stale = await makeEntry();
  const first = await propose(stale);
  await Submission.collection.updateOne({ _id: stale._id }, { $set: { elapsedMs: 1700000 } });
  assert.equal((await respond(first, 'accept')).outcome, 'superseded');
  assert.equal((await reload(stale)).elapsedMs, 1700000);

  const late = await makeEntry();
  const second = await propose(late);
  await assert.rejects(() => respond(second, 'accept', { now: new Date(Date.now() + 6 * DAY) }), /no longer open/);

  const edited = await makeEntry();
  const third = await propose(edited);
  await correctSubmissionValues({
    submissionId: edited._id, actorUserId: ids.organiser, actorRole: 'organiser',
    changes: { elapsedMs: 1900000 }, reason: 'Direct fix'
  });
  assert.equal((await Suggestion.findById(third._id).lean()).status, 'superseded');
});

test('own entries, guests, other runners, other organisers and rejected entries are refused', async () => {
  await assert.rejects(async () => propose(await makeEntry({ runnerId: ids.organiser })), /your own entry/);
  await assert.rejects(async () => propose(await makeEntry({ runnerId: null })), /no runner account/);
  await assert.rejects(async () => propose(await makeEntry({ status: 'rejected' })), /submitted or approved/);
  await assert.rejects(
    async () => propose(await makeEntry(), { elapsedMs: 1840000 }, { actorUserId: ids.stranger }),
    /inaccessible/
  );
  await assert.rejects(async () => propose(await makeEntry(), { runType: 'walk' }), /No changes/);
  const suggestion = await propose(await makeEntry());
  await assert.rejects(() => respond(suggestion, 'accept', { runnerId: ids.stranger }), /no longer open/);
});

test('an approved entry stays approved, and linked entries with the old value follow', async () => {
  const submissionAttemptId = `attempt-${oid()}`;
  const source = await makeEntry({ status: 'approved', submissionAttemptId });
  const linked = await makeEntry({ status: 'approved', submissionAttemptId });
  const different = await makeEntry({ status: 'approved', submissionAttemptId, elapsedMs: 2000000 });

  const result = await respond(await propose(source), 'accept');
  assert.equal(result.linkedApplied, 1);
  assert.equal((await reload(source)).elapsedMs, 1840000);
  assert.equal((await reload(source)).status, 'approved');
  assert.equal((await reload(linked)).elapsedMs, 1840000);
  assert.equal((await reload(different)).elapsedMs, 2000000);
});

test('accumulated entries work, and a pending one counts against their registration', async () => {
  const activity = await makeEntry({ status: 'approved' }, AccumulatedActivitySubmission);
  const suggestion = await propose(activity, { distanceKm: 5.4 });
  assert.equal(suggestion.submissionKind, 'accumulated');
  assert.equal(await gate.countPendingSuggestionsForRegistration(activity.registrationId), 1);
  await respond(suggestion, 'accept');
  assert.equal((await reload(activity, AccumulatedActivitySubmission)).distanceKm, 5.4);
  assert.equal(await gate.countPendingSuggestionsForRegistration(activity.registrationId), 0);
});

test('the runner is told, sees the suggestion, and the reviewer hears the answer', async () => {
  const entry = await makeEntry();
  const suggestion = await propose(entry);
  const notice = await Notification.findOne({ userId: ids.runner, 'metadata.suggestionId': String(suggestion._id) }).lean();
  assert.equal(notice.href, `/runner/submissions/${entry._id}`);
  assert.match(notice.message, /00:30:04 to 00:30:40/);

  const list = await runnerSubmissions.listRunnerSubmissions(ids.runner, { status: 'suggested_edit' });
  assert.ok(list.items.some((item) => item.submissionId === String(entry._id) && item.hasSuggestedEdit));
  const detail = await runnerSubmissions.getRunnerSubmissionDetail(ids.runner, entry._id);
  assert.equal(detail.editSuggestion.isPending, true);

  await respond(suggestion, 'decline');
  const answer = await Notification.findOne({ userId: ids.organiser, 'metadata.suggestionId': String(suggestion._id) }).lean();
  assert.match(answer.title, /kept their value/);
  assert.match(answer.message, /My watch shows 30:04/);
});

test('reminders go once each, expiry returns the entry to the reviewer without changing it', async () => {
  await Suggestion.deleteMany({ eventId: ids.event });
  const entry = await makeEntry();
  const suggestion = await propose(entry);
  const at = (days) => new Date(suggestion.expiresAt.getTime() - (5 - days) * DAY);
  const runs = async (days) => processEditSuggestions({ now: at(days) });
  const reminders = () => Notification.countDocuments({ 'metadata.suggestionId': String(suggestion._id), type: 'result_edit_reminder' });

  assert.equal((await runs(1)).reminded, 0);
  const [first, second] = await Promise.all([runs(2.1), runs(2.1)]);
  assert.equal(first.reminded + second.reminded, 1, 'two processes send one reminder');
  assert.equal((await runs(3)).reminded, 0);
  assert.equal((await runs(4.1)).reminded, 1);
  assert.equal((await runs(4.5)).reminded, 0);
  assert.equal(await reminders(), 2);

  assert.equal((await runs(5.1)).expired, 1);
  assert.equal((await runs(5.2)).expired, 0);
  assert.equal((await Suggestion.findById(suggestion._id).lean()).status, 'expired');
  const saved = await reload(entry);
  assert.equal(saved.elapsedMs, 1804000);
  assert.equal(saved.status, 'submitted');
  assert.equal(await gate.hasPendingSuggestion(entry._id), false);

  const delayed = await propose(await makeEntry());
  assert.equal((await processEditSuggestions({ now: new Date(delayed.expiresAt.getTime() - DAY / 2) })).reminded, 1);
  assert.equal((await Suggestion.findById(delayed._id).lean()).remindersSentAt.length, 2);

  await Submission.collection.updateOne({ _id: delayed.submissionId }, { $set: { status: 'rejected' } });
  assert.equal((await processEditSuggestions({ now: at(2.1) })).superseded, 1);
});

test('with the flag off nothing is created and nothing is held', async () => {
  const entry = await makeEntry();
  await propose(entry);
  process.env.SUBMISSION_EDIT_SUGGESTIONS_ENABLED = 'false';
  try {
    assert.equal(await gate.hasPendingSuggestion(entry._id), false);
    await assert.rejects(async () => propose(await makeEntry()), /not available/);
  } finally {
    process.env.SUBMISSION_EDIT_SUGGESTIONS_ENABLED = 'true';
  }
});
