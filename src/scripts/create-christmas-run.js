require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Christmas Run 2027. Safe to run again.
 *
 *   node src/scripts/create-christmas-run.js              # dry run
 *   node src/scripts/create-christmas-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildChristmasRunPayload } = require('../content/events/christmas-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildChristmasRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#3B0A0F', accentColor: '#D9A441', secondaryAccentColor: '#1F5C3A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
