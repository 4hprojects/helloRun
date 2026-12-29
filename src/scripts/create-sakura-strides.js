require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Sakura Strides 2027. Safe to run again.
 *
 *   node src/scripts/create-sakura-strides.js              # dry run
 *   node src/scripts/create-sakura-strides.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildSakuraStridesPayload } = require('../content/events/sakura-strides-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildSakuraStridesPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#2B2233', accentColor: '#C2456E', secondaryAccentColor: '#6D3B57' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
