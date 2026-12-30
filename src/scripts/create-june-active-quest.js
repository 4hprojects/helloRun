require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Publishes June Active Quest 2027. Dry run unless --apply; see create-active-quest-edition.
 *
 *   node src/scripts/create-june-active-quest.js [--apply] [--no-media]
 */

const { CAMPAIGN, isJuneActiveQuestEdition } = require('../content/events/june-active-quest-2027');
const { runEditionCli } = require('./create-active-quest-edition');

const EDITION = Object.freeze({
  campaign: CAMPAIGN,
  month: 6,
  isEdition: isJuneActiveQuestEdition,
  design: Object.freeze({
    bodyText: 'Completed the {{goalDistance}} goal at {{eventTitle}}, with {{verifiedDistance}} verified through the month of Kalayaan.',
    primaryColor: '#0B1F4D',
    accentColor: '#B8232F',
    secondaryAccentColor: '#B8860B'
  })
});

if (require.main === module) runEditionCli(EDITION);

module.exports = { EDITION };
