require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes October Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-october-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isOctoberActiveQuestEdition } = require('../content/events/october-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 10,
  isEdition: isOctoberActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through Wild Trails Run month.',
    primaryColor: '#262C12',
    accentColor: '#B4652A',
    secondaryAccentColor: '#5C6B23'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
