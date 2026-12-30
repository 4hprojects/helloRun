require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles Against Hunger 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-against-hunger.js              # dry run
 *   node src/scripts/create-miles-against-hunger.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMilesAgainstHungerPayload } = require('../content/events/miles-against-hunger-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesAgainstHungerPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#1F3318', accentColor: '#C8871F', secondaryAccentColor: '#4E7A32' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
