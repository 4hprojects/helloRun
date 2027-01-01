const express = require('express');
const logger = require('../utils/logger');
const fs = require('fs/promises');
const router = express.Router();
const pageController = require('../controllers/page.controller');
const blogInteractionController = require('../controllers/blog-interaction.controller');
const PrivacyPolicy = require('../models/PrivacyPolicy');
const User = require('../models/User');
const { requireAuth, requireRunnerWorkspace } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const uploadService = require('../services/upload.service');
const { isActivityFileImportEnabled } = require('../services/ocr/ocr-config');
const raceBibController = require('../controllers/raceBib.controller');
const { listPolicyDocuments } = require('../services/policy-registry.service');
const { markdownToHtml } = require('../utils/markdown');
const { sanitizeHtml } = require('../utils/sanitize');
const { buildPublicPolicyPresentation } = require('../services/public-policy-presentation.service');
const { getClientIpKey } = require('../utils/client-ip');
const {
  ALLOWED_KEYS: EMAIL_UNSUBSCRIBE_KEYS,
  verifyEmailUnsubscribeToken
} = require('../utils/email-unsubscribe-token');
const {
  COOKIE_NAME,
  cookieOptions,
  normalizePreferences,
  serializePreferences
} = require('../services/cookie-preference.service');

const paymentProofUploadLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
  message: 'Too many payment receipt submissions. Please wait a few minutes and try again.'
});
const shareImageLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 120,
  message: 'Too many share image requests. Please wait a few minutes and try again.',
  keyFn: (req) => `share-image|${getClientIpKey(req)}`
});
const contactOrganiserLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  message: 'You have reached the hourly message limit for this event. Please wait up to one hour before contacting this organiser again.',
  keyFn: (req) => `contact-organiser|${req.session?.userId || getClientIpKey(req)}|${req.params.slug || ''}`
});
const resultSubmissionLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
  message: 'Too many result submissions. Please wait a few minutes and try again.',
  keyFn: (req) => `result-submission|${req.session?.userId || getClientIpKey(req)}`
});
// Previewing saves nothing, and a runner may try several files before submitting one.
const activityFilePreviewLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many activity files. Please wait a few minutes and try again.',
  keyFn: (req) => `activity-file-preview|${req.session?.userId || getClientIpKey(req)}`
});
function requireActivityFileImport(req, res, next) {
  if (isActivityFileImportEnabled()) return next();
  return res.status(404).json({ success: false, message: 'Activity file import is not available.' });
}
// Claiming moves a registration between owners, so it is worth bounding.
const claimLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 20,
  message: 'Too many claim attempts. Please wait a few minutes and try again.'
});
const registrationDetailsLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many registration updates. Please wait a few minutes and try again.'
});
const quickProfileUpdateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many profile updates. Please wait a few minutes and try again.'
});

router.get('/', pageController.getHome);
router.post('/cookie-preferences', requireCsrfProtection, (req, res) => {
  const preferences = normalizePreferences(req.body || {});
  const serialized = serializePreferences(preferences, process.env.SESSION_SECRET);
  res.cookie(COOKIE_NAME, serialized, cookieOptions(process.env.NODE_ENV === 'production'));

  const acceptsJson = req.get('accept')?.includes('application/json') || req.xhr;
  if (acceptsJson) return res.json({ ok: true, preferences, reload: true });

  const requestedReturn = String(req.body?.returnTo || '').trim();
  const returnTo = requestedReturn.startsWith('/') && !requestedReturn.startsWith('//') && !/[\r\n]/.test(requestedReturn)
    ? requestedReturn
    : '/cookie-policy#cookie-choices';
  return res.redirect(returnTo);
});
router.get('/unsubscribe', async (req, res) => {
  try {
    const signed = req.query.token
      ? verifyEmailUnsubscribeToken(req.query.token, process.env.SESSION_SECRET)
      : null;
    if (req.query.token && !signed) {
      return res.status(400).render('pages/unsubscribe-result', {
        title: 'Unsubscribe link expired',
        heading: 'This unsubscribe link is invalid or expired',
        message: 'Sign in to update your email preferences from your runner profile.',
        success: false
      });
    }

    if (!signed && (!req.session || !req.session.userId)) {
      if (req.session) req.session.returnTo = req.originalUrl;
      return res.redirect('/login');
    }

    const key = signed?.key || String(req.query.key || '').trim();
    const userId = signed?.userId || req.session.userId;
    if (!EMAIL_UNSUBSCRIBE_KEYS.has(key)) {
      return res.redirect('/runner/profile?section=notifications&type=error&msg=Unknown+email+preference.');
    }

    const result = await User.updateOne(
      { _id: userId },
      { $addToSet: { 'notificationPreferences.emailOptOut': key } }
    );
    if (!result.matchedCount) {
      return res.status(404).render('pages/unsubscribe-result', {
        title: 'Account not found',
        heading: 'We could not update that preference',
        message: 'The account for this unsubscribe link is no longer available.',
        success: false
      });
    }

    if (signed) {
      return res.render('pages/unsubscribe-result', {
        title: 'Email preference updated',
        heading: 'You are unsubscribed',
        message: 'HelloRun will no longer send this category of email to your account. You can opt back in from notification settings after signing in.',
        success: true
      });
    }

    const user = await User.findById(userId).select('role').lean();
    if (user?.role !== 'runner') {
      return res.redirect('/');
    }

    return res.redirect('/runner/profile?section=notifications&type=success&msg=Email+preference+updated.');
  } catch (error) {
    logger.error('Unsubscribe preference update failed:', error);
    return res.redirect('/runner/profile?section=notifications&type=error&msg=Unable+to+update+email+preference.');
  }
});

router.get('/active-quest', pageController.getActiveQuestLanding);
router.get('/active-quest/:year', pageController.getActiveQuestYear);
router.get('/events', pageController.getEvents);
router.get('/my-registrations', requireAuth, requireRunnerWorkspace, pageController.getMyRegistrations);
router.get('/my-registrations/claim', requireAuth, requireRunnerWorkspace, pageController.getClaimRegistrations);
router.post('/my-registrations/claim/:registrationId', requireAuth, requireRunnerWorkspace, requireCsrfProtection, claimLimiter, pageController.postClaimRegistration);
router.get('/my-registrations/:registrationId/race-pass', requireAuth, requireRunnerWorkspace, pageController.getRacePass);
router.get('/my-registrations/:registrationId/bib', requireAuth, requireRunnerWorkspace, raceBibController.getRunnerBib);
router.get('/my-registrations/:registrationId/bib.:format(png|pdf)', requireAuth, requireRunnerWorkspace, raceBibController.getRunnerBibFile);
router.get('/my-registrations/:registrationId/bib-share.png', requireAuth, requireRunnerWorkspace, raceBibController.getRunnerBibShare);
router.post('/my-registrations/:registrationId/bib/preferences', requireAuth, requireRunnerWorkspace, requireCsrfProtection, raceBibController.postRunnerPreference);
router.post('/my-registrations/:registrationId/details', requireAuth, requireRunnerWorkspace, requireCsrfProtection, registrationDetailsLimiter, pageController.postRegistrationDetails);
router.get('/events/:slug/register', requireAuth, requireRunnerWorkspace, pageController.getEventRegistrationForm);
router.post('/events/:slug/register', requireAuth, requireRunnerWorkspace, requireCsrfProtection, pageController.postEventRegistration);
router.get('/events/:slug/leaderboard', pageController.getEventLeaderboardPage);
router.get('/events/:slug/leaderboard/data', pageController.getEventLeaderboardData);
router.get('/events/:slug/leaderboard/my-standing', pageController.getEventLeaderboardMyStanding);
router.post('/profile/quick-update', requireAuth, requireRunnerWorkspace, requireCsrfProtection, quickProfileUpdateLimiter, pageController.postQuickProfileUpdate);
router.post(
  '/my-registrations/:registrationId/payment-proof',
  requireAuth,
  requireRunnerWorkspace,
  paymentProofUploadLimiter,
  uploadService.uploadPaymentProof,
  requireCsrfProtection,
  pageController.postUploadPaymentProof
);
router.post(
  '/runner/submissions/activity-file/preview',
  requireActivityFileImport,
  requireAuth,
  requireRunnerWorkspace,
  activityFilePreviewLimiter,
  uploadService.uploadActivityFilePreview,
  requireCsrfProtection,
  pageController.postActivityFilePreview
);
router.post(
  '/my-registrations/:registrationId/submit-result',
  requireAuth,
  requireRunnerWorkspace,
  resultSubmissionLimiter,
  uploadService.uploadResultProof,
  requireCsrfProtection,
  pageController.postSubmitResult
);
router.post(
  '/my-registrations/:registrationId/resubmit-result',
  requireAuth,
  requireRunnerWorkspace,
  resultSubmissionLimiter,
  uploadService.uploadResultProof,
  requireCsrfProtection,
  pageController.postResubmitResult
);
router.post(
  '/runner/submissions/:submissionId/edit-metadata',
  requireAuth,
  requireRunnerWorkspace,
  resultSubmissionLimiter,
  requireCsrfProtection,
  pageController.postEditSubmissionMetadata
);
router.post(
  '/runner/submissions/:submissionId/edit-suggestions/:suggestionId/respond',
  requireAuth,
  requireRunnerWorkspace,
  resultSubmissionLimiter,
  requireCsrfProtection,
  pageController.postRespondToEditSuggestion
);
router.post(
  '/runner/submissions/:submissionId/respond-clarification',
  requireAuth,
  requireRunnerWorkspace,
  resultSubmissionLimiter,
  requireCsrfProtection,
  pageController.postRespondToSubmissionClarification
);
router.get('/my-submissions/:submissionId/certificate', requireAuth, requireRunnerWorkspace, pageController.getSubmissionCertificateDownload);
router.get('/runners/:userId/badges/share-image.svg', pageController.getPublicRunnerBadgeCollectionShareImage);
router.get('/runners/:userId/badges/share-image.jpg', shareImageLimiter, pageController.getBadgeCollectionShareImage);
router.get('/runners/:userId/share-image.jpg', shareImageLimiter, pageController.getRunnerProfileShareImage);
router.get('/runners/:userId/badges', pageController.getPublicRunnerBadgeCollection);
router.get('/runners/:userId', pageController.getPublicRunnerProfile);
router.get('/badges/:userBadgeId/share-image.svg', pageController.getPublicBadgeShareImage);
router.get('/badges/:userBadgeId/share-image.jpg', shareImageLimiter, pageController.getBadgeShareImage);
router.get('/badges/:userBadgeId/open-badge.json', pageController.getPublicOpenBadgeMetadata);
router.get('/badges/:userBadgeId/verify', pageController.getPublicBadgeVerification);
router.get('/badges/:userBadgeId', pageController.getPublicBadgePage);
router.get('/events/:slug/badges', pageController.getEventBadges);
router.post('/events/:slug/contact-organiser', requireAuth, requireCsrfProtection, contactOrganiserLimiter, pageController.postContactOrganiser);
router.get('/events/share-image.jpg', shareImageLimiter, pageController.getEventsListShareImage);
router.get('/events/:slug/share-image.jpg', shareImageLimiter, pageController.getEventShareImage);
router.get('/events/:slug', pageController.getEventDetails);
router.get('/sitemap.xml', pageController.getSitemapXml);


// Blog public routes
router.get('/blog', pageController.getBlogList);
router.get('/blog/authors/:authorSlug', pageController.getBlogAuthorPage);
router.get('/blog/category/:categorySlug', pageController.getBlogCategoryPage);
router.get('/blog/tag/:tagSlug', pageController.getBlogTagPage);
router.get('/blog/:slug/share-image.jpg', shareImageLimiter, pageController.getBlogShareImage);
router.get('/blog/:slug/og-image.jpg', shareImageLimiter, pageController.getBlogLinkImage);
// These hubs have no public page yet. Keep them before /blog/:slug, which would 404.
router.get(['/blog/guides', '/blog/top-writers', '/blog/trending'], (_req, res) => res.redirect('/blog'));
router.get('/blog/:slug', pageController.getBlogPost);

const commentLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many comments. Please wait a few minutes and try again.'
});
const commentEditLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many comment edits. Please wait a few minutes and try again.',
  keyFn: (req) => `blog-comment-edit|${req.session?.userId || getClientIpKey(req)}`
});
const commentRevisionRedactionLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many revision redactions. Please wait before trying again.',
  keyFn: (req) => `blog-comment-redaction|${req.session?.userId || getClientIpKey(req)}`
});
const likeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 30,
  message: 'Too many like requests. Please slow down.'
});

router.get('/blog/:slug/comments', blogInteractionController.listComments);
router.get('/blog/:slug/comments/:commentId/replies', blogInteractionController.listCommentReplies);
router.get('/blog/:slug/comments/:commentId/history', blogInteractionController.getCommentHistory);
router.post('/blog/:slug/comments', requireAuth, commentLimiter, requireCsrfProtection, blogInteractionController.createComment);
router.patch('/blog/:slug/comments/:commentId', requireAuth, commentEditLimiter, requireCsrfProtection, blogInteractionController.editComment);
router.delete('/blog/:slug/comments/:commentId', requireAuth, requireCsrfProtection, blogInteractionController.deleteComment);
router.post('/blog/:slug/comments/:commentId/history/:revisionId/redact', requireAuth, commentRevisionRedactionLimiter, requireCsrfProtection, blogInteractionController.redactCommentRevision);
router.post('/blog/:slug/like', requireAuth, likeLimiter, requireCsrfProtection, blogInteractionController.toggleLike);
router.post('/blog/:slug/report', requireAuth, requireCsrfProtection, blogInteractionController.reportPost);
router.post('/blog/:slug/comments/:commentId/report', requireAuth, requireCsrfProtection, blogInteractionController.reportComment);

router.get('/about', pageController.getAbout);

router.get('/how-it-works', pageController.getHowItWorks);

router.get('/contact', pageController.getContact);

router.get('/faq', pageController.getFaq);

router.get('/support', pageController.getSupport);

const PUBLIC_POLICY_ALLOWED_TAGS = ['h1', 'h2', 'h3', 'h4', 'p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'a', 'code', 'pre', 'hr'];
const PUBLIC_POLICY_ALLOWED_ATTRIBUTES = {
  a: ['href', 'rel', 'target']
};

function buildPublicPolicyHtml(markdown) {
  return sanitizeHtml(markdownToHtml(markdown || ''), {
    allowedTags: PUBLIC_POLICY_ALLOWED_TAGS,
    allowedAttributes: PUBLIC_POLICY_ALLOWED_ATTRIBUTES
  });
}

function createPolicyPageRenderer(policyDocument) {
  return async (req, res) => {
    let policyHtml = '';
    let policyLoadedFromFile = false;
    let policyMeta = null;

    try {
      const currentPolicy = await PrivacyPolicy.findOne({
        slug: policyDocument.slug,
        status: 'published',
        isCurrent: true
      })
        .select('contentHtml contentMarkdown versionNumber effectiveDate updatedAt summaryOfChanges')
        .lean();

      if (currentPolicy) {
        policyHtml = currentPolicy.contentHtml || buildPublicPolicyHtml(currentPolicy.contentMarkdown || '');
        policyMeta = {
          versionNumber: currentPolicy.versionNumber || '',
          effectiveDate: currentPolicy.effectiveDate || null,
          updatedAt: currentPolicy.updatedAt || null,
          summaryOfChanges: currentPolicy.summaryOfChanges || ''
        };
      }
    } catch (error) {
      logger.error(`${policyDocument.title} DB load error:`, error);
    }

    if (!policyHtml) {
      try {
        const fallbackMarkdown = await fs.readFile(policyDocument.fallbackFile, 'utf8');
        policyHtml = buildPublicPolicyHtml(fallbackMarkdown);
        policyLoadedFromFile = true;
        policyMeta = {
          versionNumber: policyDocument.fallbackVersion || '',
          effectiveDate: policyDocument.fallbackEffectiveDate || null,
          updatedAt: policyDocument.fallbackEffectiveDate || null
        };
      } catch (error) {
        if (error.code !== 'ENOENT') {
          logger.error(`${policyDocument.title} fallback load error:`, error);
        }
      }
    }

    const policyPresentation = buildPublicPolicyPresentation({ policyDocument, policyHtml, policyMeta });
    policyHtml = policyPresentation.contentHtml;
    const appBaseUrl = String(process.env.APP_BASE_URL || process.env.BASE_URL || 'https://hellorun.online').replace(/\/$/, '');
    return res.render('pages/policy', {
      title: `${policyDocument.title} - HelloRun`,
      seo: {
        description: policyDocument.key === 'privacy'
          ? 'Read how HelloRun collects, uses, shares, protects, retains, and provides choices for account, event, payment, activity, community, analytics, and advertising data.'
          : policyDocument.key === 'terms'
          ? 'Read the HelloRun Terms and Conditions covering accounts, event participation, activity review, payments, community conduct, safety, and platform responsibilities.'
          : policyDocument.key === 'dataUsage'
            ? 'Understand how HelloRun uses account, registration, payment, activity, community, security, result, and recognition data across runner and organizer workflows.'
            : policyDocument.key === 'acceptableUse'
              ? 'Learn the HelloRun rules for fair accounts, events, payments, activity proof, community participation, participant data, automation, and platform security.'
            : policyDocument.key === 'organiserTerms'
              ? 'Review HelloRun organizer responsibilities for event publication, participant operations, payment and result review, safety, commerce, data handling, recognition, and closure.'
            : policyDocument.key === 'communityGuidelines'
              ? 'Learn how to participate respectfully in HelloRun blogs, comments, running groups, event discussions, profiles, messages, and community reporting.'
            : policyDocument.key === 'refund'
              ? 'Understand HelloRun registration and shop cancellations, refund requests, duplicate payments, event changes, organizer responsibilities, and available remedies.'
            : policyDocument.key === 'cookie'
              ? 'Learn which cookies and browser storage HelloRun uses, what is essential, how optional Analytics and Advertising work, and how to manage your choices.'
            : `Read the current HelloRun ${policyDocument.title}.`,
        canonicalUrl: `${appBaseUrl}${policyDocument.publicPath}`
      },
      policyDocument,
      policyHtml,
      policyLoadedFromFile,
      policyMeta,
      policyPresentation
    });
  };
}

for (const policyDocument of listPolicyDocuments()) {
  const renderer = createPolicyPageRenderer(policyDocument);
  router.get(policyDocument.publicPath, renderer);
  for (const alias of policyDocument.aliases || []) {
    router.get(alias, renderer);
  }
}

router.get('/leaderboard', pageController.getLeaderboard);
router.get('/api/leaderboard/my-standings', pageController.getMyLeaderboardStandings);
router.get('/api/public/homepage-leaderboards', pageController.getPublicHomepageLeaderboards);

module.exports = router;
