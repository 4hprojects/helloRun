require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes August Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-august-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isAugustActiveQuestEdition } = require('../content/events/august-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 8,
  isEdition: isAugustActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through History Month.',
    primaryColor: '#3A1A14',
    accentColor: '#B5563A',
    secondaryAccentColor: '#A9741F'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
