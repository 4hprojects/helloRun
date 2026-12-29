require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Run for the Planet 2027. Safe to run again.
 *
 *   node src/scripts/create-run-for-the-planet.js              # dry run
 *   node src/scripts/create-run-for-the-planet.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildRunForThePlanetPayload } = require('../content/events/run-for-the-planet-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildRunForThePlanetPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0A2F35', accentColor: '#3F8F4E', secondaryAccentColor: '#1F6E8C' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
