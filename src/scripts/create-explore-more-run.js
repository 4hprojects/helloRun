require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Explore More Run 2027. Safe to run again.
 *
 *   node src/scripts/create-explore-more-run.js              # dry run
 *   node src/scripts/create-explore-more-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildExploreMoreRunPayload } = require('../content/events/explore-more-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildExploreMoreRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0F3D3A', accentColor: '#E8B04B', secondaryAccentColor: '#1F6F68' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
