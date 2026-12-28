'use strict';

const { renderContentBlocksToHtml } = require('../utils/blog-composer');

const EVIDENCE_PATH = '/images/blog/evidence';

// Anonymized proof images. Captions repeat facts already recorded in
// virtual-run-proof-submission-lessons and common-gps-screenshot-problems-virtual-run.
const EVIDENCE = Object.freeze({
  uploadPreview: {
    url: `${EVIDENCE_PATH}/run-proof-upload-preview-clear-screenshot.webp`,
    alt: 'HelloRun activity screenshot preview with Replace and Remove buttons below a readable run record',
    caption: 'The HelloRun upload preview: check that the title, distance, and moving time are readable before you continue.'
  },
  completeActivity: {
    url: `${EVIDENCE_PATH}/clear-proof-date-distance-duration-pace.webp`,
    alt: 'Privacy-safe activity detail retaining the activity date, title, distance, duration, and pace labels',
    caption: 'Keep this context: the labels show that 44:23 is moving time and 8:36 is pace per kilometre.',
    tone: 'accepted'
  },
  overcropped: {
    url: `${EVIDENCE_PATH}/overcropped-proof-metrics-only.webp`,
    alt: 'Deliberately overcropped demonstration showing only distance, elevation, moving time, and pace',
    caption: 'Demonstration crop of the same activity: the values remain readable, but the title and date have disappeared.',
    tone: 'clarification'
  },
  dailyTotal: {
    url: `${EVIDENCE_PATH}/problem-proof-daily-total-14-44km.webp`,
    alt: 'Daily fitness summary showing 20963 steps, 14.44 kilometres, and September 4 without an individual activity duration',
    caption: 'Daily total: the numbers are sharp, but this screen does not show the duration or type of one recorded activity.',
    tone: 'clarification'
  },
  reviewComparison: {
    url: `${EVIDENCE_PATH}/submission-review-ocr-comparison-mismatch.webp`,
    alt: 'HelloRun submission review comparison showing submitted distance of 0.90 kilometres beside OCR-detected distance of 2.84 kilometres',
    caption: 'What a reviewer sees: 0.90 km was entered, but the screenshot shows 2.84 km. The duration matched.',
    tone: 'rejected'
  },
  wrongActivity: {
    url: `${EVIDENCE_PATH}/rejected-proof-cycling-wrong-activity.webp`,
    alt: 'Rejected cycling proof crop showing a ride of 36.40 kilometres',
    caption: 'Rejected as the wrong activity: this is a 36.40 km ride, and the event did not accept cycling.',
    tone: 'rejected'
  },
  duplicate: {
    url: `${EVIDENCE_PATH}/rejected-proof-duplicate-activity.webp`,
    alt: 'Rejected duplicate activity proof crop showing 5.02 kilometres and 44 minutes 50 seconds',
    caption: 'Rejected as a duplicate: the image is clear, but the activity had already been submitted.',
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
