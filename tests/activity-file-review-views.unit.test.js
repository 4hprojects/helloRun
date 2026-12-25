'use strict';

// DB-free: renders the review templates with a file-backed entry that has no screenshot.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const views = path.resolve(__dirname, '../src/views');
const activityFile = {
  format: 'fit', device: 'COROS <b>PACE</b>', runDate: '2026-12-20', distanceKm: 5.012, elapsedMs: 1830000,
  activeMs: 1800000, runType: 'trail_run', elevationGain: 40, steps: null, hash: 'h'
};
const panel = (locals) => ejs.renderFile(path.join(views, 'organizer/partials/activity-file-panel.ejs'), locals);

test('the review panel shows file values, flags differences and escapes the device name', async () => {
  const html = await panel({ entry: { activityFile }, activityFileDiffers: { distance: true } });
  assert.match(html, /5\.01 km <strong>\(differs from the entry\)/);
  assert.match(html, /00:30:30, 00:30:00 without pauses/);
  assert.match(html, /trail run/);
  assert.match(html, /COROS &lt;b&gt;PACE/);
  assert.doesNotMatch(html, /<dt>Steps/);
  assert.equal(html.match(/differs from the entry/g).length, 1);
});

test('entries without a file show no panel', async () => {
  assert.equal((await panel({ entry: {} })).trim(), '');
});

test('the review page explains a missing screenshot instead of reporting no proof', () => {
  const file = path.join(views, 'organizer/submission-review.ejs');
  const template = fs.readFileSync(file, 'utf8').replace(/<%-\s*include\([^%]+%>/g, '');
  const render = (submission) => ejs.render(template, {
    title: 'Review', user: {}, isAdminViewer: false, isFullAdmin: false,
    reviewReasonOptions: [], runRejectionReasonOptions: [], reviewChecklistVersion: 'run-proof-v1', verificationCriteria: [],
    event: { _id: 'e1', title: 'Sample', acceptedRunTypes: [] },
    challengeConfig: { accumulated: false, tracksDistance: true, tracksSteps: false },
    message: null, isOwnSubmission: false, accumulatedProgress: null,
    submission: { _id: 's1', status: 'submitted', distanceKm: 5, runType: 'run', source: 'manual_upload', ocrData: {}, ...submission },
    submissionKind: 'standard', participant: { name: 'Jordan' }, registration: { id: 'r1', confirmationCode: 'HR-1' },
    queueContext: {}, backHref: '#', reviewActionBase: '/x', submissionId: 's1'
  }, { filename: file });
  assert.match(render({ activityFile }), /submitted an activity file instead of a screenshot/);
  assert.match(render({}), /No proof link is available/);
});

test('every edited template compiles', () => {
  for (const name of ['organizer/submission-review', 'organizer/registrant-submissions', 'organizer/run-proof-review', 'runner/submission-detail', 'partials/run-proof-modal']) {
    const file = path.join(views, `${name}.ejs`);
    assert.doesNotThrow(() => ejs.compile(fs.readFileSync(file, 'utf8'), { filename: file }), name);
  }
});
