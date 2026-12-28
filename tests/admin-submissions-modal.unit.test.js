'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { Window } = require('happy-dom');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const script = read('src/public/js/submission-link-modal.js');
const partial = read('src/views/partials/submission-link-modal.ejs');

function setup(linkAttributes) {
  const window = new Window({ url: 'https://hellorun.test/admin/submissions' });
  const requests = [];
  const fetchStub = (url) => {
    requests.push(url);
    return new Promise(() => {});
  };
  window.document.body.innerHTML = `<a href="#review" data-submission-modal-link ${linkAttributes}>Open Review</a>${partial}`;
  new Function('window', 'document', 'fetch', script)(window, window.document, fetchStub);
  const event = new window.MouseEvent('click', { bubbles: true, cancelable: true });
  window.document.querySelector('[data-submission-modal-link]').dispatchEvent(event);
  return { requests, event, modal: window.document.querySelector('[data-submission-hub-modal]') };
}

test('every submission modal link supplies the ID the review panel needs', () => {
  for (const file of ['src/views/admin/submissions.ejs', 'src/views/organizer/submissions.ejs']) {
    const lines = read(file).split('\n').filter((line) => line.includes('data-submission-modal-link'));
    assert.ok(lines.length > 0, file);
    lines.forEach((line) => assert.match(line, /data-submission-id="<%= item\.id %>"/, file));
  }
});

test('a link with an ID opens the modal and requests the review panel', () => {
  const { requests, event, modal } = setup('data-submission-id="abc123"');
  assert.deepEqual(requests, ['/organizer/submissions/abc123/review-panel']);
  assert.equal(event.defaultPrevented, true);
  assert.equal(modal.hidden, false);
});

test('a link without an ID navigates normally instead of loading forever', () => {
  const { requests, event, modal } = setup('');
  assert.deepEqual(requests, []);
  assert.equal(event.defaultPrevented, false);
  assert.equal(modal.hidden, true);
});
