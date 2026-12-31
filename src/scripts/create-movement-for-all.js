require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Movement for All 2027. Safe to run again.
 *
 *   node src/scripts/create-movement-for-all.js              # dry run
 *   node src/scripts/create-movement-for-all.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMovementForAllPayload } = require('../content/events/movement-for-all-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMovementForAllPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#101338', accentColor: '#FFC53D', secondaryAccentColor: '#3A2E8C' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
