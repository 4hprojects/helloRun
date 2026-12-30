require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Global Endurance Challenge. Safe to run again.
 *
 *   node src/scripts/create-global-endurance-challenge.js              # dry run
 *   node src/scripts/create-global-endurance-challenge.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildGlobalEnduranceChallengePayload } = require('../content/events/global-endurance-challenge-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildGlobalEnduranceChallengePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#2A103D', accentColor: '#E8622C', secondaryAccentColor: '#6A2C91' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
