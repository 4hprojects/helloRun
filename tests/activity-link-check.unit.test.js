'use strict';

// DB-free: the reviewer's link reading, approval rules, and the Screenshot, Link and Sync tabs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const { compareEntryWithLinkReading, getLinkApprovalBlock, isLinkOnlyEntry, normalizeLinkReading } = require('../src/utils/activity-link-check');
const { SHORTLINK_HOSTS, listSupportedProviders } = require('../src/utils/ocr/activity-url');
const { isAutoApprovableSubmission } = require('../src/services/submission-validation.service');

const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const reading = (extra = {}) => ({ distance: '5', units: 'metric', time: '30:00', date: '2026-12-20', ...extra });
const observed = normalizeLinkReading(reading());
const entry = (extra = {}) => ({
  status: 'submitted', distanceKm: 5, elapsedMs: 1_800_000, runDate: new Date('2026-12-20T00:00:00Z'), runType: 'run',
  proof: { url: '', key: '' }, activityUrl: { providerActivityId: '1' }, activityUrlVerification: { status: 'matched', observed }, ...extra
});

test('readings are normalized to kilometers, milliseconds and meters', () => {
  assert.deepEqual(observed, { distanceKm: 5, elapsedMs: 1_800_000, runDate: '2026-12-20', runType: '', elevationGain: null });
  const imperial = normalizeLinkReading(reading({ distance: '3.11', units: 'imperial', time: '1:02:03', elevation: '100', runType: 'trail_run' }));
  assert.equal(imperial.distanceKm, 5.005);
  assert.equal(imperial.elapsedMs, 3_723_000);
  assert.equal(imperial.elevationGain, 30);
});

test('incomplete or impossible readings are refused', () => {
  for (const bad of [{ distance: '' }, { distance: '0' }, { distance: 'abc' }, { distance: '501' }, { units: 'x' }, { time: '30' }, { time: '1:75:00' },
    { time: '0:00' }, { date: '' }, { date: '2026-02-30' }, { runType: 'swim' }, { elevation: '-5' }, { elevation: 'x' }]) {
    assert.throws(() => normalizeLinkReading(reading(bad)), { code: 'invalid_reading' }, JSON.stringify(bad));
  }
});

test('comparison allows rounding and flags real differences', () => {
  const differs = (extra) => compareEntryWithLinkReading(entry(extra));
  assert.deepEqual(differs(), { distance: false, duration: false, date: false, runType: false });
  assert.equal(differs({ distanceKm: 5.05 }).distance, false);
  assert.equal(differs({ distanceKm: 5.06 }).distance, true);
  assert.equal(differs({ elapsedMs: 1_805_000 }).duration, false);
  assert.equal(differs({ elapsedMs: 1_806_000 }).duration, true);
  assert.equal(differs({ runDate: new Date('2026-12-21T00:00:00Z') }).date, true);
  assert.equal(compareEntryWithLinkReading({ distanceKm: 5 }), null);
});

test('only link-only entries need a link check before approval', () => {
  assert.equal(getLinkApprovalBlock(entry()), '');
  assert.match(getLinkApprovalBlock(entry({ activityUrlVerification: { status: 'unchecked' } })), /save what it shows/);
  assert.match(getLinkApprovalBlock(entry({ activityUrlVerification: { status: 'inaccessible' } }), 'note'), /screenshot/);
  assert.match(getLinkApprovalBlock(entry({ distanceKm: 9 })), /Add a review note/);
  assert.equal(getLinkApprovalBlock(entry({ distanceKm: 9 }), 'Treadmill offset'), '');
  const unchecked = { activityUrlVerification: { status: 'unchecked' } };
  assert.equal(getLinkApprovalBlock(entry({ ...unchecked, proof: { key: 'k' } })), '');
  assert.equal(getLinkApprovalBlock(entry({ ...unchecked, activityFile: { hash: 'h' } })), '');
  assert.equal(getLinkApprovalBlock({}), '');
});

test('link-only entries are never approved automatically, quickly or in bulk', () => {
  assert.equal(isLinkOnlyEntry(entry()), true);
  assert.equal(isAutoApprovableSubmission(entry()), false);
  assert.match(read('src/services/submission-hub.service.js'), /quickApprovalEligible:[\s\S]{0,200}!isLinkOnlyEntry\(submission\)/);
  assert.match(read('src/routes/organiser/review.js'), /isLinkOnlyEntry\(submission\)\) \{\s*throw new Error\('This submission requires individual review/);
});

test('both approval functions check the link unless a linked entry was already checked', () => {
  for (const file of ['submission.service.js', 'accumulated-activity.service.js']) {
    assert.match(read(`src/services/${file}`), /if \(!linkedFrom\) assertLinkCheckedForApproval\(/, file);
  }
});

const modal = (locals) => {
  const file = path.resolve(__dirname, '../src/views/partials/run-proof-modal.ejs');
  return ejs.render(fs.readFileSync(file, 'utf8'), locals, { filename: file });
};

test('the tabs appear only with the flag, with Screenshot selected and Sync as a placeholder', () => {
  const on = modal({ activityUrlEnabled: true });
  assert.equal(on.match(/role="tab"/g).length, 3);
  assert.match(on, /data-run-proof-method="screenshot"[^>]*aria-selected="true"/);
  assert.match(on, /id="runProofActivityUrl"[^>]*disabled/);
  assert.match(on, /Automatic sync is coming soon/);
  assert.equal(on.match(/name="activityUrl"/g).length, 1);
  const off = modal({});
  assert.doesNotMatch(off, /role="tab"|name="activityUrl"|coming soon/i);
  assert.match(off, /id="runProofImage"/);
});

test('the browser hints use the same hosts as the server', () => {
  const script = read('src/public/js/run-proof-modal.js');
  const list = (name) => [...script.match(new RegExp(`const ${name} = \\[([^\\]]+)\\]`))[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
  assert.deepEqual(list('LINK_HOSTS'), listSupportedProviders().flatMap((item) => item.hosts).sort());
  assert.deepEqual(list('LINK_SHORT_HOSTS'), [...SHORTLINK_HOSTS].sort());
});

test('the reviewer panel asks for a reading without revealing how to match it', () => {
  const file = path.resolve(__dirname, '../src/views/organizer/partials/activity-url-panel.ejs');
  const render = (activityUrlVerification, differs) => ejs.render(fs.readFileSync(file, 'utf8'), {
    entry: entry({ activityUrl: { provider: 'strava', normalizedUrl: 'https://www.strava.com/activities/1' }, activityUrlVerification }),
    isLinkOnly: true, differs, actionHref: '/x', csrfToken: 't'
  }, { filename: file });
  const unchecked = render({ status: 'unchecked' });
  assert.match(unchecked, /only evidence/);
  assert.match(unchecked, /<details open/);
  assert.doesNotMatch(unchecked, /name="link_distance"[^>]*value=/);
  const mismatched = render({ status: 'matched', observed }, { distance: true });
  assert.match(mismatched, /Distance differs/);
  assert.match(mismatched, /Does not match/);
});

test('the modal stylesheet is versioned so a deploy is not hidden by a cached copy', () => {
  assert.match(read('src/views/layouts/head.ejs'), /run-proof-modal\.css\?v=<%= encodeURIComponent\(locals\.assetVersion/);
});

test('the runner is told about the link, not a screenshot, while waiting', () => {
  assert.match(read('src/services/runner-submissions.service.js'), /isLinkOnlyEntry\(doc\)\) \{\s*return \{ state: 'review'[^}]*open your activity link/);
});
