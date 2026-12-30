require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Run for the Mind 2027. Safe to run again.
 *
 *   node src/scripts/create-run-for-the-mind.js              # dry run
 *   node src/scripts/create-run-for-the-mind.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildRunForTheMindPayload } = require('../content/events/run-for-the-mind-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildRunForTheMindPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0B2E33', accentColor: '#1F8A8A', secondaryAccentColor: '#3C6E71' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
