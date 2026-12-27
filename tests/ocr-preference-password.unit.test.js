'use strict';

const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');
const test = require('node:test');
const assert = require('node:assert/strict');

const User = require('../src/models/User');
const samples = require('../src/services/ocr/training-sample.service');
const audit = require('../src/services/ocr/ocr-audit.service');
const passwords = require('../src/services/password.service');
audit.recordOcrAudit = async () => {};
const { updateOcrTrainingPreference, getOcrPasswordError } = require('../src/controllers/runner-ocr-consent.controller');

const PROFILE = '/runner/profile?section=notifications';

async function change(t, { passwordHash = 'hash', body = {}, session = { userId: 'r1' } } = {}) {
  const updates = [];
  t.mock.method(User, 'findById', () => ({ select: () => ({ lean: async () => ({ _id: 'r1', passwordHash }) }) }));
  t.mock.method(User, 'updateOne', async (filter, update) => { updates.push(update.$set.ocrTrainingOptOut.optedOut); return { matchedCount: 1 }; });
  t.mock.method(samples, 'excludeSamplesForRunner', async () => 0);
  t.mock.method(passwords, 'comparePassword', async (password) => password === 'Right1234');
  let location = '';
  await updateOcrTrainingPreference({ session, body: { optedOut: '1', ...body } }, { redirect: (url) => { location = url; } });
  return { updates, location, session };
}

test('the setting changes only with the right password, in both directions', async (t) => {
  assert.deepEqual((await change(t)).updates, []);
  const wrong = await change(t, { body: { currentPassword: 'nope' } });
  assert.deepEqual(wrong.updates, []);
  assert.equal(wrong.location, `${PROFILE}&ocrPassword=incorrect#ocr-training`);
  assert.deepEqual((await change(t, { body: { currentPassword: { $ne: '' } } })).updates, []);

  const right = await change(t, { body: { currentPassword: 'Right1234' } });
  assert.deepEqual(right.updates, [true]);
  assert.equal(right.location, `${PROFILE}#ocr-training`);
  assert.deepEqual((await change(t, { body: { currentPassword: 'Right1234', optedOut: '0' } })).updates, [false]);
});

test('five wrong passwords lock the setting, even for the right one', async (t) => {
  const session = { userId: 'r1' };
  for (let i = 0; i < 5; i += 1) await change(t, { session, body: { currentPassword: 'nope' } });
  const result = await change(t, { session, body: { currentPassword: 'Right1234' } });
  assert.deepEqual(result.updates, []);
  assert.match(result.location, /ocrPassword=locked/);
});

test('an account without a password can still object', async (t) => {
  assert.deepEqual((await change(t, { passwordHash: '' })).updates, [true]);
});

test('the card asks for a password only when there is one, and shows known errors only', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/views/runner/partials/profile-main.ejs'), 'utf8');
  const start = source.indexOf('<article class="runner-profile-card" id="ocr-training"');
  const card = source.slice(start, source.indexOf('</article>', start) + 10);
  const render = (data) => ejs.render(card, { ocrTrainingOptedOut: false, _csrfToken: 'tok', ...data });

  assert.match(render({ user: { passwordHash: 'hash' } }), /type="password" name="currentPassword"/);
  assert.doesNotMatch(render({ user: { passwordHash: '' } }), /type="password"/);
  const failed = render({ user: { passwordHash: 'hash' }, ocrPasswordError: getOcrPasswordError('incorrect') });
  assert.match(failed, /<details[^>]* open>/);
  assert.match(failed, /role="alert">That password is incorrect/);
  for (const code of [undefined, 'toString', '<b>']) assert.equal(getOcrPasswordError(code), '');
});
