'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const ROOT = path.resolve(__dirname, '..');
const {
  DEFAULT_WAIVER_TEMPLATE, PERSONAL_RECORD_WAIVER_TEMPLATE, renderWaiverTemplate
} = require('../src/utils/waiver');
const { planWaiverUpdate, hasEnded, updateEventWaivers } = require('../src/scripts/update-event-waiver-clauses');
const { isEntryUsableForTraining } = require('../src/services/ocr/training-sample.service');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const GUEST_VIEWS = ['guest-register', 'transfer-accept', 'waitlist-offer'];

test('the default waiver discloses run-proof use and its limits', () => {
  const html = renderWaiverTemplate(DEFAULT_WAIVER_TEMPLATE).replace(/\s+/g, ' ');
  assert.match(html, /train and improve its proof-reading tools/);
  assert.match(html, /not be sold or given to outside parties for their own use/);
  assert.match(html, /I can object at any time/);
  assert.doesNotMatch(html, /used solely/);
  assert.equal((html.match(/<li>/g) || []).length, 8);
});

test('unseen personal-record waivers do not record a training agreement', () => {
  assert.doesNotMatch(PERSONAL_RECORD_WAIVER_TEMPLATE, /train and improve/);
  assert.match(PERSONAL_RECORD_WAIVER_TEMPLATE, /used solely/);
  assert.doesNotMatch(read('src/services/submission.service.js'), /DEFAULT_WAIVER_TEMPLATE/);
});

test('guest signup views render the waiver as sanitized HTML with the notice', () => {
  const waiverHtml = renderWaiverTemplate(`${DEFAULT_WAIVER_TEMPLATE}<script>alert(1)</script>`, { organizerName: '<img src=x>', eventTitle: 'Test Run' });
  for (const view of GUEST_VIEWS) {
    const filename = path.join(ROOT, `src/views/pages/${view}.ejs`);
    const source = fs.readFileSync(filename, 'utf8');
    const start = source.indexOf('<fieldset class="guest-waiver">');
    const fieldset = source.slice(start, source.indexOf('</fieldset>', start) + 11);
    const html = ejs.render(fieldset, { waiverHtml, form: {}, errors: {} }, { filename });
    assert.match(html, /<strong>Privacy and Data Use:<\/strong>/, view);
    assert.match(html, /Test Run/, view);
    assert.doesNotMatch(html, /&lt;li|<script|<img|\{\{/, view);
    assert.match(html, /Proof submitted without an account is not used/, view);
    assert.match(html, /use of my run proof as described above/, view);
  }
  for (const [file, count] of [['guest', 1], ['transfer', 1], ['waitlist', 3]]) {
    const routes = read(`src/routes/${file}.routes.js`);
    assert.equal((routes.match(/waiverHtml: renderWaiverTemplate/g) || []).length, count, file);
  }
});

test('the account signup page names the use and links the controls', () => {
  const view = read('src/views/pages/event-register.ejs');
  assert.match(view, /including HelloRun’s use of my run proof to train and improve/);
  // The side note is hidden on small screens, so the notice sits beside the checkbox.
  assert.ok(view.indexOf('waiver-data-use-note') < view.indexOf('id="waiverAccepted"') && view.includes('waiver-data-use-note'));
  assert.match(view, /\/runner\/profile\?section=notifications#ocr-training/);
});

test('policy sources carry the same promise', () => {
  for (const name of ['terms-and-conditions', 'privacy-policy', 'data-usage-policy']) {
    assert.match(read(`docs/policy-markdown-pack/${name}.md`), /not sold or given to outside parties for their own use/, name);
  }
  for (const name of ['terms', 'privacy-policy', 'data-usage']) {
    const { SUMMARY } = require(`../src/services/${name}-draft.service`);
    assert.ok(SUMMARY.length <= 500, `${name} summary exceeds the PrivacyPolicy limit`);
  }
});

test('waiver acceptance alone does not make proof usable for training', () => {
  const entry = { runnerId: 'r', proof: { key: 'k', mimeType: 'image/webp' }, waiver: { accepted: true } };
  const runner = { accountStatus: 'active', dateOfBirth: new Date('1990-01-01') };
  assert.equal(isEntryUsableForTraining(entry, runner, { training: { basis: 'opt_in' } }).reason, 'no_basis');
});

test('the default waiver does not call paid events free', () => {
  const html = renderWaiverTemplate(DEFAULT_WAIVER_TEMPLATE).replace(/\s+/g, ' ');
  assert.doesNotMatch(html, /free to enter/);
  assert.match(html, /any registration fee for this event, and what it includes, is shown before/);
  assert.match(html, /Items included in an option I paid for will be provided/);
});

test('existing waivers: only old default clauses are replaced', () => {
  const legacy = PERSONAL_RECORD_WAIVER_TEMPLATE;
  assert.equal(planWaiverUpdate(legacy).waiverTemplate, DEFAULT_WAIVER_TEMPLATE);
  const plan = planWaiverUpdate(`${legacy.replace(/\n\s*/g, '\r\n')}<p>Extra rule</p>`);
  assert.deepEqual(plan.updated, ['privacy', 'fees']);
  assert.match(plan.waiverTemplate, /<p>Extra rule<\/p>$/);
  const again = planWaiverUpdate(plan.waiverTemplate);
  assert.deepEqual([again.updated, again.custom], [[], []]);
  const mixed = planWaiverUpdate(legacy.replace('used solely', 'used only'));
  assert.deepEqual([mixed.updated, mixed.custom], [['fees'], ['privacy']]);
  assert.match(mixed.waiverTemplate, /used only/);
  assert.deepEqual(planWaiverUpdate('').custom, ['privacy', 'fees']);
});

test('update is a dry run by default, skips ended events, and guards concurrent edits', async () => {
  const now = new Date('2026-12-26T00:00:00Z');
  const events = [
    { _id: 1, slug: 'live', waiverTemplate: PERSONAL_RECORD_WAIVER_TEMPLATE, waiverVersion: 2, eventEndAt: new Date('2027-12-31') },
    { _id: 2, slug: 'ended', waiverTemplate: PERSONAL_RECORD_WAIVER_TEMPLATE, eventEndAt: new Date('2026-01-01') },
    { _id: 3, slug: 'custom', waiverTemplate: '<p>Ours</p>' }
  ];
  const writes = [];
  let modifiedCount = 1;
  const EventModel = {
    find: () => ({ select: () => ({ lean: async () => events }) }),
    updateOne: async (...args) => { writes.push(args); return { modifiedCount }; }
  };
  const dry = await updateEventWaivers({ EventModel, now });
  assert.deepEqual([dry.update, dry.custom, dry.ended, writes.length], [{ live: ['privacy', 'fees'] }, { custom: ['privacy', 'fees'] }, 1, 0]);
  const applied = await updateEventWaivers({ apply: true, EventModel, now });
  assert.equal(applied.modified, 1);
  assert.equal(writes[0][0].waiverTemplate, PERSONAL_RECORD_WAIVER_TEMPLATE);
  assert.equal(writes[0][1].$set.waiverVersion, 3);
  modifiedCount = 0;
  assert.deepEqual((await updateEventWaivers({ apply: true, EventModel, now })).conflicts, ['live']);
  assert.equal(hasEnded({ eventEndAt: new Date('2026-01-01'), virtualWindow: { endAt: new Date('2027-01-01') } }, now), false);
});
