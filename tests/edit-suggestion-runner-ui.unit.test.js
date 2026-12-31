'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const { buildEditSuggestionView } = require('../src/services/runner-submissions.service');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const partial = read('src/views/runner/partials/edit-suggestion.ejs');
const DAY = 24 * 60 * 60 * 1000;

const row = (overrides = {}) => ({
  _id: 'sug1',
  status: 'pending',
  note: 'The screenshot shows 30:40.',
  runnerReply: '',
  expiresAt: new Date(Date.now() + 5 * DAY),
  changes: [{ field: 'elapsedMs', from: 1804000, to: 1840000 }],
  ...overrides
});
const doc = { proof: { mimeType: 'image/png', url: 'https://example.test/p.png' } };
const render = (suggestion) => ejs.render(partial, {
  submission: { submissionId: 'abc' }, suggestion, locals: { csrfToken: 'token' }
});

test('a pending suggestion shows both values, the proof, the deadline and both answers', () => {
  const html = render(buildEditSuggestionView(row(), doc));
  assert.match(html, /00:30:04/);
  assert.match(html, /00:30:40/);
  assert.match(html, /You submitted/);
  assert.match(html, /\/runner\/submissions\/abc\/proof/);
  assert.match(html, /edit-suggestions\/sug1\/respond/);
  assert.match(html, /name="_csrf" value="token"/);
  assert.match(html, /value="accept"/);
  assert.match(html, /value="decline"/);
});

test('closed suggestions show their outcome and no form', () => {
  for (const [status, text] of [
    ['accepted', 'You accepted this change'],
    ['declined', 'You kept your value'],
    ['withdrawn', 'withdrew this suggestion'],
    ['superseded', 'It was not applied'],
    ['expired', 'expired without an answer']
  ]) {
    const html = render(buildEditSuggestionView(row({ status }), doc));
    assert.ok(html.includes(text), status);
    assert.doesNotMatch(html, /<form|<img/, status);
  }
});

test('a pending row past its deadline reads as expired', () => {
  const view = buildEditSuggestionView(row({ expiresAt: new Date(Date.now() - 1000) }), doc);
  assert.equal(view.status, 'expired');
  assert.equal(view.isPending, false);
});

test('reviewer and runner notes are escaped', () => {
  const html = render(buildEditSuggestionView(row({ note: '<script>x</script>', runnerReply: '<b>no</b>' }), doc));
  assert.doesNotMatch(html, /<script>x|<b>no/);
});

test('the response route has auth, a limiter and CSRF protection', () => {
  const routes = read('src/routes/pageRoutes.js');
  const block = routes.slice(routes.indexOf('/edit-suggestions/:suggestionId/respond'), routes.indexOf('pageController.postRespondToEditSuggestion'));
  for (const guard of ['requireAuth', 'requireRunnerWorkspace', 'resultSubmissionLimiter', 'requireCsrfProtection']) {
    assert.ok(block.includes(guard), guard);
  }
});

test('the three notices are registered, sendable and not opt-out', () => {
  const registry = read('src/services/communication-events.registry.js');
  const sender = read('src/services/communication.service.js');
  for (const key of ['result.edit_suggested', 'result.edit_reminder', 'result.edit_responded']) {
    assert.ok(registry.includes(`eventKey: '${key}'`), key);
    assert.ok(sender.includes(`'${key}'`), key);
    assert.ok(!read('src/services/runner-profile-presentation.service.js').includes(key), key);
  }
});
