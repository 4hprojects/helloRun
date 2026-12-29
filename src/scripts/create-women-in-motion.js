require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Women in Motion 2027. Safe to run again.
 *
 *   node src/scripts/create-women-in-motion.js              # dry run
 *   node src/scripts/create-women-in-motion.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildWomenInMotionPayload } = require('../content/events/women-in-motion-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildWomenInMotionPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#2A1247', accentColor: '#D98E04', secondaryAccentColor: '#5B2A86' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
