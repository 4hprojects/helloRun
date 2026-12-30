const CAMPAIGN = Object.freeze({
  slug: 'july-active-quest-2027',
  title: 'July Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Climb at Your Own Pace.",
  description: "July is Highland Quest. Choose your distance, move at your own pace and let every activity carry you higher through a month inspired by the Cordillera.",
  fullDescription: `Welcome to July Active Quest 2027, Highland Quest, the seventh monthly challenge of the Active Quest 2027 series.

The theme is mountain exploration, inspired by the Cordillera Central in northern Luzon. The range includes Mount Pulag, the highest peak in Luzon, and much of it is the ancestral domain of Indigenous peoples. You do not need to travel: a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from July 1 to 31.

If you do visit the highlands, respect the communities who live there, follow local rules and carry your litter out. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Climb.",
  seoTitle: "July Active Quest 2027: Highland Quest | HelloRun",
  metaDescription: "Join July Active Quest 2027, a free virtual challenge from July 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible July activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isJulyActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 7 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isJulyActiveQuestEdition };
