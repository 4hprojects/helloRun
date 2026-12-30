require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Baguio Heritage Run 2027. Safe to run again.
 *
 *   node src/scripts/create-baguio-heritage-run.js              # dry run
 *   node src/scripts/create-baguio-heritage-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildBaguioHeritageRunPayload } = require('../content/events/baguio-heritage-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildBaguioHeritageRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0E2A24', accentColor: '#C77B30', secondaryAccentColor: '#2F6F5E' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
