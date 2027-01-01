'use strict';

// Build the leaderboard read model. Dry run unless --apply is given.
//
//   node src/scripts/backfill-leaderboard-read-model.js [--apply] [--slug=<event>]

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });
const mongoose = require('mongoose');

async function main() {
  const apply = process.argv.includes('--apply');
  const slug = process.argv.find((arg) => arg.startsWith('--slug='))?.slice('--slug='.length);
  await mongoose.connect(process.env.MONGODB_URI);
  const { buildEventReadModel, listPublishableSlugs } = require('../services/leaderboard-build.service');
  const slugs = slug ? [slug] : await listPublishableSlugs();
  const totals = { events: slugs.length, published: 0, skipped: 0, superseded: 0, failed: 0, rows: 0, bytes: 0 };
  console.log(`${apply ? 'APPLY' : 'DRY RUN'}: ${slugs.length} events`);
  // One event at a time keeps the read load on the database flat.
  for (const eventSlug of slugs) {
    try {
      const result = await buildEventReadModel(eventSlug, { apply });
      totals.rows += result.rowCount || 0;
      totals.bytes += result.bytes || 0;
      if (result.status in totals) totals[result.status] += 1;
      console.log(`${eventSlug}: ${result.status} rows=${result.rowCount || 0}`);
    } catch (error) {
      totals.failed += 1;
      console.error(`${eventSlug}: failed ${error.message}`);
    }
  }
  console.log(JSON.stringify(totals));
  await mongoose.disconnect();
  if (totals.failed) process.exitCode = 1;
}

main().catch(async (error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
