require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Final Miles 2027. Safe to run again.
 *
 *   node src/scripts/create-final-miles.js              # dry run
 *   node src/scripts/create-final-miles.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildFinalMilesPayload } = require('../content/events/final-miles-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildFinalMilesPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0B1440', accentColor: '#E0B04A', secondaryAccentColor: '#2C3F8F' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
