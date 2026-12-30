require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for a Cause 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-a-cause.js              # dry run
 *   node src/scripts/create-miles-for-a-cause.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMilesForACausePayload } = require('../content/events/miles-for-a-cause-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesForACausePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#3A1606', accentColor: '#E5852E', secondaryAccentColor: '#9C3D1F' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
