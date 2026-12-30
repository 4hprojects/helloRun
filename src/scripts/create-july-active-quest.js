require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes July Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-july-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isJulyActiveQuestEdition } = require('../content/events/july-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 7,
  isEdition: isJulyActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through a month in the highlands.',
    primaryColor: '#122A2A',
    accentColor: '#2F6B4F',
    secondaryAccentColor: '#B7791F'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
