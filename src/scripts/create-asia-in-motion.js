require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Asia in Motion 2027. Safe to run again.
 *
 *   node src/scripts/create-asia-in-motion.js              # dry run
 *   node src/scripts/create-asia-in-motion.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildAsiaInMotionPayload } = require('../content/events/asia-in-motion-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildAsiaInMotionPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0D3B3F', accentColor: '#E8622C', secondaryAccentColor: '#14807A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
