'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { assertSafeTarget } = require('../src/scripts/benchmark-leaderboard');

test('the benchmark only accepts a loopback database ending in _bench', () => {
  assert.doesNotThrow(() => assertSafeTarget('mongodb://127.0.0.1:27018/hellorun_leaderboard_bench'));
  assert.throws(() => assertSafeTarget('mongodb://127.0.0.1:27018/hellorun'), /Refusing/);
  assert.throws(() => assertSafeTarget('mongodb+srv://cluster.example.net/hellorun_leaderboard_bench'), /Refusing/);
});
