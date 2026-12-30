require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Run Together 2027. Safe to run again.
 *
 *   node src/scripts/create-run-together.js              # dry run
 *   node src/scripts/create-run-together.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildRunTogetherPayload } = require('../content/events/run-together-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildRunTogetherPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#3A1638', accentColor: '#E8632B', secondaryAccentColor: '#8A2D6B' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
