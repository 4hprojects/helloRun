require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes April Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-april-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isAprilActiveQuestEdition } = require('../content/events/april-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 4,
  isEdition: isAprilActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified along the coast through the month.',
    primaryColor: '#06303A',
    accentColor: '#0F7C86',
    secondaryAccentColor: '#C98A4B'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
