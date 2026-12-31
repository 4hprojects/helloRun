'use strict';

// Repairs submissions_core rows whose elapsed time, run date or activity type drifted from
// MongoDB, because the shadow upsert did not update those columns. Dry run unless --apply.
//
//   node src/scripts/repair-submission-shadow-values.js            # report only
//   DOTENV_CONFIG_PATH=.env node src/scripts/repair-submission-shadow-values.js --apply

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env.development' });

const mongoose = require('mongoose');
const Submission = require('../models/Submission');
const AccumulatedActivitySubmission = require('../models/AccumulatedActivitySubmission');
const { getPostgresClient } = require('../db/postgres');

const BATCH_SIZE = 500;

function dateKey(value) {
  if (!value) return '';
  if (typeof value === 'string') return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

/** The columns that differ. A missing Mongo date is never treated as drift. */
function findDrift(document, row) {
  const drift = [];
  if (Number(document.elapsedMs || 0) > 0 && Number(document.elapsedMs) !== Number(row.elapsed_ms)) drift.push('elapsed_ms');
  if (document.runDate && dateKey(document.runDate) !== row.run_date) drift.push('run_date');
  if (String(document.runType || 'run') !== String(row.run_type)) drift.push('run_type');
  return drift;
}

async function repair({ apply = false, sql = getPostgresClient(), log = console.log } = {}) {
  const summary = { checked: 0, drifted: 0, repaired: 0, failed: 0, columns: { elapsed_ms: 0, run_date: 0, run_type: 0 } };
  let lastId = '';

  for (;;) {
    const rows = await sql`
      SELECT mongo_submission_id, elapsed_ms, to_char(run_date, 'YYYY-MM-DD') AS run_date, run_type
      FROM submissions_core
      WHERE mongo_submission_id > ${lastId}
      ORDER BY mongo_submission_id
      LIMIT ${BATCH_SIZE}
    `;
    if (!rows.length) break;
    lastId = rows[rows.length - 1].mongo_submission_id;

    const ids = rows.map((row) => row.mongo_submission_id).filter((id) => mongoose.Types.ObjectId.isValid(id));
    const fields = '_id elapsedMs runDate runType';
    const [submissions, activities] = await Promise.all([
      Submission.find({ _id: { $in: ids } }).select(fields).lean(),
      AccumulatedActivitySubmission.find({ _id: { $in: ids } }).select(fields).lean()
    ]);
    const documents = new Map([...submissions, ...activities].map((doc) => [String(doc._id), doc]));

    for (const row of rows) {
      const document = documents.get(row.mongo_submission_id);
      if (!document) continue;
      summary.checked += 1;
      const drift = findDrift(document, row);
      if (!drift.length) continue;
      summary.drifted += 1;
      drift.forEach((column) => { summary.columns[column] += 1; });
      log(`${row.mongo_submission_id}: ${drift.join(', ')}`);
      if (!apply) continue;
      try {
        await sql`
          UPDATE submissions_core SET
            elapsed_ms = ${drift.includes('elapsed_ms') ? Number(document.elapsedMs) : row.elapsed_ms},
            run_date = ${drift.includes('run_date') ? dateKey(document.runDate) : row.run_date}::date,
            run_type = ${drift.includes('run_type') ? String(document.runType || 'run') : row.run_type},
            updated_at = CURRENT_TIMESTAMP
          WHERE mongo_submission_id = ${row.mongo_submission_id}
        `;
        summary.repaired += 1;
      } catch (error) {
        summary.failed += 1;
        log(`${row.mongo_submission_id}: repair failed: ${error.message}`);
      }
    }
  }
  return summary;
}

async function main() {
  const apply = process.argv.includes('--apply');
  await mongoose.connect(process.env.MONGODB_URI);
  const sql = getPostgresClient();
  try {
    const summary = await repair({ apply, sql });
    console.log(`${apply ? 'Applied' : 'Dry run'}: ${JSON.stringify(summary)}`);
  } finally {
    await mongoose.disconnect();
    await sql.end({ timeout: 5 });
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}

module.exports = { findDrift, repair };
