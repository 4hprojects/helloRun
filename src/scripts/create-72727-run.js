require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes 72727 Run. Safe to run again.
 *
 *   node src/scripts/create-72727-run.js              # dry run
 *   node src/scripts/create-72727-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildPalindrome72727Payload } = require('../content/events/72727-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildPalindrome72727Payload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#141A46', accentColor: '#D94F8A', secondaryAccentColor: '#3B46A8' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
