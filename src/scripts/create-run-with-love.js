require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Run with Love 2027. Safe to run again.
 *
 *   node src/scripts/create-run-with-love.js              # dry run
 *   node src/scripts/create-run-with-love.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildRunWithLovePayload } = require('../content/events/run-with-love-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildRunWithLovePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#5A1230', accentColor: '#FF7F66', secondaryAccentColor: '#B32458' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
