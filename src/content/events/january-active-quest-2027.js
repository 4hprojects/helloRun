const CAMPAIGN = Object.freeze({
  slug: 'january-active-quest-2027',
  title: 'January Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: 'Your First Challenge of the Year.',
  description: 'Start 2027 with a commitment to staying active. Choose your distance, move at your own pace and celebrate your progress throughout January.',
  fullDescription: `Welcome to January Active Quest 2027, the first monthly challenge of the Active Quest 2027 series.

Whether you are building a new running habit, improving your endurance or maintaining an active lifestyle, this challenge allows you to work toward a distance goal throughout January.

Choose from six accumulated distance categories and complete your selected target through eligible activities within the event period.

Track your progress, stay consistent and celebrate your achievement with the HelloRun community.`,
  callToAction: 'Choose your distance. Join the challenge.',
  seoTitle: 'January Active Quest 2027 | Free Virtual Challenge | HelloRun',
  metaDescription: 'Start 2027 with January Active Quest. Choose from 25K to 200K, track your progress and complete your monthly virtual challenge with HelloRun.',
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible January activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function getJanuaryActiveQuestCampaign({ year, monthName }) {
  return Number(year) === 2027 && monthName === 'January' ? CAMPAIGN : null;
}

function isJanuaryActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 1 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, getJanuaryActiveQuestCampaign, isJanuaryActiveQuestEdition };
