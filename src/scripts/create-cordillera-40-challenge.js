require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Creates and publishes Cordillera 40 Challenge. Safe to run again.
 *
 *   node src/scripts/create-cordillera-40-challenge.js              # dry run
 *   node src/scripts/create-cordillera-40-challenge.js --apply      # write
 *
 * Options and safeguards: create-accumulated-challenge.js.
 */

const { runChallenge, runCli } = require('./create-accumulated-challenge');
const { TITLE, SLUG, CERTIFICATE_COPY, buildCordillera40ChallengePayload } = require('../content/events/cordillera-40-challenge-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildPayload: buildCordillera40ChallengePayload,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#10291F', accentColor: '#C9641F', secondaryAccentColor: '#2F6B4A' }
});

const main = (argv) => runChallenge(EDITION, argv);

if (require.main === module) runCli(main);

module.exports = { EDITION, main };
