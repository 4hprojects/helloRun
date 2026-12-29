require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Miles for Learning 2027. Safe to run again.
 *
 *   node src/scripts/create-miles-for-learning.js              # dry run
 *   node src/scripts/create-miles-for-learning.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { findMissingBadgeCodes, ensureRewards, runChallenge, runCli } = require('./create-accumulated-challenge');
const {
  TITLE, SLUG, CERTIFICATE_COPY, buildMilesForLearningPayload
} = require('../content/events/miles-for-learning-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildMilesForLearningPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#141043', accentColor: '#FFC247', secondaryAccentColor: '#322A8C' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { findMissingBadgeCodes, ensureRewards: (event, admin) => ensureRewards(event, admin, EDITION), main };
