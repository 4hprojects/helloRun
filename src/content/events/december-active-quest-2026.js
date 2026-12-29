/*
 * Copy for the December Active Quest 2026 refresh. The edition was published with the
 * series template's November text and a registration range that ended before it started.
 */

const SLUG = 'december-active-quest-2026';
const TAGLINE = 'Finish 2026 Strong.';
const DESCRIPTION = 'Close the year on your feet. December Active Quest 2026 is a free virtual distance challenge: choose 25, 50, 75, 100, 150 or 200 KM, move through December, submit activity proof and earn your digital badge and certificate. Your Distance. Your Pace. Your Quest.';
const SEO_TITLE = 'December Active Quest 2026 | Free Virtual Challenge | HelloRun';
const META_DESCRIPTION = 'Finish 2026 strong with December Active Quest, a free virtual challenge from December 1 to 31. Choose 25K to 200K and track your progress with HelloRun.';

const WRONG_RANGE = '**December 24, 2026** through **December 22, 2026**';
const RIGHT_RANGE = '**December 24, 2026** through **December 30, 2026**';

/** The series template's summary, which names November. */
const OLD_SUMMARY = /Join November Active Quest 2026,[\s\S]*?Your Distance\. Your Pace\. Your Quest\./;

/** Returns the corrected text fields. Throws rather than guess when the page has changed. */
function buildCorrectedText({ description, eventDetailsMarkdown }) {
  const markdown = String(eventDetailsMarkdown || '');
  if (!OLD_SUMMARY.test(markdown) || markdown.split(WRONG_RANGE).length !== 3) {
    throw new Error('The December page text is not what this refresh expects; check it by hand.');
  }
  if (!OLD_SUMMARY.test(String(description || ''))) {
    throw new Error('The December description is not what this refresh expects; check it by hand.');
  }
  return {
    tagline: TAGLINE,
    description: DESCRIPTION,
    seoTitle: SEO_TITLE,
    metaDescription: META_DESCRIPTION,
    eventDetailsMarkdown: markdown.replace(OLD_SUMMARY, DESCRIPTION).split(WRONG_RANGE).join(RIGHT_RANGE)
  };
}

function isDecemberActiveQuest2026(event) {
  return event?.seriesKey === 'active-quest' && Number(event.seriesYear) === 2026 &&
    Number(event.seriesMonth) === 12 && event.slug === SLUG;
}

module.exports = { SLUG, TAGLINE, DESCRIPTION, buildCorrectedText, isDecemberActiveQuest2026 };
