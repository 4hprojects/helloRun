const CAMPAIGN = Object.freeze({
  slug: 'june-active-quest-2027',
  title: 'June Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Every Step, a Little Freer.",
  description: "June is Kalayaan Run. Choose your distance, move at your own pace and mark the month of Philippine Independence Day with your own miles.",
  fullDescription: `Welcome to June Active Quest 2027, Kalayaan Run, the sixth monthly challenge of the Active Quest 2027 series.

The theme is freedom and heritage. Kalayaan is the Filipino word for freedom. June 12 is Philippine Independence Day, which marks the 1898 declaration of independence from Spain.

Choose from six accumulated distance categories and complete your selected target through eligible activities from June 1 to 30.

If your route passes a memorial or heritage site, move with respect and follow local rules. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Move freely.",
  seoTitle: "June Active Quest 2027: Kalayaan Run | HelloRun",
  metaDescription: "Join June Active Quest 2027, a free virtual challenge from June 1 to 30. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible June activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isJuneActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 6 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isJuneActiveQuestEdition };
