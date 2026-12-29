const CAMPAIGN = Object.freeze({
  slug: 'february-active-quest-2027',
  title: 'February Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: 'Grow One Kilometre at a Time.',
  description: 'Let your February bloom. Choose your distance, move at your own pace and watch your progress grow through the month.',
  fullDescription: `Welcome to February Active Quest 2027, the second monthly challenge of the Active Quest 2027 series.

The theme is growth and passion, pictured as a garden in bloom. Progress adds up a little at a time: a walk after work, a weekend run or a hike all move you toward your goal.

Choose from six accumulated distance categories and complete your selected target through eligible activities from February 1 to 28.

Move where it is safe and comfortable for you. This is an independent HelloRun challenge and is not part of any festival or official campaign.`,
  callToAction: 'Choose your distance. Grow with it.',
  seoTitle: 'February Active Quest 2027 | Free Virtual Challenge | HelloRun',
  metaDescription: 'Join February Active Quest 2027, a free virtual challenge from February 1 to 28. Choose from 25K to 200K and track your progress with HelloRun.',
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible February activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isFebruaryActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 2 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isFebruaryActiveQuestEdition };
