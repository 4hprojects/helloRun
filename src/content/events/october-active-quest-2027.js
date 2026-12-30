const CAMPAIGN = Object.freeze({
  slug: 'october-active-quest-2027',
  title: 'October Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Tread Lightly, Go Far.",
  description: "October is Wild Trails Run. Choose your distance, move at your own pace and notice the living things along your way.",
  fullDescription: `Welcome to October Active Quest 2027, Wild Trails Run, the tenth monthly challenge of the Active Quest 2027 series.

The theme is biodiversity and adventure: trees, birds and the small wild things that share our paths. The United Nations General Assembly has proclaimed 2027 the International Year of Sustainable and Resilient Tourism, a timely reminder to enjoy nature without harming it. No mountain trail is needed: a park, a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from October 1 to 31.

Stay on permitted paths, never enter closed or unsafe areas, leave plants and animals alone and carry your litter home. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Explore gently.",
  seoTitle: "October Active Quest 2027: Wild Trails Run | HelloRun",
  metaDescription: "Join October Active Quest 2027, a free virtual challenge from October 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible October activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isOctoberActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 10 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isOctoberActiveQuestEdition };
