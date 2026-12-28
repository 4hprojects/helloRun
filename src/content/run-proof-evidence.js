'use strict';

const { renderContentBlocksToHtml } = require('../utils/blog-composer');

const EXAMPLE_PATH = '/images/blog/examples';

// Recreated examples with invented values. Never use participant proof here: it is private.
// Images come from src/scripts/generate-proof-examples.js.
const EVIDENCE = Object.freeze({
  uploadPreview: {
    url: `${EXAMPLE_PATH}/upload-preview-clear.webp`,
    alt: 'Recreated upload preview showing a readable run record with Replace and Remove buttons',
    caption: 'Recreated upload preview: check that the title, date, distance, and moving time are readable before you continue.'
  },
  completeActivity: {
    url: `${EXAMPLE_PATH}/clear-activity-detail.webp`,
    alt: 'Recreated activity detail keeping the title, date, distance, duration, and pace labels',
    caption: 'Recreated example. Keep this context: the labels show that 45:00 is moving time and 7:30 is pace per kilometre.',
    tone: 'accepted'
  },
  overcropped: {
    url: `${EXAMPLE_PATH}/overcropped-metrics-only.webp`,
    alt: 'Recreated overcropped version showing only distance, moving time, pace, and elevation',
    caption: 'Recreated example, cropped too far: the values are readable, but the title and date are gone.',
    tone: 'clarification'
  },
  dailyTotal: {
    url: `${EXAMPLE_PATH}/daily-total-summary.webp`,
    alt: 'Recreated daily summary showing 12000 steps and 8.40 kilometres without an individual activity duration',
    caption: 'Recreated example of a daily total: no single activity, type, or duration is shown.',
    tone: 'clarification'
  },
  reviewComparison: {
    url: `${EXAMPLE_PATH}/review-comparison-mismatch.webp`,
    alt: 'Recreated review comparison showing a submitted distance of 4.60 kilometres beside a detected distance of 6.40 kilometres',
    caption: 'Recreated comparison: 4.60 km was entered, but the screenshot shows 6.40 km. The duration matches.',
    tone: 'rejected'
  },
  wrongActivity: {
    url: `${EXAMPLE_PATH}/rejected-cycling-activity.webp`,
    alt: 'Recreated cycling record showing a ride of 25.00 kilometres',
    caption: 'Recreated example of the wrong activity: a 25.00 km ride submitted to an event that does not accept cycling.',
    tone: 'rejected'
  },
  duplicate: {
    url: `${EXAMPLE_PATH}/rejected-reused-activity.webp`,
    alt: 'Recreated run record of 5.50 kilometres marked as submitted in two entries',
    caption: 'Recreated example of a duplicate: the image is clear, but the same run was submitted twice.',
    tone: 'rejected'
  }
});

function buildEvidenceSection({ label, images, note }) {
  return renderContentBlocksToHtml([
    {
      type: 'imageGallery',
      content: {
        label,
        images: images.map((key) => {
          if (!EVIDENCE[key]) throw new Error(`Unknown run-proof evidence image: ${key}`);
          return EVIDENCE[key];
        })
      }
    },
    { type: 'textSection', content: { text: note } }
  ]);
}

/** Inserts each evidence section immediately before the named h2. */
function insertEvidence(contentHtml, sections) {
  return sections.reduce((html, section) => {
    const heading = `<h2>${section.beforeHeading}</h2>`;
    if (html.split(heading).length !== 2) {
      throw new Error(`Expected exactly one heading for run-proof evidence: ${section.beforeHeading}`);
    }
    return html.replace(heading, () => `${buildEvidenceSection(section)}\n\n${heading}`);
  }, String(contentHtml || ''));
}

module.exports = { EVIDENCE, insertEvidence };
