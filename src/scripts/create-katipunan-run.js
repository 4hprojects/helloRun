require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Katipunan Run 2027. Safe to run again.
 *
 *   node src/scripts/create-katipunan-run.js              # dry run
 *   node src/scripts/create-katipunan-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildKatipunanPayload } = require('../content/events/katipunan-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildKatipunanPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#2A0E14', accentColor: '#D4A23A', secondaryAccentColor: '#9E2A2B' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
