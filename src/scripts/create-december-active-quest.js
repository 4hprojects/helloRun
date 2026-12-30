require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes December Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-december-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isDecemberActiveQuestEdition } = require('../content/events/december-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 12,
  isEdition: isDecemberActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified on the Year-End Odyssey.',
    primaryColor: '#0B1440',
    accentColor: '#C9992E',
    secondaryAccentColor: '#2C3F8F'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
