'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const cache = require('../src/services/leaderboard-read.service');

function harness(initialRevision = 1) {
  const state = { revision: initialRevision, loads: 0, now: 1000 };
  const read = (key, overrides = {}) => cache.readThrough({
    key,
    load: async () => {
      state.loads += 1;
      return { load: state.loads, at: new Date(0) };
    },
    deps: { readRevision: async () => state.revision, now: () => state.now },
    ...overrides
  });
  return { state, read };
}

test.beforeEach(() => cache.clearLocalCache());

test('a warm read does not load again and returns an independent copy', async () => {
  const { state, read } = harness();
  const first = await read('a');
  first.load = 99;
  const second = await read('a');
  assert.equal(state.loads, 1);
  assert.equal(second.load, 1);
  assert.ok(second.at instanceof Date);
});

test('simultaneous misses cause one load', async () => {
  const { state, read } = harness();
  const results = await Promise.all(Array.from({ length: 20 }, () => read('a')));
  assert.equal(state.loads, 1);
  assert.equal(new Set(results.map((item) => item.load)).size, 1);
});

test('a new revision from any instance rebuilds the entry', async () => {
  const { state, read } = harness();
  await read('a');
  state.revision += 1;
  assert.equal((await read('a')).load, 2);
});

test('the caller stamp and the TTL both expire an entry', async () => {
  const { state, read } = harness();
  let stamp = 'v1';
  const options = { stamp: async () => stamp };
  await read('a', options);
  stamp = 'v2';
  await read('a', options);
  assert.equal(state.loads, 2);
  state.now += 61_000;
  await read('a', options);
  assert.equal(state.loads, 3);
});

test('an unreadable stamp bypasses the cache instead of serving it', async () => {
  const { state, read } = harness();
  await read('a');
  const broken = { deps: { readRevision: async () => { throw new Error('down'); } } };
  await read('a', broken);
  await read('a', broken);
  assert.equal(state.loads, 3);
});

test('failures and uncacheable values are not kept', async () => {
  const { state, read } = harness();
  await assert.rejects(read('a', { load: async () => { throw new Error('boom'); } }), /boom/);
  await read('a', { isCacheable: () => false });
  await read('a');
  assert.equal(state.loads, 2);
});

test('the number of entries is bounded', async () => {
  const { read } = harness();
  for (let i = 0; i < 260; i += 1) await read(`key-${i}`);
  assert.equal(cache.getCacheStats().entries, 200);
});

test('the shared cache is off unless the flag is set', () => {
  assert.equal(cache.isSharedCacheEnabled({}), false);
  assert.equal(cache.isSharedCacheEnabled({ LEADERBOARD_SHARED_CACHE_ENABLED: 'true' }), true);
});
