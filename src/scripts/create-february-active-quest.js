require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes February Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-february-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isFebruaryActiveQuestEdition } = require('../content/events/february-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 2,
  isEdition: isFebruaryActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified as progress grew through the month.',
    primaryColor: '#2A1238',
    accentColor: '#D6336C',
    secondaryAccentColor: '#5B3475'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
