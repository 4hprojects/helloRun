'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const service = require('../src/services/year-in-motion.service');
const renderer = require('../src/services/year-in-motion-renderer.service');
const { router } = require('../src/routes/year-in-motion.routes');
const handler = router.stack.find(layer => layer.route?.path === '/api/runner/year-in-motion/:year/export').route.stack.at(-1).handle;

test('highlight export rejects source, goal, metadata and eligibility changes during rendering', async t => {
  const original = { year: 2026, revision: 'source-original', recap: { revision: 'recap-original' }, allowedActions: { export: true } };
  const changes = [
    { ...original, revision: 'source-reversed' },
    { ...original, recap: { revision: 'goal-changed' } },
    { ...original, recap: { revision: 'badge-metadata-changed' } },
    { ...original, allowedActions: { export: false } }
  ];
  for (const fresh of changes) {
    let reads = 0; let rendered = false; let sent = false; let status; let message;
    const source = t.mock.method(service, 'getSummary', async () => ++reads === 1 ? original : fresh);
    const image = t.mock.method(renderer, 'renderPng', async () => { rendered = true; return Buffer.from('synthetic-image'); });
    const res = { set() { return this; }, status(value) { status = value; return this; }, json(body) { message = body.message; }, send() { sent = true; } };
    try {
      await handler({ path: '/api/runner/year-in-motion/2026/export', params: { year: '2026' }, session: { userId: 'synthetic-owner' }, yimSettings: { exportEnabled: true }, body: { revision: original.revision, recapRevision: original.recap.revision, card: 'overview', settings: { size: 'square' } } }, res);
      assert.equal(rendered, true);
      assert.equal(reads, 2);
      assert.equal(status, 409);
      assert.match(message, /changed during rendering/);
      assert.equal(sent, false);
    } finally { source.mock.restore(); image.mock.restore(); }
  }
});
