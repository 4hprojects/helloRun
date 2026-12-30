require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Bayani Run 2027. Safe to run again.
 *
 *   node src/scripts/create-bayani-run.js              # dry run
 *   node src/scripts/create-bayani-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildBayaniRun2027Payload } = require('../content/events/bayani-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildBayaniRun2027Payload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0A1F5C', accentColor: '#C8102E', secondaryAccentColor: '#1D4FA8' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
