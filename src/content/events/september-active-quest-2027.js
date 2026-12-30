const CAMPAIGN = Object.freeze({
  slug: 'september-active-quest-2027',
  title: 'September Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Find Your City Miles.",
  description: "September is Urban Quest. Choose your distance, move at your own pace and see your town or city on foot.",
  fullDescription: `Welcome to September Active Quest 2027, Urban Quest, the ninth monthly challenge of the Active Quest 2027 series.

The theme is exploring cities: safe public routes, parks and the heritage around you. The United Nations General Assembly has proclaimed 2027 the International Year of Sustainable and Resilient Tourism, a good reason to get to know a place on foot and look after it. You do not need a big city: a town street, a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from September 1 to 30.

Use safe public routes, obey traffic rules, share the path and take your litter with you. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Explore.",
  seoTitle: "September Active Quest 2027: Urban Quest | HelloRun",
  metaDescription: "Join September Active Quest 2027, a free virtual challenge from September 1 to 30. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible September activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isSeptemberActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 9 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isSeptemberActiveQuestEdition };
