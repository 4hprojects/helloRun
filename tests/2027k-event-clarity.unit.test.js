const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { buildPublicEventView } = require('../src/utils/event-public-view');
const { build2027kChallengeEventPayload } = require('../src/content/events/2027k-hellorun-challenge');

const now = new Date('2026-12-24T00:00:00+08:00');
const payload = (overrides = {}) => ({
  ...build2027kChallengeEventPayload({ registrationOpenAt: new Date('2026-11-23T15:53:10+08:00'), now }),
  claimingMethod: 'delivery',
  ...overrides
});
const view = (overrides) => buildPublicEventView(payload(overrides), { now });
const essential = (event, key) => event.participantEssentials.find((item) => item.key === key)?.value;

test('a tagline is not presented as the eligibility statement', () => {
  assert.equal(essential(view(), 'eligibility'), undefined);
  assert.equal(
    essential(view({ description: 'An exclusive event of the College of Natural Sciences. Walk 50 km.' }), 'eligibility'),
    'An exclusive event of the College of Natural Sciences.'
  );
});

test('a distance-only challenge never asks for steps', () => {
  const event = view();
  assert.equal(essential(event, 'proof'), 'Upload a fitness-app screenshot, then enter the matching distance in HelloRun.');
  assert.doesNotMatch(event.virtualRules.proofInstructions, /steps/);
});

test('a single goal is stated, not offered as a choice', () => {
  assert.equal(view().challengeSummary, 'Reach 2,027 km by adding up approved activities during the official event window.');
});

test('the delivery default is hidden when the event has no physical rewards', () => {
  assert.equal(view().rewardDetails.claimingMethodLabel, '');
  assert.equal(view({ physicalRewardsEnabled: true }).rewardDetails.claimingMethodLabel, 'Delivery');
});

test('the listing card shows the full activity period and goal for the challenge', async () => {
  const Event = require('../src/models/Event');
  const original = { find: Event.find, countDocuments: Event.countDocuments, distinct: Event.distinct };
  // Apply select() like MongoDB does, so a field missing from the list query fails here.
  const pick = (value, fields) => value.map((item) => Object.fromEntries(
    fields.split(' ').filter((field) => field in item).map((field) => [field, item[field]])
  ));
  const query = (value) => new Proxy({}, {
    get: (_, key) => {
      if (key === 'then') return (resolve) => resolve(value);
      if (key === 'select') return (fields) => query(pick(value, fields));
      return () => query(value);
    }
  });
  Event.find = () => query([payload({ _id: '6b03f0e6828e10075486eb83' })]);
  Event.countDocuments = () => query(1);
  Event.distinct = () => query(['2027K']);
  try {
    const { buildPublicEventListPage } = require('../src/services/public-event-list.service');
    const [card] = (await buildPublicEventListPage({}, { baseUrl: 'https://example.com' })).events;
    assert.equal(card.startDateLabel, 'Jan 1–Dec 31, 2027');
    assert.equal(card.distanceLabel, '2,027 km');
  } finally {
    Object.assign(Event, original);
  }
});

test('email verification returns a new runner to the event they were joining', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/routes/authRoutes.js'), 'utf8');
  const handler = source.slice(source.indexOf("router.get('/verify-email/:token'"));
  const read = handler.indexOf('resolveSafeReturnTo(req.session?.returnTo)');
  const rotate = handler.indexOf('await startAuthenticatedSession(req, user)');
  const redirect = handler.indexOf('if (returnTo) return res.redirect(returnTo)');
  assert.ok(read > 0 && read < rotate && rotate < redirect);
});
