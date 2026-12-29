require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Peace in Motion 2027. Safe to run again.
 *
 *   node src/scripts/create-peace-in-motion.js              # dry run
 *   node src/scripts/create-peace-in-motion.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildPeaceInMotionPayload } = require('../content/events/peace-in-motion-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildPeaceInMotionPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#12324F', accentColor: '#3C7FB8', secondaryAccentColor: '#6FA8D6' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
