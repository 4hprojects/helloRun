const CAMPAIGN = Object.freeze({
  slug: 'april-active-quest-2027',
  title: 'April Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Follow the Shoreline.",
  description: "April is Coastal Run. Choose your distance, move at your own pace and follow your own shoreline through the month.",
  fullDescription: `Welcome to April Active Quest 2027, Coastal Run, the fourth monthly challenge of the Active Quest 2027 series.

The theme is the coast and the life it supports, pictured as a beach at sunrise. You do not need a beach to take part: a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from April 1 to 30.

If you do head to the shore, take your litter home, leave shells and wildlife where they are and follow local rules. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Follow the shore.",
  seoTitle: "April Active Quest 2027: Coastal Run | HelloRun",
  metaDescription: "Join April Active Quest 2027, a free virtual challenge from April 1 to 30. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible April activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isAprilActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 4 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isAprilActiveQuestEdition };
