'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { canViewLeaderboard } = require('../src/services/leaderboard-access.service');

function deps({ manager = false, registered = false } = {}) {
  return {
    resolveEventAccess: async () => (manager ? { level: 'owner' } : null),
    Registration: { exists: async () => (registered ? { _id: 'r1' } : null) }
  };
}

const runner = { eventId: 'e1', userId: 'u1', userRole: 'runner' };

test('a public leaderboard is readable without a session', async () => {
  assert.equal(await canViewLeaderboard({ eventId: 'e1', visibility: 'public' }, deps()), true);
});

test('non-public leaderboards are closed to anonymous visitors', async () => {
  for (const visibility of ['registered_only', 'private_until_published']) {
    assert.equal(await canViewLeaderboard({ eventId: 'e1', visibility }, deps({ registered: true })), false);
  }
});

test('registered_only admits registered runners, private_until_published does not', async () => {
  assert.equal(await canViewLeaderboard({ ...runner, visibility: 'registered_only' }, deps({ registered: true })), true);
  assert.equal(await canViewLeaderboard({ ...runner, visibility: 'registered_only' }, deps()), false);
  assert.equal(await canViewLeaderboard({ ...runner, visibility: 'private_until_published' }, deps({ registered: true })), false);
});

test('event managers and admins can read both non-public settings', async () => {
  for (const visibility of ['registered_only', 'private_until_published']) {
    assert.equal(await canViewLeaderboard({ ...runner, visibility }, deps({ manager: true })), true);
    assert.equal(await canViewLeaderboard({ ...runner, userRole: 'admin', visibility }, deps()), true);
  }
});
