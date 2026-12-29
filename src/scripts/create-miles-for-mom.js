require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for Mom 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-mom.js              # dry run
 *   node src/scripts/create-miles-for-mom.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMilesForMomPayload } = require('../content/events/miles-for-mom-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesForMomPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#4A1F2A', accentColor: '#D9695A', secondaryAccentColor: '#9C3F4F' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
