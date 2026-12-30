require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Explore the World Run 2027. Safe to run again.
 *
 *   node src/scripts/create-explore-the-world-run.js              # dry run
 *   node src/scripts/create-explore-the-world-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildExploreTheWorldRunPayload } = require('../content/events/explore-the-world-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildExploreTheWorldRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#06303D', accentColor: '#EE6C4D', secondaryAccentColor: '#14808C' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
