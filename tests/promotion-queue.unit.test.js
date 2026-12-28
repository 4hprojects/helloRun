const test = require('node:test');
const assert = require('node:assert/strict');
const queue = require('../src/services/promotion-queue.service');
const { runScheduledPromotionBatch } = require('../src/workers/promotion-queue-worker');

const COUNTERS = { sent: 'sentCount', suppressed: 'suppressedCount', skipped: 'skippedCount', failed: 'failedCount', queued: 'queuedCount' };
const DAY_ONE = new Date('2026-12-29T02:00:00Z'); // 10:00 AM in Manila
const nextDay = (date, days) => new Date(date.getTime() + days * 86_400_000);

function createCampaign(id, count) {
  return {
    _id: id, eventId: 'event-1', status: 'scheduled', selectedCount: count,
    deliveries: Array.from({ length: count }, (_, i) => ({ userId: `${id}-u${i}`, email: `${id}-${i}@example.com`, status: 'pending' }))
  };
}

/** In-memory stand-in for the database, with the same atomic steps. */
function createStore(campaigns, { send, budget, event } = {}) {
  const store = {
    campaigns,
    clock: DAY_ONE,
    slots: {},
    emails: [],
    event: event || { _id: 'event-1', title: 'Run', slug: 'run', status: 'published' },
    budget: budget || { allowed: true }
  };
  const find = (id) => store.campaigns.find((campaign) => campaign._id === id);
  store.deps = {
    listActiveIds: async () => store.campaigns.filter((c) => c.status === 'scheduled').map((c) => c._id),
    loadCampaign: async (id) => structuredClone(find(id)),
    loadEvent: async () => store.event,
    checkBudget: async () => store.budget,
    reserveSlot: async (day, limit) => {
      if ((store.slots[day] || 0) >= limit) return false;
      store.slots[day] = (store.slots[day] || 0) + 1;
      return true;
    },
    releaseSlot: async (day) => { store.slots[day] -= 1; },
    claimRecipient: async (id, index, now) => {
      const campaign = find(id);
      const delivery = campaign.deliveries[index];
      if (campaign.status !== 'scheduled' || delivery.status !== 'pending') return false;
      Object.assign(delivery, { status: 'sending', updatedAt: now });
      return true;
    },
    finishRecipient: async (id, index, outcome) => {
      const campaign = find(id);
      if (campaign.deliveries[index].status !== 'sending') return;
      Object.assign(campaign.deliveries[index], outcome);
      if (outcome.status !== 'pending') campaign[COUNTERS[outcome.status]] = (campaign[COUNTERS[outcome.status]] || 0) + 1;
    },
    closeCampaign: async (id, values) => {
      const campaign = find(id);
      if (campaign.status !== 'scheduled') return false;
      Object.assign(campaign, values);
      return true;
    },
    send: async (options) => {
      store.emails.push(options.recipient.email);
      return send ? send(options, store) : { email: { status: 'sent' } };
    },
    wait: async () => {},
    now: () => store.clock
  };
  store.run = () => queue.processPromotionQueue({ limit: 20 }, store.deps);
  return store;
}

test('45 recipients go out as 20, 20 and 5 over three days', async () => {
  const store = createStore([createCampaign('a', 45)]);
  assert.equal((await store.run()).sent, 20);
  assert.equal((await store.run()).sent, 0, 'a second run on the same day sends nothing');
  store.clock = nextDay(DAY_ONE, 1);
  assert.equal((await store.run()).sent, 20);
  assert.equal(store.campaigns[0].status, 'scheduled');
  store.clock = nextDay(DAY_ONE, 2);
  assert.equal((await store.run()).sent, 5);
  assert.equal(store.campaigns[0].status, 'completed');
  assert.equal(new Set(store.emails).size, 45);
});

test('active campaigns split the limit evenly and unused share moves to the other', async () => {
  const even = createStore([createCampaign('a', 30), createCampaign('b', 30)]);
  await even.run();
  assert.deepEqual(even.campaigns.map((c) => c.sentCount), [10, 10]);

  const uneven = createStore([createCampaign('a', 3), createCampaign('b', 30)]);
  await uneven.run();
  assert.deepEqual(uneven.campaigns.map((c) => c.sentCount), [3, 17]);
});

test('two servers running together never pass the limit or email anyone twice', async () => {
  const store = createStore([createCampaign('a', 15), createCampaign('b', 15)]);
  await Promise.all([store.run(), store.run()]);
  assert.equal(store.emails.length, 20);
  assert.equal(new Set(store.emails).size, 20);
  assert.equal(store.slots['2026-12-29'], 20);
});

test('a budget block leaves everyone waiting and uses no slot', async () => {
  const store = createStore([createCampaign('a', 3)], { budget: { allowed: false, reason: 'Quota reserved.' } });
  assert.deepEqual(await store.run(), { sent: 0, stoppedBy: 'Quota reserved.' });
  assert.deepEqual(store.emails, []);

  const late = createStore([createCampaign('a', 3)], { send: () => ({ email: { status: 'skipped', skipped: true, reason: 'Hard stop' } }) });
  assert.equal((await late.run()).stoppedBy, 'Hard stop');
  assert.ok(late.campaigns[0].deliveries.every((d) => d.status === 'pending'));
  assert.equal(late.slots['2026-12-29'], 0);
});

test('a runner who opted out after queueing does not use a slot', async () => {
  const store = createStore([createCampaign('a', 21)], {
    send: ({ recipient }) => ({ email: recipient.email === 'a-0@example.com' ? { status: 'suppressed', reason: 'user_opt_out' } : { status: 'sent' } })
  });
  assert.equal((await store.run()).sent, 20);
  assert.equal(store.campaigns[0].suppressedCount, 1);
  assert.equal(store.campaigns[0].status, 'partial');
});

test('a closed event cancels the remaining emails', async () => {
  const store = createStore([createCampaign('a', 3)], { event: { status: 'published', registrationCloseAt: nextDay(DAY_ONE, -1) } });
  await store.run();
  assert.equal(store.campaigns[0].status, 'cancelled');
  assert.match(store.campaigns[0].stopReason, /Registration/);
  assert.deepEqual(store.emails, []);
});

test('cancelling during a run stops the next email', async () => {
  const store = createStore([createCampaign('a', 5)], {
    send: async (_options, current) => {
      if (current.emails.length === 2) assert.equal(await queue.cancelPromotionCampaign('a', current.deps), true);
      return { email: { status: 'sent' } };
    }
  });
  await store.run();
  assert.equal(store.emails.length, 2);
  assert.equal(store.campaigns[0].status, 'cancelled');
  assert.equal(await queue.cancelPromotionCampaign('a', store.deps), false);
});

test('an interrupted send is marked failed and never sent again', async () => {
  const campaign = createCampaign('a', 2);
  Object.assign(campaign.deliveries[0], { status: 'sending', updatedAt: new Date(DAY_ONE.getTime() - 3_600_000) });
  const store = createStore([campaign]);
  await store.run();
  assert.deepEqual(store.emails, ['a-1@example.com']);
  assert.equal(campaign.deliveries[0].status, 'failed');
  assert.equal(campaign.status, 'partial');
});

test('the worker waits until 9 AM in Manila', async () => {
  let runs = 0;
  const run = async () => { runs += 1; return { sent: 0 }; };
  await runScheduledPromotionBatch({ now: new Date('2026-12-29T00:59:00Z'), run });
  assert.equal(runs, 0);
  await runScheduledPromotionBatch({ now: new Date('2026-12-29T01:00:00Z'), run });
  assert.equal(runs, 1);
});

test('one Manila date shares one allowance across the UTC day change', () => {
  assert.equal(queue.getPromotionDay(new Date('2026-12-28T23:00:00Z')).dateKey, '2026-12-29');
  assert.equal(queue.getPromotionDay(new Date('2026-12-29T01:00:00Z')).dateKey, '2026-12-29');
});

test('the finish estimate follows the even split', () => {
  const [older, newer] = queue.estimatePromotionSchedule({ pendingCounts: [10, 40], usedToday: 0, dailyLimit: 20, now: DAY_ONE });
  assert.deepEqual(older, { todayCount: 10, finishDateKey: '2026-12-29' });
  assert.deepEqual(newer, { todayCount: 10, finishDateKey: '2026-12-31' });
  const [full] = queue.estimatePromotionSchedule({ pendingCounts: [5], usedToday: 20, dailyLimit: 20, now: DAY_ONE });
  assert.deepEqual(full, { todayCount: 0, finishDateKey: '2026-12-30' });
});

test('runners already waiting, or reached before a cancel, are not queued again', () => {
  const recipients = ['a', 'b', 'c', 'd', 'A'].map((name) => ({ email: `${name}@example.com` }));
  const result = queue.filterQueuedRecipients(recipients, [
    { status: 'scheduled', deliveries: [{ email: 'a@example.com', status: 'pending' }, { email: 'd@example.com', status: 'sent' }] },
    { status: 'cancelled', deliveries: [{ email: 'b@example.com', status: 'sent' }, { email: 'c@example.com', status: 'pending' }] }
  ]);
  assert.deepEqual(result.map((r) => r.email), ['c@example.com', 'd@example.com']);
});
