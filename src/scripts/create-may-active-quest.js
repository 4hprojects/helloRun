require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes May Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-may-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isMayActiveQuestEdition } = require('../content/events/may-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 5,
  isEdition: isMayActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified island by island through the month.',
    primaryColor: '#07294A',
    accentColor: '#1173B8',
    secondaryAccentColor: '#C98A12'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
