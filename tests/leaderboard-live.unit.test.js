'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createPoller, INTERVAL_MS, MAX_BACKOFF_MS } = require('../src/public/js/leaderboard-live');

function harness(responses = []) {
  const state = { now: 0, timers: [], active: true, requests: [], applied: [] };
  const poller = createPoller({
    request: async (etag) => {
      state.requests.push(etag);
      const next = responses.shift() || { status: 304 };
      if (next instanceof Error) throw next;
      return typeof next === 'function' ? next() : next;
    },
    apply: (data) => state.applied.push(data),
    isActive: () => state.active,
    now: () => state.now,
    setTimer: (run, wait) => { const timer = { run, wait }; state.timers = [timer]; return timer; },
    clearTimer: (timer) => { state.timers = state.timers.filter((item) => item !== timer); },
    random: () => 0.5
  });
  const tick = async () => {
    const [timer] = state.timers.splice(0);
    state.now += timer.wait;
    await timer.run();
  };
  return { state, poller, tick };
}

test('it polls every 30 seconds and sends back the ETag', async () => {
  const { state, poller, tick } = harness([{ status: 200, etag: '"a"', data: 1 }]);
  poller.start();
  assert.equal(state.timers[0].wait, INTERVAL_MS);
  await tick();
  await tick();
  assert.deepEqual(state.requests, ['', '"a"']);
  assert.deepEqual(state.applied, [1]);
});

test('a hidden or offscreen board makes no requests and catches up when it returns', async () => {
  const { state, poller } = harness();
  poller.start();
  state.active = false;
  poller.sync();
  assert.equal(state.timers.length, 0);
  state.now += INTERVAL_MS;
  state.active = true;
  poller.sync();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(state.requests.length, 1);
});

test('a brief absence does not add a request', () => {
  const { state, poller } = harness();
  poller.start();
  state.now += 1000;
  poller.sync();
  assert.equal(state.requests.length, 0);
  assert.equal(state.timers.length, 1);
});

test('failures back off up to five minutes and recover', async () => {
  const errors = [new Error('offline'), { status: 500 }, new Error('x'), new Error('x'), new Error('x')];
  const { state, poller, tick } = harness(errors);
  poller.start();
  const waits = [];
  for (let i = 0; i < 5; i += 1) {
    await tick();
    waits.push(state.timers[0].wait);
  }
  assert.deepEqual(waits, [60000, 120000, 240000, MAX_BACKOFF_MS, MAX_BACKOFF_MS]);
  await tick();
  assert.equal(state.timers[0].wait, INTERVAL_MS);
});

test('a slow response is not overlapped by another request', async () => {
  let release;
  const slow = () => new Promise((resolve) => { release = resolve; });
  const { state, poller, tick } = harness([slow]);
  poller.start();
  const running = tick();
  state.now += INTERVAL_MS * 2;
  poller.sync();
  assert.equal(state.requests.length, 1);
  release({ status: 304 });
  await running;
});
