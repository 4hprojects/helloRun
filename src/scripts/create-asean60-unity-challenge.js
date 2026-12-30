require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes ASEAN60 Unity Challenge. Safe to run again.
 *
 *   node src/scripts/create-asean60-unity-challenge.js              # dry run
 *   node src/scripts/create-asean60-unity-challenge.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildAsean60UnityChallengePayload } = require('../content/events/asean60-unity-challenge-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildAsean60UnityChallengePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#08204A', accentColor: '#E0532F', secondaryAccentColor: '#1C5BA8' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
