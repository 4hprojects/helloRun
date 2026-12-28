'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { EXAMPLES, LABEL } = require('../src/scripts/generate-proof-examples');

const ROOT = path.join(__dirname, '..');
const EXAMPLE_DIRECTORY = path.join(ROOT, 'src/public/images/blog/examples');

test('every published proof example is generated and carries the recreated label', () => {
  const generated = Object.keys(EXAMPLES).map((name) => `${name}.webp`).sort();
  assert.deepEqual(fs.readdirSync(EXAMPLE_DIRECTORY).sort(), generated);
  for (const [name, draw] of Object.entries(EXAMPLES)) assert.ok(draw().includes(LABEL), name);
});

test('participant proof images are neither published nor referenced', () => {
  assert.equal(fs.existsSync(path.join(ROOT, 'src/public/images/blog/evidence')), false);
  const contentDirectory = path.join(ROOT, 'src/content');
  for (const file of fs.readdirSync(contentDirectory).filter((name) => name.endsWith('.js'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(contentDirectory, file), 'utf8'), /images\/blog\/evidence/, file);
  }
});
