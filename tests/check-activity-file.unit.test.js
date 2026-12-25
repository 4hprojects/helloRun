'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { checkFile } = require('../src/scripts/check-activity-file');

const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'hellorun-activity-'));
test.after(() => fs.rmSync(directory, { recursive: true, force: true }));
const write = (name, content) => {
  const file = path.join(directory, name);
  fs.writeFileSync(file, content);
  return file;
};

test('the checker prints the parsed summary without any location', async () => {
  const report = await checkFile(write('run.tcx', `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-12-20T00:00:00Z</Id>
<Lap StartTime="2026-12-20T00:00:00Z"><TotalTimeSeconds>1830</TotalTimeSeconds><DistanceMeters>5010</DistanceMeters><Track><Trackpoint>
<Time>2026-12-20T00:00:00Z</Time><Position><LatitudeDegrees>16.4123</LatitudeDegrees><LongitudeDegrees>120.5987</LongitudeDegrees></Position></Trackpoint></Track></Lap>
<Creator><Name>COROS PACE 3</Name></Creator></Activity></Activities></TrainingCenterDatabase>`));
  assert.match(report, /2026-12-20/);
  assert.match(report, /5\.01 km/);
  assert.match(report, /00:30:30/);
  assert.match(report, /COROS PACE 3/);
  assert.doesNotMatch(report, /16\.41|120\.59/);
});

test('the checker applies the upload size limit and rejects unreadable files', async () => {
  await assert.rejects(checkFile(write('large.fit', Buffer.alloc(5 * 1024 * 1024 + 1))), /5MB/);
  await assert.rejects(checkFile(write('bad.fit', 'nope')), /\.FIT or \.TCX/);
});
