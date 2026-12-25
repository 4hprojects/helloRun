#!/usr/bin/env node
'use strict';

/**
 * Read-only. Counts Strava connections whose HelloRun account no longer exists. Admin
 * user deletion used to leave these behind. Prints two numbers and changes nothing.
 */

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

const mongoose = require('mongoose');

async function countOrphans(StravaConnection) {
  const [row = {}] = await StravaConnection.aggregate([
    { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', pipeline: [{ $project: { _id: 1 } }], as: 'account' } },
    { $group: { _id: null, total: { $sum: 1 }, orphaned: { $sum: { $cond: [{ $eq: [{ $size: '$account' }, 0] }, 1, 0] } } } }
  ]).option({ maxTimeMS: 60_000 });
  return { total: Number(row.total || 0), orphaned: Number(row.orphaned || 0) };
}

async function main() {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  try {
    console.log(JSON.stringify(await countOrphans(require('../models/StravaConnection'))));
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Orphan count failed: ${error.name}`);
    process.exitCode = 1;
  });
}

module.exports = { countOrphans };
