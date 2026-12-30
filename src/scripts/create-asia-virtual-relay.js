require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Asia Virtual Relay 2027. Safe to run again.
 *
 *   node src/scripts/create-asia-virtual-relay.js              # dry run
 *   node src/scripts/create-asia-virtual-relay.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildAsiaVirtualRelayPayload } = require('../content/events/asia-virtual-relay-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildAsiaVirtualRelayPayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#0B1F4D', accentColor: '#F2663B', secondaryAccentColor: '#12807A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
