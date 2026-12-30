require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes November Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-november-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isNovemberActiveQuestEdition } = require('../content/events/november-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 11,
  isEdition: isNovemberActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through Sunset Quest month.',
    primaryColor: '#2A1240',
    accentColor: '#D2601F',
    secondaryAccentColor: '#6B2F7A'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
