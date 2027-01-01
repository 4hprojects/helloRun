require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

// ===== SENTRY (initialise before anything else) =====
let Sentry;
if (process.env.SENTRY_DSN) {
  Sentry = require('@sentry/node');
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.NODE_ENV || 'development',
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 0
  });
}

// ===== PROCESS-LEVEL ERROR GUARDS =====
process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  try { require('./utils/logger').error('[UnhandledRejection]', { reason: msg }); } catch (_) { console.error('[UnhandledRejection]', msg); }
  if (Sentry) Sentry.captureException(reason instanceof Error ? reason : new Error(msg));
});

process.on('uncaughtException', (error) => {
  try { require('./utils/logger').error('[UncaughtException]', { error: error.message, stack: error.stack }); } catch (_) { console.error('[UncaughtException]', error); }
  if (Sentry) Sentry.captureException(error);
  process.exit(1);
});

const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const logger = require('./utils/logger');
const { sendJsonServerError } = require('./utils/json-error-response');
const { sendHttpError } = require('./utils/http-error-response');
const { getLifecycleStatus } = require('./utils/lifecycle-status');
const { resolveServiceWorkerVersion } = require('./utils/service-worker');
const { createVersionedEjsEngine } = require('./utils/versioned-assets');

const app = express();
app.locals.getLifecycleStatus = getLifecycleStatus;
app.locals.buildNavigation = require('./config/navigation').buildNavigation;
app.locals.buildShareMenu = require('./utils/share-links').buildShareMenu;
app.locals.submissionReviewModeOptions = require('./utils/submission-review-mode').SUBMISSION_REVIEW_MODE_OPTIONS;
app.locals.paymentMethodOptions = require('./utils/payment-record').PAYMENT_METHODS;
app.locals.runningAppSyncAvailable = require('./utils/event-public-view').isRunningAppSyncAvailable();
app.locals.assetVersion = resolveServiceWorkerVersion();
const isProduction = process.env.NODE_ENV === 'production';
const { attachCsrfToken } = require('./middleware/csrf.middleware');

// Fail fast on missing/invalid env vars (fatal: SESSION_SECRET, MONGODB_URI)
const { enforceEnvAtBoot } = require('./config/validate-env');
enforceEnvAtBoot();

// ===== STEP 1: MIDDLEWARE (MUST BE FIRST) =====
logger.info('Loading middleware...');

// Sentry request tracing (must be first Express middleware when enabled)
if (Sentry) {
  app.use(Sentry.Handlers.requestHandler());
}

/**
 * A URL safe to write to a log.
 *
 * A guest registration link, a waitlist offer link and a transfer link put the credential in the path, so logging
 * `req.url` verbatim files a live token that anyone with log access can use. The route
 * files promise the token is never logged; this is what keeps that true.
 */
function redactUrlForLogs(url) {
  return String(url || '').replace(
    /\/(waitlist\/offers|transfers|guest\/registrations)\/[^/?#]+/g,
    (_match, prefix) => `/${prefix}/[redacted]`
  );
}

// Request timeout — kill hung requests before they exhaust the connection pool
app.use((req, res, next) => {
  res.setTimeout(30000, () => {
    logger.warn('Request timeout', { method: req.method, url: redactUrlForLogs(req.url) });
    if (!res.headersSent) {
      sendHttpError(req, res, {
        status: 503,
        message: 'This request took too long to complete.',
        detail: 'Please try again. If you were saving a form or submitting proof, check its current status before repeating the action.',
        retryable: true
      });
    }
  });
  next();
});

app.disable('x-powered-by');
if (isProduction) {
  app.set('trust proxy', 1);
}

function canEmbedSameOriginReviewPage(pathname) {
  return (
    /^\/organizer\/events\/[^/]+\/submissions\/[^/]+\/review\/?$/.test(pathname) ||
    /^\/organizer\/events\/[^/]+\/run-proofs\/review\/?$/.test(pathname)
  );
}

app.use((req, res, next) => {
  const cspNonce = crypto.randomBytes(16).toString('base64');
  res.locals.cspNonce = cspNonce;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', canEmbedSameOriginReviewPage(req.path) ? 'SAMEORIGIN' : 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://challenges.cloudflare.com blob:",
      `script-src-elem 'self' 'nonce-${cspNonce}' 'wasm-unsafe-eval' https://www.googletagmanager.com https://www.google-analytics.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://challenges.cloudflare.com blob:`,
      "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: https: blob:",
      "connect-src 'self' data: https://www.google-analytics.com https://analytics.google.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com",
      "frame-src 'self' https://challenges.cloudflare.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  );
  if (isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// Body parser BEFORE routes
app.use(express.json());
app.use(express.urlencoded({ extended: false, limit: '256kb', parameterLimit: 1000 }));
// Refuse MongoDB operator keys (`$ne`, `$gt`, …) in query strings and parsed bodies.
// Multipart bodies are parsed later by multer; upload.service applies the same check.
app.use(require('./middleware/operator-key-guard.middleware').rejectOperatorKeys);

// Reports the running commit, so "did the deploy land?" is a question with an answer
// rather than something inferred from a route that 302s whatever is deployed.
app.get('/healthz', (req, res) => {
  const { getBuildInfo } = require('./utils/build-info');
  res.status(200).json({ ok: true, build: getBuildInfo() });
});

app.get('/readyz', async (req, res) => {
  const mongoReady = mongoose.connection.readyState === 1;
  const { getStravaPrivateViewerReadiness } = require('./utils/strava-private-viewer');
  const stravaReadiness = getStravaPrivateViewerReadiness();
  const { getRedisClient } = require('./config/redis');
  const redisClient = getRedisClient();
  let redisStatus = 'not_configured';
  if (redisClient) {
    try {
      const pong = await redisClient.ping();
      redisStatus = pong === 'PONG' ? 'ready' : 'degraded';
    } catch (_) {
      redisStatus = 'not_ready';
    }
  }

  const ok = mongoReady && redisStatus !== 'not_ready' && stravaReadiness.ready;
  return res.status(ok ? 200 : 503).json({
    ok,
    dependencies: {
      mongo: mongoReady ? 'ready' : 'not_ready',
      redis: redisStatus,
      stravaPrivateViewer: stravaReadiness.status
    },
    configuration: {
      stravaPrivateViewerMissing: stravaReadiness.missing
    }
  });
});

// Avoid noisy 404s for favicon requests in development
app.get('/favicon.ico', (_req, res) => {
  res.status(204).end();
});

// Optional dev request-body debug logging
if (!isProduction && process.env.DEBUG_HTTP_BODIES === '1') {
  app.use((req, res, next) => {
    if (req.method === 'POST') {
      logger.info('Received POST:', req.url);
      const safeBody = { ...req.body };
      delete safeBody.password;
      delete safeBody.confirmPassword;
      delete safeBody.currentPassword;
      delete safeBody.newPassword;
      logger.info('Body:', safeBody);
    }
    next();
  });
}

// Local reusable component entry point. Keeping this explicit avoids exposing node_modules.
app.get('/js/threaded-comments-component.js', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'packages', 'threaded-comments', 'web', 'threaded-comments.js'));
});

// Service worker and manifest must not sit behind the 1-day static cache, or installed
// users stay on an old worker after a deploy. See src/utils/service-worker.js.
app.get('/sw.js', require('./utils/service-worker').serveServiceWorker);

// Static files — 1-day cache; browsers revalidate with ETag/Last-Modified
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: isProduction ? '1d' : 0,
  etag: true,
  lastModified: true,
  setHeaders(res, filePath) {
    if (filePath.endsWith('.webmanifest') || filePath.endsWith('offline.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));

// ===== STEP 2: VIEW ENGINE =====
app.set('view engine', 'ejs');
app.engine('ejs', createVersionedEjsEngine(app.locals.assetVersion));
app.set('views', path.join(__dirname, 'views'));

// ===== STEP 3: DATABASE CONNECTION =====
async function connectToDatabase() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 20,
      minPoolSize: 5
    });
    logger.info('MongoDB connected');
  } catch (err) {
    logger.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
}

// ===== STEP 4: SESSION =====
app.use(session({
  name: 'hr.sid',
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 1000 * 60 * 60 * 24 * 7
  },
  store: new MongoStore({
    mongoUrl: process.env.MONGODB_URI,
    touchAfter: 24 * 3600
  })
}));
app.use(attachCsrfToken);

// Admin-only sync health — must sit below the session middleware so req.session exists
app.get('/healthz/sync', async (req, res) => {
  if (!req.session?.userId) {
    return res.status(403).json({ ok: false, error: 'Admin access required.' });
  }
  try {
    const User = require('./models/User');
    const user = await User.findById(req.session.userId)
      .select('role accountStatus')
      .lean();
    if (!user || user.role !== 'admin' || ['suspended', 'closed'].includes(user.accountStatus)) {
      if (user) req.session.role = user.role;
      return res.status(403).json({ ok: false, error: 'Admin access required.' });
    }
    req.session.role = user.role;

    const { getRecentFailures, countUnresolvedFailures } = require('./services/sync-failure.service');
    const [byType, recent] = await Promise.all([
      countUnresolvedFailures(1440),
      getRecentFailures({ limit: 10, sinceMins: 1440 })
    ]);
    const total = byType.reduce((sum, row) => sum + row.count, 0);
    return res.status(200).json({
      ok: total === 0,
      checkedAt: new Date().toISOString(),
      unresolvedLast24h: { total, byType },
      recentFailures: recent
    });
  } catch (error) {
    return sendJsonServerError(res, 'Sync health check failed:', error, {
      status: 503,
      clientMessage: 'Postgres unavailable.',
      body: { ok: false }
    });
  }
});

// ===== ROUTES =====
logger.info('Loading routes...');
const { shouldShowSupportLink } = require('./config/support');
const { populateAuthLocals } = require('./middleware/auth.middleware');
const { populateAdLocals } = require('./middleware/ad.middleware');
const { populateCookiePreferenceLocals } = require('./middleware/cookie-preference.middleware');
const authRoutes = require('./routes/authRoutes');
const paymentReceiptRoutes = require('./routes/payment-receipt.routes');
const registrationPaymentRoutes = require('./routes/registration-payment.routes');
const registrationMerchRoutes = require('./routes/registration-merch.routes');
const pageRoutes = require('./routes/pageRoutes');
const guestRoutes = require('./routes/guest.routes');
const waitlistRoutes = require('./routes/waitlist.routes');
const transferRoutes = require('./routes/transfer.routes');
const runnerRoutes = require('./routes/runner.routes');
const blogRoutes = require('./routes/blog.routes');
const organizerRoutes = require('./routes/organizer.routes');
const certificateTemplateRoutes = require('./routes/certificateTemplate.routes');
const certificateRoutes = require('./routes/certificate.routes');
const certificateVerificationRoutes = require('./routes/certificateVerification.routes');
const adminRoutes = require('./routes/admin.routes');
const stravaRoutes = require('./routes/strava.routes');
const shopRoutes = require('./routes/shop.routes');
const organizerShopRoutes = require('./routes/organizer-shop.routes');
const adminShopRoutes = require('./routes/admin-shop.routes');
const annotatorRoutes = require('./routes/annotator.routes');
const adminOcrTrainingRoutes = require('./routes/admin-ocr-training.routes');
const timingSystemWebhooks = require('./routes/webhooks/timing-system');

// Auth locals for all views (BEFORE routes)
app.use(populateAuthLocals);
app.use(populateCookiePreferenceLocals);
app.use(populateAdLocals);
app.use(populatePublicPageLocals);
app.use(async (req, res, next) => {
  res.locals.yearInMotionEnabled = false;
  if (process.env.YEAR_IN_MOTION_ENABLED === 'true') {
    try { res.locals.yearInMotionEnabled = (await require('./services/year-in-motion.service').getSettings()).enabled === true; } catch (_) { /* feature stays hidden during settings outage */ }
  }
  next();
});

app.use('/', authRoutes);
app.use('/', paymentReceiptRoutes);
app.use('/', registrationPaymentRoutes);
app.use('/', registrationMerchRoutes);
app.use('/', shopRoutes);
// pageRoutes mounts before blogRoutes — pageController owns GET /blog and GET /blog/:slug
app.use('/', guestRoutes);
app.use('/', waitlistRoutes);
app.use('/', transferRoutes);
app.use('/', pageRoutes);
app.use('/', runnerRoutes);
app.use('/', require('./routes/year-in-motion.routes').router);
app.use('/', require('./routes/year-in-motion-public.routes'));
app.use('/', require('./routes/year-in-motion-admin.routes'));
app.use('/', stravaRoutes);
app.use('/', blogRoutes);
app.use('/', certificateVerificationRoutes);
app.use('/organizer', certificateTemplateRoutes);
app.use('/organizer', certificateRoutes);
app.use('/organizer', organizerRoutes);
app.use('/organizer', organizerShopRoutes);
app.use('/annotator', annotatorRoutes);
app.use('/admin/ocr-training', adminOcrTrainingRoutes);
app.use('/admin', adminRoutes);
app.use('/admin', adminShopRoutes);
app.use('/webhooks/timing-system', timingSystemWebhooks);

function populatePublicPageLocals(req, res, next) {
  const pathname = req.path || '/';
  res.locals.renderRunProofModal = shouldRenderRunProofModal(pathname);
  res.locals.supportPageEnabled = shouldShowSupportLink(pathname);
  res.locals.activityUrlEnabled = isActivityUrlEnabled();
  res.locals.activityFileImportEnabled = isActivityFileImportEnabled();
  res.locals.ocrTrainingConsentPromptEnabled = isTrainingConsentPromptEnabled();

  if (shouldNoindexPath(pathname)) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    res.locals.seo = {
      ...(res.locals.seo || {}),
      robots: 'noindex, nofollow'
    };
  }

  // The run-proof modal shows either the opt-in box or the notice, depending on the training
  // basis an admin recorded (cached settings; failures fall back to the opt-in behaviour).
  if (!res.locals.renderRunProofModal) return next();
  return require('./services/ocr/ocr-settings.service').getOcrSettings()
    .then((settings) => { res.locals.ocrTrainingBasis = settings?.training?.basis || 'opt_in'; })
    .catch(() => { res.locals.ocrTrainingBasis = 'opt_in'; })
    .finally(() => next());
}

function shouldRenderRunProofModal(pathname) {
  return (
    pathname === '/my-registrations' ||
    pathname.startsWith('/runner/')
  );
}

function shouldNoindexPath(pathname) {
  return [
    /^\/login\/?$/,
    /^\/register\/?$/,
    /^\/signup\/?$/,
    /^\/forgot-password\/?$/,
    /^\/reset-password(?:\/.*)?$/,
    /^\/resend-verification\/?$/,
    /^\/verify-email(?:\/.*)?$/,
    /^\/verify-email-(?:sent|success|result|expired|already-verified)\/?$/,
    /^\/auth(?:\/.*)?$/,
    /^\/admin(?:\/.*)?$/,
    /^\/organizer(?:\/.*)?$/,
    /^\/runner(?:\/.*)?$/,
    /^\/my-(?:registrations|submissions)(?:\/.*)?$/,
    /^\/profile(?:\/.*)?$/,
    /^\/account(?:\/.*)?$/,
    /^\/shop\/(?:cart|checkout)(?:\/.*)?$/,
    /^\/orders(?:\/.*)?$/,
    /^\/api(?:\/.*)?$/,
    /^\/webhooks(?:\/.*)?$/
  ].some((pattern) => pattern.test(pathname));
}

// Chrome DevTools occasionally probes this path; return empty success to avoid noisy 404 logs.
app.get('/.well-known/appspecific/com.chrome.devtools.json', (req, res) => {
  res.status(204).set('Cache-Control', 'no-store').end();
});

// ===== STEP 6: 404 HANDLER (LAST) =====
app.use((req, res) => {
  logger.info('404 Not Found:', `${req.method} ${redactUrlForLogs(req.url)}`);
  res.status(404).render('error', {
    title: '404 - Page Not Found',
    status: 404,
    message: 'The page you requested could not be found.'
  });
});

// ===== STEP 7: ERROR HANDLER =====
// Sentry error capture (must be before the generic handler)
if (Sentry) {
  app.use(Sentry.Handlers.errorHandler());
}

app.use((err, req, res, next) => {
  logger.error('Error:', err.message);
  res.status(500).render('error', {
    title: '500 - Server Error',
    status: 500,
    message: 'An unexpected error occurred. Please try again.'
  });
});

// ===== STEP 8: START SERVER =====
const PORT = process.env.PORT || 3000;

const { startSyncRetryWorker, startBlogSchedulerWorker } = require('./workers/pg-sync-worker');
const { startCommunicationRetryWorker } = require('./workers/communication-retry-worker');
const { startAccumulatedCertificateWorker } = require('./workers/accumulated-certificate-worker');
const { startPolicyNoticeWorker } = require('./workers/policy-notice-worker');
const { startEventPromotionWorker } = require('./workers/event-promotion-worker');
const { startWaitlistOfferWorker } = require('./workers/waitlist-offer-worker');
const { startPromotionQueueWorker } = require('./workers/promotion-queue-worker');
const { startMerchOfferWorker } = require('./workers/merch-offer-worker');
const { startUnpaidOrderWorker } = require('./workers/unpaid-order-worker');
const { startEditSuggestionWorker } = require('./workers/edit-suggestion-worker');
const { startLeaderboardUpdateWorker } = require('./workers/leaderboard-update-worker');
const { startEventActivationReminderWorker } = require('./workers/event-activation-reminder-worker');
const { startStravaLifecycleWorker } = require('./workers/strava-lifecycle-worker');
const { startOcrExtractionWorker } = require('./workers/ocr-extraction-worker');
const { startOcrMaintenanceWorker } = require('./workers/ocr-maintenance-worker');
const { startActiveQuestSchedulerWorker } = require('./workers/active-quest-scheduler-worker');
const { isActivityFileImportEnabled, isActivityUrlEnabled, isTrainingConsentPromptEnabled } = require('./services/ocr/ocr-config');

async function startServer() {
  await connectToDatabase();
  startSyncRetryWorker();
  startBlogSchedulerWorker();
  startCommunicationRetryWorker();
  startAccumulatedCertificateWorker();
  startPolicyNoticeWorker();
  startEventPromotionWorker();
  startPromotionQueueWorker();
  startWaitlistOfferWorker();
  startUnpaidOrderWorker();
  startEditSuggestionWorker();
  startLeaderboardUpdateWorker();
  startMerchOfferWorker();
  startEventActivationReminderWorker();
  startStravaLifecycleWorker();
  // Server OCR loads whichever model is active in the registry (base English until one is activated).
  require('./services/ocr/ocr-engine').setLanguageResolver(require('./services/ocr/model-registry.service').resolveLanguage);
  startOcrExtractionWorker();
  startOcrMaintenanceWorker();
  startActiveQuestSchedulerWorker();
  require('./workers/year-in-motion-worker').startYearInMotionWorker();
  require('./workers/year-in-motion-announcement-worker').startYearInMotionAnnouncementWorker();

  const server = app.listen(PORT, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
  });

  installGracefulShutdown(server);
}

/**
 * Stop cleanly when the platform asks.
 *
 * This has to exist, not merely be tidy. Four workers register
 * `process.once('SIGTERM', cleanup)` to clear their intervals — and **any** SIGTERM
 * listener replaces Node's default, which is to terminate. So the process was clearing
 * four timers on SIGTERM and then carrying on, forever. Verified: the app ignored SIGTERM
 * entirely and was still serving eight seconds later, while a bare HTTP server with the
 * same spawn options exited in 7ms.
 *
 * In production that means the host asks the service to stop, waits out its whole shutdown
 * grace period, and then SIGKILLs it — dropping in-flight requests and making every deploy
 * as slow as that timeout.
 *
 * Order matters: stop taking new connections first, then let the databases go, so a request
 * already in flight can still finish.
 */
function installGracefulShutdown(server) {
  // Longer than a slow request, shorter than any platform's kill timeout, so we exit on
  // our own terms rather than being killed mid-write.
  const FORCE_EXIT_MS = 10000;
  let shuttingDown = false;

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`[shutdown] ${signal} received — closing`);

    // A connection that will not drain must not hold the process open indefinitely.
    const forceExit = setTimeout(() => {
      logger.warn('[shutdown] Timed out waiting for a clean close; exiting anyway.');
      process.exit(0);
    }, FORCE_EXIT_MS);
    forceExit.unref();

    try {
      await new Promise((resolve) => server.close(resolve));
      await require('./workers/ocr-extraction-worker').stopOcrExtractionWorker().catch(() => {});
      require('./workers/year-in-motion-worker').stopYearInMotionWorker();
      await mongoose.connection.close(false).catch(() => {});
      const { closePostgresClient } = require('./db/postgres');
      await closePostgresClient().catch(() => {});
      logger.info('[shutdown] Closed cleanly');
    } catch (error) {
      logger.error(`[shutdown] Error while closing: ${error.message}`);
    }

    process.exit(0);
  };

  // The workers' own `process.once('SIGTERM', …)` handlers still run and clear their
  // intervals; these run alongside them and are what actually ends the process.
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((error) => {
  logger.error(`[startup] Fatal error before listen: ${error.message}`);
  process.exit(1);
});
