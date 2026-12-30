/*
 * Editions of Active Quest that carry their own copy. Every other month uses the series
 * template's text.
 */

const { CAMPAIGN: JANUARY_2027 } = require('./january-active-quest-2027');
const { CAMPAIGN: FEBRUARY_2027 } = require('./february-active-quest-2027');
const { CAMPAIGN: MARCH_2027 } = require('./march-active-quest-2027');
const { CAMPAIGN: APRIL_2027 } = require('./april-active-quest-2027');
const { CAMPAIGN: MAY_2027 } = require('./may-active-quest-2027');
const { CAMPAIGN: JUNE_2027 } = require('./june-active-quest-2027');
const { CAMPAIGN: JULY_2027 } = require('./july-active-quest-2027');
const { CAMPAIGN: AUGUST_2027 } = require('./august-active-quest-2027');
const { CAMPAIGN: SEPTEMBER_2027 } = require('./september-active-quest-2027');
const { CAMPAIGN: OCTOBER_2027 } = require('./october-active-quest-2027');
const { CAMPAIGN: NOVEMBER_2027 } = require('./november-active-quest-2027');
const { CAMPAIGN: DECEMBER_2027 } = require('./december-active-quest-2027');

const CAMPAIGNS = Object.freeze({
  '2027-January': JANUARY_2027,
  '2027-February': FEBRUARY_2027,
  '2027-March': MARCH_2027,
  '2027-April': APRIL_2027,
  '2027-May': MAY_2027,
  '2027-June': JUNE_2027,
  '2027-July': JULY_2027,
  '2027-August': AUGUST_2027,
  '2027-September': SEPTEMBER_2027,
  '2027-October': OCTOBER_2027,
  '2027-November': NOVEMBER_2027,
  '2027-December': DECEMBER_2027
});

function getActiveQuestCampaign({ year, monthName }) {
  return CAMPAIGNS[`${Number(year)}-${monthName}`] || null;
}

module.exports = { getActiveQuestCampaign };
