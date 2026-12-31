const CAMPAIGN = Object.freeze({
  slug: 'december-active-quest-2027',
  title: 'December Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Every Mile Brought You Here.",
  description: "December is Year-End Odyssey. Choose your distance, move at your own pace and celebrate what you have done this year.",
  fullDescription: `Welcome to December Active Quest 2027, Year-End Odyssey, the twelfth monthly challenge of the Active Quest 2027 series.

The theme is celebrating achievements: look back on the year, count what you finished, large or small, and close it your way. The United Nations General Assembly has proclaimed 2027 the International Year of Sustainable and Resilient Tourism, and the paths near home are worth celebrating too. No year needs to be caught up on in one month.

Choose from six accumulated distance categories and complete your selected target through eligible activities from December 1 to 31.

Choose a goal that fits you, rest when you need to and never push to unsafe effort to finish. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Celebrate your year.",
  seoTitle: "December Active Quest 2027: Year-End Odyssey | HelloRun",
  metaDescription: "Join December Active Quest 2027, a free virtual challenge from December 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible December activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isDecemberActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 12 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isDecemberActiveQuestEdition };
