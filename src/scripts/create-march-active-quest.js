require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes March Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-march-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isMarchActiveQuestEdition } = require('../content/events/march-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 3,
  isEdition: isMarchActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified along the forest trail through the month.',
    primaryColor: '#0F2418',
    accentColor: '#2F6B4A',
    secondaryAccentColor: '#8A5A2B'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
