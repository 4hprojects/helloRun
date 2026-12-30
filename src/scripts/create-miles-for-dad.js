require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for Dad 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-dad.js              # dry run
 *   node src/scripts/create-miles-for-dad.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildMilesForDadPayload } = require('../content/events/miles-for-dad-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesForDadPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0C1C3D', accentColor: '#C97F1A', secondaryAccentColor: '#1F3A6E' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
