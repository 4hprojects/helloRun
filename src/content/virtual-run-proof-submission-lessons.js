'use strict';

const {
  normalizeContentBlocks,
  renderContentBlocksToHtml,
  getStructuredContentText
} = require('../utils/blog-composer');

const CANONICAL_SLUG = 'virtual-run-proof-submission-lessons';
const TARGET_PUBLICATION_AT = '2026-09-25T11:00:00.000Z';
const PUBLICATION_READY = true;
const MISSING_PUBLICATION_EVIDENCE = Object.freeze([]);

const ARTICLE = Object.freeze({
  slug: CANONICAL_SLUG,
  title: 'What We Learned From Reviewing Virtual Run Proof Submissions',
  excerpt: 'A first-party look at what HelloRun reviewers inspect, what real submissions taught us, and how participants can submit clearer virtual-run proof.',
  category: 'Virtual Run Guide',
  tags: Object.freeze([
    'virtual run proof',
    'proof review',
    'run screenshots',
    'activity verification',
    'participant guide',
    'hellorun'
  ]),
  seoTitle: 'Lessons From Reviewing Virtual Run Proof | HelloRun',
  seoDescription: 'See what HelloRun learned from 588 real accumulated-activity proof submissions, with recreated accepted, clarification, and rejected examples.',
  coverImageAlt: 'Editorial illustration of a HelloRun reviewer comparing anonymous virtual-run activity proof cards'
});

// Recreated examples with invented values. See src/scripts/generate-proof-examples.js.
const EVIDENCE_IMAGES = Object.freeze({
  accepted: '/images/blog/examples/accepted-matching-metrics.webp',
  clarification: '/images/blog/examples/clarification-date-before-start.webp',
  rejected: '/images/blog/examples/rejected-distance-mismatch.webp',
  acceptedDateMetrics: '/images/blog/examples/accepted-date-visible.webp',
  acceptedWalkMetrics: '/images/blog/examples/accepted-walk-with-steps.webp',
  rejectedUnclear: '/images/blog/examples/rejected-unclear-image.webp',
  rejectedWrongActivity: '/images/blog/examples/rejected-cycling-activity.webp',
  rejectedDuplicate: '/images/blog/examples/rejected-reused-activity.webp',
  rejectedIdentity: '/images/blog/examples/rejected-no-identity.webp',
  rejectedIncomplete: '/images/blog/examples/rejected-daily-summary.webp',
  rejectedDuration: '/images/blog/examples/rejected-duration-mismatch.webp',
  reviewComparison: '/images/blog/examples/review-comparison-mismatch.webp'
});

const CONTENT_BLOCKS = Object.freeze([
  { type: 'textSection', content: { text: 'A virtual-run screenshot is small, but the decision behind it is not. A reviewer has to connect the image to the submitted activity, the participant, and the event rules. We reviewed HelloRun\'s own submission records to see which details made that work straightforward and which details required a closer look.' } },
  { type: 'textSection', content: { text: 'The totals in this article come from a read-only database snapshot taken on September 24, 2026 at 00:56 UTC. The set contains 588 accumulated-activity submissions received from June 2 through September 24, 2026. We excluded smoke-test records and events marked as test data. The set contained 524 approved submissions, 44 rejected submissions, 16 still submitted, and four needing clarification. These figures describe that snapshot only; they are not a claim about every virtual run or every future HelloRun event.' } },
  { type: 'textSection', content: { text: 'Activity proof is private, so this article does not show or describe any participant\'s submission. Every example image is recreated with invented values and labelled as a recreated example. The examples illustrate the kinds of issues reviewers check; only the totals come from real records.' } },

  { type: 'heading', content: { text: 'What reviewers actually inspect' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'The first question is whether the proof clearly describes the same activity entered in the form. Reviewers compare the visible distance and duration with the submitted values. When available, they also check the activity date, activity type, source app or device, and participant identity. They then compare those details with the event window and the event\'s accepted-proof rules.' } },
  { type: 'textSection', content: { text: 'No single field answers every question. A distance without a unit can be misread. A duration without a label may be moving time, elapsed time, or pace. A map can show that an activity was recorded while also exposing a home or workplace that the reviewer does not need. Good review therefore depends on the smallest complete set of relevant details, not on collecting the most personal information possible. Event-specific rules remain decisive: a clear walk can be valid for one challenge and unsupported in another.' } },
  { type: 'bulletList', content: { items: [
    'Distance: the number and unit must be readable and consistent with the submitted distance.',
    'Duration: elapsed or moving time must be visible enough to compare with the entered value.',
    'Activity date: the activity must fall inside the event window unless an authorized exception applies.',
    'Activity type: a run, walk, hike, trail run, treadmill session, or other activity must be allowed by that event.',
    'Identity and source: the proof should provide enough context to connect the activity to the participant and its tracking source.',
    'Originality and reuse: reviewers may need to determine whether the same activity or screenshot has already been used where reuse is prohibited.',
    'Overall clarity: cropping, overlays, dark screens, missing units, or missing panels can make otherwise legitimate evidence impossible to confirm.'
  ] } },
  { type: 'textSection', content: { text: 'Automated reading helps surface these details, but it does not replace the decision. In this snapshot, 51 approved accumulated submissions carried at least one OCR mismatch flag. Another 197 approvals had no detected name, while 58 had an OCR name marked as mismatched. That does not mean those warnings were wrong or irrelevant. It means a signal can result from cropping, typography, app layout, or imperfect text recognition, and the authorized reviewer still has to inspect the evidence in context.' } },

  { type: 'heading', content: { text: 'Pattern 1: matching visible metrics make review simpler' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'The clearest submissions put the important values in one readable view. In the recreated example below, the activity shows 4.20 km and a moving time of 50:24, and the runner entered the same two values. The date falls inside the event window and the activity type is allowed. A reviewer has nothing to reconcile.' } },
  { type: 'image', content: {
    url: EVIDENCE_IMAGES.accepted,
    alt: 'Recreated walk record showing 4.20 kilometres and a moving time of 50 minutes 24 seconds',
    caption: 'Recreated example: the title, date, distance, and moving time are readable in one view.',
    tone: 'accepted'
  } },
  { type: 'heading', content: { text: 'Accepted example: what it showed and why it passed' }, metadata: { level: 3 } },
  { type: 'textSection', content: { text: 'This record would pass because the image and the submitted values agree on 4.20 km and 50:24, the activity date is visible, and the activity type fits the event. A participant can make this kind of review easier by keeping the distance, unit, duration, date, activity type, source, and permitted identity context in a single uncropped original.' } },

  { type: 'heading', content: { text: 'Pattern 2: readable proof can still need clarification' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'Proof quality and event eligibility are separate questions. The recreated example below is easy to read: 3.50 km in 28:00, matching what the runner entered. The problem is timing. The activity is dated October 3, while the example event starts on October 10.' } },
  { type: 'image', content: {
    url: EVIDENCE_IMAGES.clarification,
    alt: 'Recreated run record dated 3 October showing 3.50 kilometres and a moving time of 28 minutes',
    caption: 'Recreated example: the metrics are readable, but the activity date is before the event start.',
    tone: 'clarification'
  } },
  { type: 'heading', content: { text: 'Clarification example: why the reviewer paused' }, metadata: { level: 3 } },
  { type: 'textSection', content: { text: 'A reviewer should not treat a clear screenshot as automatically valid. An early activity might be a simple mistake, or the event schedule may have changed after it was announced. Asking for clarification leaves room to check the schedule before making a final decision. The participant can avoid the delay by checking the current event window immediately before uploading and, when an announced schedule change creates ambiguity, including the relevant organizer instruction through the approved support path.' } },

  { type: 'heading', content: { text: 'Pattern 3: the entered values must describe the screenshot' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'A proof image cannot validate a different set of numbers. In the recreated example, the screenshot shows 6.40 km in 48:00, but the runner entered 4.60 km. Two digits were swapped while typing. The duration matches, but the distance does not, so the entry cannot be approved as submitted.' } },
  { type: 'image', content: {
    url: EVIDENCE_IMAGES.rejected,
    alt: 'Recreated run record showing 6.40 kilometres and a moving time of 48 minutes',
    caption: 'Recreated example: the screenshot shows 6.40 km, but the submitted record says 4.60 km.',
    tone: 'rejected'
  } },
  { type: 'heading', content: { text: 'Rejected example: why the mismatch mattered' }, metadata: { level: 3 } },
  { type: 'textSection', content: { text: 'A mismatch does not prove bad intent. It means the reviewer cannot tell which value is correct from the entry alone. The practical fix is to choose the correct activity, copy the visible values exactly, preserve the relevant header and metric panels, and submit a different original record if the selected image belongs to another activity.' } },

  { type: 'heading', content: { text: 'How the OCR comparison appears during review' }, metadata: { level: 3 } },
  { type: 'textSection', content: { text: 'The HelloRun submission review places the proof beside a “Submitted versus detected” comparison. The simplified illustration below uses the same recreated entry: the runner submitted 4.60 km, while the image shows 6.40 km. The duration matches at 48:00, and that match stays visible beside the distance warning. Fields that were not detected are marked for a manual check. This makes uncertainty explicit and leaves the final decision with the reviewer.' } },
  { type: 'image', content: {
    url: EVIDENCE_IMAGES.reviewComparison,
    alt: 'Recreated review comparison showing a submitted distance of 4.60 kilometres beside a detected distance of 6.40 kilometres',
    caption: 'Recreated illustration of the comparison: the distance conflicts, the duration matches, and two fields need a manual check.',
    tone: 'rejected'
  } },

  { type: 'heading', content: { text: 'Other patterns in the review records' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'The 44 rejected records in the snapshot did not share one cause. Nine used the structured code “unclear proof,” nine “unverifiable proof,” five “metrics mismatch,” four “wrong activity,” three “duplicate activity,” two “identity mismatch,” and one “incomplete metrics.” Five used “other,” and six older records had no structured rejection code. That variety is why a generic instruction to “upload a screenshot” is not enough.' } },
  { type: 'textSection', content: { text: 'We also found that a warning is not the same as a verdict. Of 151 accumulated submissions initially assigned the review reason “suspicious activity,” 113 were ultimately approved, 27 rejected, and 11 remained submitted or in clarification at the snapshot time. Review should test what the signal means, not assume intent. Clear participant-facing reasons are especially important when the evidence is genuine but incomplete or the form values were entered incorrectly.' } },

  { type: 'heading', content: { text: 'More accepted and rejected proof examples' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'These recreated examples show why visual clarity is necessary but not sufficient. The accepted examples put the date and activity title beside values that match the submitted record. The rejected examples illustrate common rejection categories: an unreadable image, the wrong activity type, reused activity, missing identity context, an incomplete daily summary, and a duration conflict. All names, dates, and values are invented or left out.' } },
  { type: 'heading', content: { text: 'Accepted proof gallery' }, metadata: { level: 3 } },
  { type: 'imageGallery', content: {
    label: 'Recreated accepted virtual-run proof examples',
    tone: 'accepted',
    images: [
      {
        url: EVIDENCE_IMAGES.acceptedDateMetrics,
        alt: 'Recreated run record dated 7 October showing 5.00 kilometres in 35 minutes',
        caption: 'Recreated example: the date, 5.00 km distance, and 35:00 duration are all visible and match the submitted record.'
      },
      {
        url: EVIDENCE_IMAGES.acceptedWalkMetrics,
        alt: 'Recreated walk record showing 3.00 kilometres, 4100 steps, and 39 minutes',
        caption: 'Recreated example: 3.00 km and 39:00 match the submitted walk, and the step count adds useful context.'
      }
    ]
  } },
  { type: 'heading', content: { text: 'Rejected proof gallery' }, metadata: { level: 3 } },
  { type: 'imageGallery', content: {
    label: 'Recreated rejected virtual-run proof examples',
    tone: 'rejected',
    images: [
      {
        url: EVIDENCE_IMAGES.rejectedUnclear,
        alt: 'Recreated activity record too blurred to read the distance or duration',
        caption: 'Recreated example of unclear proof: the image is too blurred to confirm the distance, duration, or date.'
      },
      {
        url: EVIDENCE_IMAGES.rejectedWrongActivity,
        alt: 'Recreated cycling record showing a ride of 25.00 kilometres',
        caption: 'Recreated example of the wrong activity: this is a 25.00 km ride submitted to an event that accepts only running and walking.'
      },
      {
        url: EVIDENCE_IMAGES.rejectedDuplicate,
        alt: 'Recreated run record of 5.50 kilometres marked as submitted in two entries',
        caption: 'Recreated example of a duplicate: the record is clear, but the same run was submitted twice. Visual clarity does not show that an activity is unused.'
      },
      {
        url: EVIDENCE_IMAGES.rejectedIdentity,
        alt: 'Recreated activity table row showing 7.00 kilometres in 56 minutes with no account shown',
        caption: 'Recreated example of missing identity: the values are visible, but nothing connects the record to the person who submitted it.'
      },
      {
        url: EVIDENCE_IMAGES.rejectedIncomplete,
        alt: 'Recreated daily summary showing 8000 steps and 5.60 kilometres without an activity duration',
        caption: 'Recreated example of incomplete metrics: a daily total shows steps and distance, but not one activity with its type and duration.'
      },
      {
        url: EVIDENCE_IMAGES.rejectedDuration,
        alt: 'Recreated run record showing 8.00 kilometres in one hour',
        caption: 'Recreated example of a duration conflict: the record shows 1:00:00, but the runner entered 50:00.'
      }
    ]
  } },

  { type: 'heading', content: { text: 'What HelloRun already does today' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'Several safeguards are already present in the current HelloRun workflow. Uploaded screenshots can be compared by stored proof hash to block reuse by the same runner. Connected Strava activities remain private and cannot create submissions. OCR stores extracted metrics and review signals, while the final status remains submitted, approved, rejected, or—on accumulated activities—needs clarification. Reviewers can record structured rejection codes, notes, and organizer corrections.' } },
  { type: 'textSection', content: { text: 'The records also show why those layers matter: twelve of the thirteen submissions with organizer correction history were approved at the time of the snapshot. A correction trail lets an authorized organizer repair a value without erasing what changed. These are confirmed current capabilities. We are not claiming that every capability was introduced because of this particular dataset, because the records do not establish that historical causal link.' } },

  { type: 'heading', content: { text: 'Possible improvements we are still evaluating' }, metadata: { level: 2 } },
  { type: 'textSection', content: { text: 'Future improvements should remain proposals until they are designed, tested, and released. Useful candidates include a clearer pre-upload checklist, stronger warnings when entered metrics differ from extracted metrics, more visible event-window reminders, and an explanation of which proof details are missing before submission. Another candidate is a privacy-aware preview that helps participants notice when a screenshot exposes more route information than the organizer needs.' } },
  { type: 'textSection', content: { text: 'We should also continue improving reason categories and review reporting. Structured categories make repeated friction visible, but they must leave room for case-specific notes and appeals. Any automation should keep uncertainty visible and preserve human review for ambiguous cases.' } },

  { type: 'heading', content: { text: 'A concise participant checklist' }, metadata: { level: 2 } },
  { type: 'bulletList', content: { items: [
    'Read the event page and confirm its current activity window and accepted activity types.',
    'Use the original activity record rather than an edited summary assembled from several screens.',
    'Keep distance, unit, duration, date, activity type, and source readable.',
    'Enter the same distance and duration shown in the proof.',
    'Include only the identity context the event requires, and avoid exposing unnecessary route details.',
    'Check that the activity has not already been used where the event prohibits reuse.',
    'Review OCR-filled values before confirming; automated extraction can be wrong.',
    'If asked for clarification, answer the recorded issue instead of uploading the same incomplete image again.'
  ] } },
  { type: 'textSection', content: { text: 'For step-by-step help, use the [proof-submission walkthrough](/blog/how-to-submit-run-proof-correctly-hellorun), compare your evidence with the [valid-proof guide](/blog/what-counts-as-valid-run-proof), or review the participant flow on [How HelloRun works](/how-it-works). Organizers can use the [fair proof-review checklist](/blog/fair-and-consistent-run-proof-review-checklist-for-organizers) to make decisions more consistent.' } },

  { type: 'heading', content: { text: 'Final takeaway' }, metadata: { level: 2 } },
  { type: 'closing', content: { text: 'The strongest proof is not the screenshot with the most information. It is the original, readable record that matches the submitted values, falls within the event rules, connects to the right participant, and exposes no more private information than the review actually requires.' } }
]);

const REQUIRED_HEADINGS = Object.freeze([
  'What reviewers actually inspect',
  'Pattern 1: matching visible metrics make review simpler',
  'Accepted example: what it showed and why it passed',
  'Pattern 2: readable proof can still need clarification',
  'Clarification example: why the reviewer paused',
  'Pattern 3: the entered values must describe the screenshot',
  'Rejected example: why the mismatch mattered',
  'How the OCR comparison appears during review',
  'Other patterns in the review records',
  'What HelloRun already does today',
  'Possible improvements we are still evaluating',
  'A concise participant checklist',
  'Final takeaway'
]);

const REQUIRED_LINKS = Object.freeze([
  'href="/blog/how-to-submit-run-proof-correctly-hellorun"',
  'href="/blog/what-counts-as-valid-run-proof"',
  'href="/blog/fair-and-consistent-run-proof-review-checklist-for-organizers"',
  'href="/how-it-works"'
]);

function buildArticlePayload({ coverImageUrl } = {}) {
  const contentBlocks = normalizeContentBlocks(CONTENT_BLOCKS);
  const contentHtml = renderContentBlocksToHtml(contentBlocks).trim();
  const contentText = getStructuredContentText(contentBlocks);
  const wordCount = contentText.split(/\s+/).filter(Boolean).length;
  const payload = {
    ...ARTICLE,
    tags: [...ARTICLE.tags],
    contentBlocks,
    contentHtml,
    contentText,
    contentRaw: contentText,
    readingTime: Math.ceil(wordCount / 180),
    ogImageUrl: String(coverImageUrl || '').trim(),
    coverImageAlt: ARTICLE.coverImageAlt
  };
  validateArticlePayload(payload);
  return payload;
}

function validateArticlePayload(payload) {
  const errors = [];
  const wordCount = String(payload.contentText || '').split(/\s+/).filter(Boolean).length;
  if (wordCount < 1500 || wordCount > 2200) errors.push('article must contain 1500-2200 substantive words');
  if (!payload.ogImageUrl) errors.push('cover artwork is required');
  if (payload.category !== 'Virtual Run Guide') errors.push('category must be Virtual Run Guide');
  if (!Array.isArray(payload.tags) || payload.tags.length < 5 || payload.tags.length > 8) errors.push('tags must contain 5-8 entries');
  if (payload.contentRaw !== payload.contentText) errors.push('contentRaw must match contentText');
  if (!Array.isArray(payload.contentBlocks) || payload.contentBlocks.length === 0) errors.push('structured content blocks are required');
  for (const heading of REQUIRED_HEADINGS) {
    if (!payload.contentHtml.includes(`>${heading}</h`)) errors.push(`missing heading: ${heading}`);
  }
  for (const link of REQUIRED_LINKS) {
    if (!payload.contentHtml.includes(link)) errors.push(`missing link: ${link}`);
  }
  for (const imageUrl of Object.values(EVIDENCE_IMAGES)) {
    if (!payload.contentHtml.includes(`src="${imageUrl}"`)) errors.push(`missing evidence image: ${imageUrl}`);
  }
  if (/NEEDS HELLO RUN DATA|\[NEEDS/i.test(payload.contentHtml)) errors.push('unresolved placeholder marker');
  if (errors.length) throw new Error(`Invalid proof-submission lessons payload: ${errors.join('; ')}`);
  return true;
}

module.exports = {
  ARTICLE,
  CANONICAL_SLUG,
  CONTENT_BLOCKS,
  EVIDENCE_IMAGES,
  MISSING_PUBLICATION_EVIDENCE,
  PUBLICATION_READY,
  REQUIRED_HEADINGS,
  REQUIRED_LINKS,
  TARGET_PUBLICATION_AT,
  buildArticlePayload,
  validateArticlePayload
};
