require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes September Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-september-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isSeptemberActiveQuestEdition } = require('../content/events/september-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 9,
  isEdition: isSeptemberActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through Urban Quest month.',
    primaryColor: '#14161C',
    accentColor: '#1877F2',
    secondaryAccentColor: '#3B4252'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
