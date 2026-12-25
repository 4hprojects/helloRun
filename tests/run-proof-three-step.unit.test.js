'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (relativePath) => fs.readFileSync(path.resolve(__dirname, '..', relativePath), 'utf8');

test('run proof flow exposes the locked three-stage sequence', () => {
  const view = read('src/views/partials/run-proof-modal.ejs');
  const script = read('src/public/js/run-proof-modal.js');

  assert.match(view, /Step 1 of 3[^\n]*Choose run date/i);
  assert.match(script, /setStepIndicator\(2, 'Add and analyze proof'\)/);
  assert.match(script, /setStepIndicator\(3, 'Select event, review details, and submit'\)/);
  assert.ok(view.indexOf('id="runProofStepDate"') < view.indexOf('id="runProofStep1"'));
  assert.ok(view.indexOf('id="runProofStep1"') < view.indexOf('id="runProofStep2"'));
});

test('step three preselects qualified screenshot events without statically selecting Personal Record', () => {
  const view = read('src/views/partials/run-proof-modal.ejs');
  const script = read('src/public/js/run-proof-modal.js');

  assert.doesNotMatch(view, /id="runProofPersonalRecord"/);
  assert.match(script, /const checked = state\.hasReachedTargetStep && qualified/);
  assert.match(script, /This activity qualifies for/);
  assert.match(script, /manuallyDeselectedTargetIds/);
  assert.match(script, /state\.hasReachedTargetStep = true;[\s\S]*recomputeAlignment\(\)/);
  assert.doesNotMatch(script, /const checked = aligned && \(preferredId \? preferredId === registrationId : true\)/);
  assert.match(script, /Personal Record must be submitted separately|Personal Record/);
});

test('draft recovery is an explicit resume or start-over decision', () => {
  const view = read('src/views/partials/run-proof-modal.ejs');
  const script = read('src/public/js/run-proof-modal.js');

  assert.match(view, /id="runProofDraftResume"[^>]*>Resume saved entry/);
  assert.match(view, /id="runProofDraftStartOver"[^>]*>Start over/);
  assert.match(script, /syncRunTypeChip\(\)/);
  assert.match(script, /localStorage\.removeItem\(runProofDraftKey\)/);
});

test('modal submission uses structured JSON and revalidates targets', () => {
  const script = read('src/public/js/run-proof-modal.js');
  const controller = read('src/controllers/page/submission.controller.js');

  assert.match(script, /headers: \{ Accept: 'application\/json' \}/);
  assert.match(script, /await revalidateSelectedTargets\(\)/);
  assert.match(controller, /fieldErrors/);
  assert.match(controller, /submittedEntries/);
  assert.match(controller, /Compensate in reverse order/);
});

test('mobile header gives dynamic submit labels a dedicated full-width row', () => {
  const view = read('src/views/partials/run-proof-modal.ejs');
  const css = read('src/public/css/run-proof-modal.css');
  const script = read('src/public/js/run-proof-modal.js');

  assert.match(view, /id="runProofSubmitBtn"[\s\S]*form="runProofForm"/);
  assert.match(css, /@media \(max-width: 759px\)[\s\S]*\.run-proof-header-top \{[\s\S]*grid-template-columns: minmax\(0, 1fr\) 2\.75rem/);
  assert.match(css, /\.run-proof-header-actions \{\s*display: contents;/);
  assert.match(css, /\.run-proof-header-actions #runProofSubmitBtn \{[\s\S]*grid-column: 1 \/ -1;[\s\S]*min-height: 2\.75rem;[\s\S]*white-space: normal;/);
  assert.match(css, /#runProofSubmitBtn\[hidden\] \{\s*display: none !important;/);
  assert.doesNotMatch(css, /#runProofSubmitBtn[\s\S]{0,300}(?:width|min-width|max-width): 75px/);
  for (const label of ['Submit Run Result', 'Resubmit Run', 'Loading...']) {
    assert.match(script, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(script, /'Submit ' \+ selectedCount \+ ' Entries'/);
  assert.match(script, /setStepOneActionLabel/);
});

test('mobile step three uses compact event rows and a two-column review action bar', () => {
  const view = read('src/views/partials/run-proof-modal.ejs');
  const css = read('src/public/css/run-proof-modal.css');
  const script = read('src/public/js/run-proof-modal.js');

  assert.match(view, /id="runProofStepIndicator"[\s\S]*data-current-step="1"[\s\S]*aria-label="Step 1 of 3 — Choose run date"/);
  assert.match(view, /class="run-proof-step-detail-mobile"[\s\S]*Review &amp; submit/);
  assert.match(view, /id="runProofStep2" class="run-proof-final-step"/);
  assert.match(script, /stepIndicator\.dataset\.currentStep = String\(step\)/);
  assert.match(script, /stepIndicator\.setAttribute\('aria-label', fullLabel\)/);
  assert.match(script, /class="run-proof-event-copy"/);
  assert.match(script, /class="run-proof-event-summary-row"/);
  assert.match(script, /class="run-proof-event-schedule"/);
  assert.match(script, /class="run-proof-event-requirements"/);
  assert.match(script, /class="run-proof-event-pill run-proof-event-pill-mobile"/);
  assert.match(script, /class="run-proof-event-pill run-proof-event-pill-desktop"/);
  assert.match(css, /@media \(max-width: 759px\)[\s\S]*\.run-proof-step-indicator\[data-current-step="3"\] \.run-proof-step-detail-mobile \{\s*display: inline;/);
  assert.match(css, /\.run-proof-final-step \.run-proof-event-card \{[\s\S]*grid-template-columns: minmax\(0, 1fr\);/);
  assert.match(css, /\.run-proof-final-step \.run-proof-event-summary-row \{[\s\S]*grid-template-columns: minmax\(0, 1fr\) auto;/);
  assert.match(css, /\.run-proof-final-step \.run-proof-event-pill-desktop \{\s*display: none;/);
  assert.match(css, /\.run-proof-final-step \.run-proof-event-pill-mobile \{[\s\S]*display: inline-flex;/);
  assert.match(css, /\.run-proof-submit-review-dialog \{[\s\S]*max-height: calc\(100dvh - 1rem\);[\s\S]*overflow-y: auto;/);
  assert.match(css, /\.run-proof-submit-review-actions \{[\s\S]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.run-proof-submit-review-actions \.btn \{[\s\S]*min-height: 2\.75rem;[\s\S]*white-space: normal;/);
  assert.match(script, /dismissSubmitReview\(\{ restoreFocus: true \}\)/);
});

test('header submit button stays hidden on the date step at every width', () => {
  const css = read('src/public/css/run-proof-modal.css');
  const rule = css.indexOf('.run-proof-header-actions #runProofSubmitBtn[hidden]');

  assert.ok(rule > -1);
  assert.ok(rule < css.indexOf('@media'), 'the hidden rule must not sit inside a media query');
});

test('loading events never relabels the date or proof step', () => {
  const script = read('src/public/js/run-proof-modal.js');

  assert.match(script, /const updateSubmitLabelForSelection = \(\) => \{[\s\S]{0,300}if \(state\.currentStep === 1\) return;/);
  assert.match(script, /Checking your events\.\.\./);
  assert.match(script, /'This date fits ' \+ aligned\.length/);
  assert.doesNotMatch(script, /This run counts toward/);
});

test('the upload preview stays hidden until a screenshot is chosen', () => {
  const styles = fs.readFileSync(path.join(__dirname, '../src/public/css/run-proof-modal.css'), 'utf8');
  assert.match(styles, /\.run-proof-upload-preview\[hidden\]\s*\{\s*display:\s*none;/);
});

test('moving to the upload step keeps keyboard focus inside the dialog', () => {
  const script = read('src/public/js/run-proof-modal.js');
  const step = script.slice(script.indexOf('const goToStep = '), script.indexOf('FLOW_PHASES.REVIEW', script.indexOf('const goToStep = ')));
  assert.match(step, /dialog\.focus\(/);
});
