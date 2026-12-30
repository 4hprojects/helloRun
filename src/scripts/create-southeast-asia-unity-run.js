require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Southeast Asia Unity Run. Safe to run again.
 *
 *   node src/scripts/create-southeast-asia-unity-run.js              # dry run
 *   node src/scripts/create-southeast-asia-unity-run.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildSoutheastAsiaUnityRunPayload } = require('../content/events/southeast-asia-unity-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildSoutheastAsiaUnityRunPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#3B0F24', accentColor: '#F0782E', secondaryAccentColor: '#9C2F4A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
