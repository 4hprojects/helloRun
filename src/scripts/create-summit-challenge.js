require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Summit Challenge 2027. Safe to run again.
 *
 *   node src/scripts/create-summit-challenge.js              # dry run
 *   node src/scripts/create-summit-challenge.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildSummitChallengePayload } = require('../content/events/summit-challenge-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildSummitChallengePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0D2A3C', accentColor: '#2E8B57', secondaryAccentColor: '#1F5F8B' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
