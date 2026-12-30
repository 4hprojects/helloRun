require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for Teachers 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-teachers.js              # dry run
 *   node src/scripts/create-miles-for-teachers.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMilesForTeachersPayload } = require('../content/events/miles-for-teachers-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesForTeachersPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#14262B', accentColor: '#E4764A', secondaryAccentColor: '#2E6A63' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
