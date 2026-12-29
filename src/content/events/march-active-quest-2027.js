const CAMPAIGN = Object.freeze({
  slug: 'march-active-quest-2027',
  title: 'March Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: 'Follow Your Own Trail.',
  description: 'March is Forest Quest. Choose your distance, move at your own pace and follow your own trail through the month.',
  fullDescription: `Welcome to March Active Quest 2027, Forest Quest, the third monthly challenge of the Active Quest 2027 series.

The theme is forests and the life they shelter, pictured as a path through tall pines. You do not need a forest to take part: a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from March 1 to 31.

If you do head outdoors, stay on established trails, follow local rules and take your litter home. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: 'Choose your distance. Follow your trail.',
  seoTitle: 'March Active Quest 2027: Forest Quest | HelloRun',
  metaDescription: 'Join March Active Quest 2027, a free virtual challenge from March 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.',
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible March activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isMarchActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 3 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isMarchActiveQuestEdition };
