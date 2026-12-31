require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Midnight Run 2027. Safe to run again.
 *
 *   node src/scripts/create-midnight-run.js              # dry run
 *   node src/scripts/create-midnight-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMidnightRunPayload } = require('../content/events/midnight-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMidnightRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#161236', accentColor: '#F07A24', secondaryAccentColor: '#3B2F7A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
