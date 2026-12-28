'use strict';

// Add references only. No authority records, review decisions or legacy timing are rewritten.
require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env.development' });
const mongoose = require('mongoose');
const { assertTestDatabasesAreSafe } = require('./test-db-guard');
const { identityFields, legacyIdentityId } = require('../utils/year-in-motion-identity');

async function run() {
  assertTestDatabasesAreSafe(['year-in-motion-migration']);
  const apply = process.argv.includes('--apply');
  const after = (process.argv.find((arg) => arg.startsWith('--after=')) || '').slice(8);
  const selectedModel = (process.argv.find((arg) => arg.startsWith('--model=')) || '').slice(8);
  if (selectedModel && !['Submission', 'AccumulatedActivitySubmission'].includes(selectedModel)) throw new Error('Invalid model.');
  if (after && !mongoose.isValidObjectId(after)) throw new Error('Invalid checkpoint.');
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false });
  try {
    for (const name of ['Submission', 'AccumulatedActivitySubmission']) {
      if (selectedModel && name !== selectedModel) continue;
      const Model = require(`../models/${name}`);
      const filter = { canonicalActivityId: { $in: ['', null] }, ...(after ? { _id: { $gt: new mongoose.Types.ObjectId(after) } } : {}) };
      const rows = await Model.find(filter).sort({ _id: 1 }).limit(500).lean();
      let eligible = 0;
      for (const row of rows) {
        const fields = identityFields(row);
        if (!fields.canonicalActivityId || !row.submissionAttemptId) continue;
        fields.canonicalActivityId = legacyIdentityId(row);
        delete fields.activityTiming;
        // Legacy non-midnight values do not prove whether the original input was an instant.
        if (fields.activityAttribution?.strategy !== 'calendar_date') delete fields.activityAttribution;
        eligible += 1;
        if (apply) await Model.updateOne({ _id: row._id, updatedAt: row.updatedAt, canonicalActivityId: { $in: ['', null] } }, { $set: fields }, { timestamps: false });
      }
      if (apply) await Model.createIndexes();
      console.log(JSON.stringify({ model: name, mode: apply ? 'apply' : 'dry-run', scanned: rows.length, eligible, unmatched: rows.length - eligible, checkpoint: String(rows.at(-1)?._id || ''), hasMore: rows.length === 500 }));
    }
  } finally { await mongoose.disconnect(); }
}
if (require.main === module) run().catch((error) => { console.error(error.code || error.name, 'Year in Motion migration failed; no credentials logged.'); process.exitCode = 1; });
module.exports = { run };
