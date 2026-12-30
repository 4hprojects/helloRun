const CAMPAIGN = Object.freeze({
  slug: 'august-active-quest-2027',
  title: 'August Active Quest 2027',
  seriesName: 'Active Quest 2027',
  organizerName: 'Active Quest',
  tagline: "Step Through Our Story.",
  description: "August is Heritage Run. Choose your distance, move at your own pace and mark History Month with your own miles.",
  fullDescription: `Welcome to August Active Quest 2027, Heritage Run, the eighth monthly challenge of the Active Quest 2027 series.

The theme is culture and history. August is History Month in the Philippines, declared by Proclamation No. 339 in 2012. One place often visited for its heritage is the Historic City of Vigan, on the UNESCO World Heritage List since 1999. You do not need to travel: a village road, a track or a treadmill counts.

Choose from six accumulated distance categories and complete your selected target through eligible activities from August 1 to 31.

If your route passes a heritage place, do not climb on or mark old structures, and follow local rules. This is an independent HelloRun challenge and is not part of any official campaign.`,
  callToAction: "Choose your distance. Remember.",
  seoTitle: "August Active Quest 2027: Heritage Run | HelloRun",
  metaDescription: "Join August Active Quest 2027, a free virtual challenge from August 1 to 31. Choose from 25K to 200K and track your progress with HelloRun.",
  dualCounting: 'Registered for the 2027K HelloRun Challenge too? Select both event registrations when submitting the same eligible August activity in one submission. Each event applies its own validation rules. Do not upload the same proof again in a separate submission.'
});

function isAugustActiveQuestEdition(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2027 &&
    Number(event.seriesMonth) === 8 && event.slug === CAMPAIGN.slug;
}

module.exports = { CAMPAIGN, isAugustActiveQuestEdition };
