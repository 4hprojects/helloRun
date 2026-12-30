require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Blue Planet Run 2027. Safe to run again.
 *
 *   node src/scripts/create-blue-planet-run.js              # dry run
 *   node src/scripts/create-blue-planet-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildBluePlanetRunPayload } = require('../content/events/blue-planet-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildBluePlanetRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#062B4F', accentColor: '#F2705C', secondaryAccentColor: '#0E6BA8' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
