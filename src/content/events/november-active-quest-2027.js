const CAMPAIGN = Object.freeze({
  slug: 'november-active-quest-2027',
  title: 'November Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Look Back, Keep Going.",
  description: "November is Sunset Quest. Choose your distance, move at your own pace and look back on how far you have come.",
  fullDescription: `Welcome to November Active Quest 2027, Sunset Quest, the eleventh monthly challenge of the Active Quest 2027 series.

The theme is reflection and perseverance: notice what you have managed this year, large or small, and carry on from there. The United Nations General Assembly has proclaimed 2027 the International Year of Sustainable and Resilient Tourism, and a familiar route can be worth a second look. Pace does not matter and you do not need to be out at sunset: any time of day, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from November 1 to 30.

If you go out near dusk, choose well-lit routes, wear something reflective and watch for traffic. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Keep going.",
  seoTitle: "November Active Quest 2027: Sunset Quest | HelloRun",
  metaDescription: "Join November Active Quest 2027, a free virtual challenge from November 1 to 30. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible November activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isNovemberActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 11 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isNovemberActiveQuestEdition };
