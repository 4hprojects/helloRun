const CAMPAIGN = Object.freeze({
  slug: 'may-active-quest-2027',
  title: 'May Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Explore One Island at a Time.",
  description: "May is Island Quest. Choose your distance, move at your own pace and let every activity take you to the next island on your own map.",
  fullDescription: `Welcome to May Active Quest 2027, Island Quest, the fifth monthly challenge of the Active Quest 2027 series.

The theme is island exploration, pictured as islands across open water. You do not need to travel: a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from May 1 to 31.

If you do travel this month, respect the communities you visit, take your litter home and follow local rules. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Explore.",
  seoTitle: "May Active Quest 2027: Island Quest | HelloRun",
  metaDescription: "Join May Active Quest 2027, a free virtual challenge from May 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible May activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isMayActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 5 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isMayActiveQuestEdition };
