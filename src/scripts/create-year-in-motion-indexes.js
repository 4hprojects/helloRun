'use strict';

/**
 * Create the Year in Motion collections and indexes, which production does not build itself.
 *
 *   node src/scripts/create-year-in-motion-indexes.js                              # dry run
 *   node src/scripts/create-year-in-motion-indexes.js --apply --confirm=<database>
 *
 * Reads MONGODB_URI from the environment, or from the file named by DOTENV_CONFIG_PATH.
 * It never drops or rewrites an index, and never changes a document.
 */
if (process.env.DOTENV_CONFIG_PATH) require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH });
const mongoose = require('mongoose');

mongoose.set('autoIndex', false);
mongoose.set('autoCreate', false);

// Only these indexes are added to the existing activity collections.
const ACTIVITY_INDEXES = [
  { canonicalActivityId: 1 },
  { runnerId: 1, status: 1, runDate: 1 },
  { runnerId: 1, _id: 1 }
];

function buildPlan() {
  const derived = [
    ...Object.values(require('../models/YearInMotion')),
    ...Object.values(require('../models/YearInMotionAnnouncement'))
  ].map((Model) => ({ Model, indexes: Model.schema.indexes().concat(pathIndexes(Model.schema)) }));
  const activity = ['Submission', 'AccumulatedActivitySubmission'].map((name) => ({
    Model: require(`../models/${name}`),
    indexes: ACTIVITY_INDEXES.map((key) => [key, {}])
  }));
  return derived.concat(activity);
}

// `unique: true` declared on a field is not listed by schema.indexes() on every Mongoose version.
function pathIndexes(schema) {
  const listed = new Set(schema.indexes().map(([key]) => Object.keys(key).join()));
  return Object.entries(schema.paths)
    .filter(([name, type]) => (type.options.unique || type.options.index) && !listed.has(name))
    .map(([name, type]) => [{ [name]: 1 }, type.options.unique ? { unique: true } : {}]);
}

async function existingIndexes(collection) {
  try {
    return await collection.indexes();
  } catch (error) {
    if (error.codeName === 'NamespaceNotFound') return null;
    throw error;
  }
}

async function run({ apply = false, confirm = '', uri = process.env.MONGODB_URI, log = console.log } = {}) {
  if (!uri) throw new Error('MONGODB_URI is not set.');
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  try {
    const database = mongoose.connection.name;
    if (apply && confirm !== database) throw new Error(`Refusing to write: pass --confirm=${database} to apply to this database.`);
    log(`${apply ? 'Applying to' : 'Dry run against'} database "${database}"`);
    let pending = 0;
    for (const { Model, indexes } of buildPlan()) {
      const present = await existingIndexes(Model.collection);
      if (present === null) {
        pending += 1;
        log(`${Model.collection.name}: create collection`);
        if (apply) await Model.createCollection();
      }
      for (const [key, options] of indexes) {
        const wanted = JSON.stringify(key);
        const found = (present || []).find((index) => JSON.stringify(index.key) === wanted);
        if (found) {
          if (options.unique && !found.unique) throw new Error(`${Model.collection.name} ${wanted} exists but is not unique. Review it by hand.`);
          continue;
        }
        pending += 1;
        log(`${Model.collection.name}: create index ${wanted}${options.unique ? ' (unique)' : ''}`);
        if (apply) await Model.collection.createIndex(key, options);
      }
    }
    log(pending ? `${pending} change(s) ${apply ? 'applied' : 'pending'}.` : 'Nothing to do.');
    return pending;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  const confirm = (process.argv.find((arg) => arg.startsWith('--confirm=')) || '').slice(10);
  run({ apply: process.argv.includes('--apply'), confirm }).catch((error) => {
    // Driver messages can carry the connection string.
    console.error(String(error.message).replace(/mongodb(\+srv)?:\/\/\S+/g, '[connection string]'));
    process.exitCode = 1;
  });
}

module.exports = { run, buildPlan };
