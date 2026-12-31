'use strict';

// Postgres only, against the isolated development database (npm run test:isolated).

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });
const { assertTestDatabasesAreSafe } = require('../src/scripts/test-db-guard');
assertTestDatabasesAreSafe(['tests/submission-shadow-corrections.integration.test.js']);

const { getPostgresClient } = require('../src/db/postgres');
const {
  syncSubmissionShadow,
  refreshExistingSubmissionShadow
} = require('../src/services/submission-shadow.service');
const { findDrift } = require('../src/scripts/repair-submission-shadow-values');

const id = () => new mongoose.Types.ObjectId();

test('a corrected duration, date and type reach submissions_core', async (t) => {
  const sql = getPostgresClient();
  const runnerId = id();
  const eventId = id();
  const submissionId = id();
  t.after(async () => {
    await sql`DELETE FROM migration_records WHERE source_id = ${String(submissionId)}`;
    await sql`DELETE FROM submissions_core WHERE mongo_submission_id = ${String(submissionId)}`;
    await sql.end({ timeout: 5 });
  });

  const [anyRow] = await sql`
    SELECT r.mongo_registration_id FROM registrations r
    WHERE r.app_user_id IS NOT NULL AND r.event_core_id IS NOT NULL LIMIT 1
  `;
  if (!anyRow) return t.skip('seed a registration in the development database first');

  const entry = {
    _id: submissionId,
    registrationId: anyRow.mongo_registration_id,
    runnerId,
    eventId,
    distanceKm: 5,
    elapsedMs: 1804000,
    runDate: new Date('2026-12-01T00:00:00.000Z'),
    runType: 'run',
    proofType: 'manual',
    status: 'approved'
  };
  const read = async () => (await sql`
    SELECT elapsed_ms, to_char(run_date, 'YYYY-MM-DD') AS run_date, run_type
    FROM submissions_core WHERE mongo_submission_id = ${String(submissionId)}
  `)[0];

  assert.equal(await refreshExistingSubmissionShadow(entry, { sql }), null, 'no row is created');
  assert.equal(await read(), undefined);

  await syncSubmissionShadow(entry, { sql });
  await refreshExistingSubmissionShadow(
    { ...entry, elapsedMs: 1840000, runDate: new Date('2026-12-02T00:00:00.000Z'), runType: 'walk' },
    { sql }
  );
  const updated = await read();
  assert.equal(Number(updated.elapsed_ms), 1840000);
  assert.equal(updated.run_date, '2026-12-02');
  assert.equal(updated.run_type, 'walk');

  await syncSubmissionShadow({ ...entry, runDate: null }, { sql });
  assert.equal((await read()).run_date, '2026-12-02', 'a missing date keeps the stored one');

  assert.deepEqual(findDrift(entry, await read()), ['run_date']);
});
