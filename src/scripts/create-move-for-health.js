require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Move for Health 2027. Safe to run again.
 *
 *   node src/scripts/create-move-for-health.js              # dry run
 *   node src/scripts/create-move-for-health.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMoveForHealthPayload } = require('../content/events/move-for-health-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMoveForHealthPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0C2A4A', accentColor: '#1FA596', secondaryAccentColor: '#1A6B8F' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
