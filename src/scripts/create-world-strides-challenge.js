require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes World Strides Challenge. Safe to run again.
 *
 *   node src/scripts/create-world-strides-challenge.js              # dry run
 *   node src/scripts/create-world-strides-challenge.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildWorldStridesPayload } = require('../content/events/world-strides-challenge-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildWorldStridesPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0B2A4A', accentColor: '#C98A12', secondaryAccentColor: '#14507F' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
