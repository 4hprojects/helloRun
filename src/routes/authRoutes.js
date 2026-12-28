const express = require('express');
const router = express.Router();
const User = require('../models/User');
const PrivacyPolicy = require('../models/PrivacyPolicy');
const passwordService = require('../services/password.service');
const communicationService = require('../services/communication.service');
const googleOAuthService = require('../services/google-oauth.service');
const {
  clearLoginFailures: clearStoredLoginFailures,
  createSignupFormToken,
  getLoginFailureCount: getStoredLoginFailureCount,
  getTurnstileSiteKey,
  isTurnstileConfigured,
  recordLoginFailure: recordStoredLoginFailure,
  validateSignupBotSignals,
  verifyTurnstileToken
} = require('../services/auth-abuse.service');
const { syncPolicyConsentsForMongoUser } = require('../services/policy-consent.service');
const { syncProfileCompletionNotification } = require('../services/profile-completion.service');
const crypto = require('crypto');
const { redirectIfAuth, requireAuth } = require('../middleware/auth.middleware');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const logger = require('../utils/logger');
const { recordSyncFailureInBackground } = require('../services/sync-failure.service');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const {
  canUseWorkspace,
  getDefaultWorkspace,
  getWorkspaceDashboard,
  resolveActiveWorkspace
} = require('../utils/workspace');
const { getClientIp, getClientIpKey } = require('../utils/client-ip');

const LOGIN_TURNSTILE_FAILURE_THRESHOLD = 3;

// 10 login attempts per 15 minutes per account+IP (prevents per-account brute force)
const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: 'Too many login attempts. Please wait 15 minutes and try again.',
  keyFn: (req) => {
    const email = String(req.body.email || '').toLowerCase().trim().slice(0, 254);
    const ip = getClientIpKey(req);
    return `login|${email}|${ip}`;
  }
});

// 5 forgot-password requests per hour per account+IP
const forgotPasswordLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many password reset requests. Please wait an hour and try again.',
  keyFn: (req) => {
    const email = String(req.body.email || '').toLowerCase().trim().slice(0, 254);
    const ip = getClientIpKey(req);
    return `forgot-password|${email}|${ip}`;
  }
});

// 5 resend-verification requests per hour per account+IP
const resendVerificationLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many verification email requests. Please wait an hour and try again.',
  keyFn: (req) => {
    const email = String(req.body.email || '').toLowerCase().trim().slice(0, 254);
    const ip = getClientIpKey(req);
    return `resend-verification|${email}|${ip}`;
  }
});

// 5 signup attempts per hour per IP.
const signupIpLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 5,
  message: 'Too many signup attempts. Please wait an hour and try again.',
  keyFn: (req) => {
    const ip = getClientIpKey(req);
    return `signup-ip|${ip}`;
  }
});

// 3 signup attempts per hour per email+IP pair.
const signupEmailLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 3,
  message: 'Too many signup attempts for this email. Please wait an hour and try again.',
  keyFn: (req) => {
    const email = normalizeEmail(req.body.email);
    const ip = getClientIpKey(req);
    return `signup-email|${email}|${ip}`;
  }
});

function resolveSafeReturnTo(value, fallback = null) {
  if (
    typeof value === 'string'
    && value.startsWith('/')
    && !value.startsWith('//')
    && !value.includes('\\')
    && !/[\u0000-\u001F\u007F]/.test(value)
  ) {
    return value;
  }
  return fallback;
}

function resolveLoginReturnTo(explicitValue, sessionValue, fallback = null) {
  if (typeof explicitValue === 'string' && explicitValue.length > 0) {
    return resolveSafeReturnTo(explicitValue, fallback);
  }
  return resolveSafeReturnTo(sessionValue, fallback);
}

function resolveSignupRole(value) {
  return value === 'runner' || value === 'organiser' ? value : '';
}

function getRequestIpAddress(req) {
  return getClientIp(req).slice(0, 120);
}

function getRequestUserAgent(req) {
  return String(req.get('user-agent') || '').trim().slice(0, 500);
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      return resolve();
    });
  });
}

async function startAuthenticatedSession(req, user) {
  const yimCampaign = req.cookiePreferences?.analytics ? req.session.yimCampaign : null;
  await regenerateSession(req);
  if (yimCampaign) req.session.yimCampaign = yimCampaign;
  req.session.userId = user._id;
  req.session.role = user.role;
  req.session.activeWorkspace = getDefaultWorkspace(user);
  req.session.userName = user.firstName || '';
  req.session.loginSuccess = true;
  // Fire-and-forget — don't block the login response
  const User = require('../models/User');
  User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } }).catch(() => {});
}

function syncUserComplianceInBackground(user, source = 'live_sync') {
  syncPolicyConsentsForMongoUser(user, { source })
    .catch((error) => {
      logger.error('Supabase user compliance sync failed:', {
        userId: String(user?._id || ''),
        source,
        error: error.message
      });
      recordSyncFailureInBackground('user_compliance', String(user?._id || ''), error, { source });
    });
}

function syncProfileCompletionInBackground(user) {
  syncProfileCompletionNotification(user)
    .catch((error) => {
      logger.error('Profile completion notification sync failed:', {
        userId: String(user?._id || ''),
        error: error.message
      });
    });
}

function redirectAfterLogin(req, res, user) {
  const returnTo = resolveSafeReturnTo(req.session.returnTo);
  if (returnTo) {
    delete req.session.returnTo;
    return res.redirect(returnTo);
  }

  req.session.activeWorkspace = resolveActiveWorkspace(user, req.session.activeWorkspace);
  return res.redirect(getWorkspaceDashboard(req.session.activeWorkspace));
}

function renderResendVerificationPage(req, res, options = {}) {
  return res.render('auth/resend-verification', {
    success: options.success || null,
    error: options.error || null,
    prefillEmail: options.prefillEmail || ''
  });
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase().slice(0, 254);
}

function getSessionLoginFailureCount(req) {
  return Math.max(0, Number(req.session?.loginFailureCount || 0));
}

function shouldRequireSessionLoginTurnstile(req) {
  return isTurnstileConfigured() && getSessionLoginFailureCount(req) >= LOGIN_TURNSTILE_FAILURE_THRESHOLD;
}

function recordSessionLoginFailure(req) {
  if (!req.session) return;
  req.session.loginFailureCount = getSessionLoginFailureCount(req) + 1;
}

function clearSessionLoginFailures(req) {
  if (!req.session) return;
  delete req.session.loginFailureCount;
}

function renderLoginPage(req, res, options = {}) {
  return res.render('auth/login', {
    error: options.error || null,
    success: options.success || null,
    showResendLink: Boolean(options.showResendLink),
    userEmail: options.userEmail || null,
    email: options.email || '',
    returnTo: options.returnTo || '',
    turnstile: {
      enabled: options.requireTurnstile || shouldRequireSessionLoginTurnstile(req),
      siteKey: getTurnstileSiteKey()
    }
  });
}

// Login Page - redirect if already logged in
router.get('/login', redirectIfAuth, (req, res) => {
  const queryMessage = typeof req.query.message === 'string' ? req.query.message : null;
  const queryType = typeof req.query.type === 'string' ? req.query.type : '';
  const explicitReturnTo = typeof req.query.redirect === 'string' && req.query.redirect.length > 0
    ? req.query.redirect
    : req.query.returnTo;
  const returnTo = resolveLoginReturnTo(explicitReturnTo, req.session?.returnTo, '');
  const suspendedError = req.query.suspended === '1' ? 'Your account has been suspended. Please contact support for assistance.' : null;
  renderLoginPage(req, res, {
    error: suspendedError || (queryType === 'error' ? queryMessage : null),
    success: null,
    returnTo
  });
});

// Login Form Handler - redirect if already logged in
router.post('/login', redirectIfAuth, requireCsrfProtection, loginLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const { password } = req.body;
    const returnTo = resolveLoginReturnTo(req.body.returnTo, req.session?.returnTo, '');
    const remoteIp = getRequestIpAddress(req);
    const storedLoginFailureCount = await getStoredLoginFailureCount({ email, remoteIp });
    const requireTurnstile = isTurnstileConfigured()
      && (shouldRequireSessionLoginTurnstile(req) || storedLoginFailureCount >= LOGIN_TURNSTILE_FAILURE_THRESHOLD);

    if (requireTurnstile) {
      const turnstileResult = await verifyTurnstileToken({
        token: req.body['cf-turnstile-response'],
        remoteIp
      });
      if (!turnstileResult.ok) {
        logger.warn('Turnstile rejected login request:', {
          reason: turnstileResult.reason,
          errorCodes: turnstileResult.errorCodes || [],
          ip: remoteIp,
          email
        });
        return renderLoginPage(req, res, {
          error: turnstileResult.message,
          email,
          returnTo,
          requireTurnstile: true
        });
      }
    }
    
    const user = await User.findOne({ email });
    if (!user) {
      recordSessionLoginFailure(req);
      const failureCount = await recordStoredLoginFailure({ email, remoteIp });
      return renderLoginPage(req, res, {
        error: 'Invalid email or password',
        email,
        returnTo,
        requireTurnstile: failureCount >= LOGIN_TURNSTILE_FAILURE_THRESHOLD
      });
    }

    // Check account status before email verification
    if (user.accountStatus === 'suspended') {
      return renderLoginPage(req, res, { error: 'Your account has been suspended. Please contact support for assistance.', email, returnTo });
    }
    if (user.accountStatus === 'closed') {
      return renderLoginPage(req, res, { error: 'This account has been closed.', email, returnTo });
    }

    // Check if email is verified
    if (!user.emailVerified) {
      return renderLoginPage(req, res, {
        error: 'Please verify your email before logging in.',
        showResendLink: true,
        userEmail: user.email,
        email,
        returnTo
      });
    }

    if (user.authProvider === 'google' && !user.passwordHash) {
      return renderLoginPage(req, res, {
        error: 'This account uses Google sign-in. Use Continue with Google.',
        email,
        returnTo
      });
    }

    const isMatch = await passwordService.comparePassword(password, user.passwordHash || '');
    if (!isMatch) {
      recordSessionLoginFailure(req);
      const failureCount = await recordStoredLoginFailure({ email, remoteIp });
      return renderLoginPage(req, res, {
        error: 'Invalid email or password',
        email,
        returnTo,
        requireTurnstile: failureCount >= LOGIN_TURNSTILE_FAILURE_THRESHOLD
      });
    }

    clearSessionLoginFailures(req);
    await clearStoredLoginFailures({ email, remoteIp });
    await startAuthenticatedSession(req, user);
    syncProfileCompletionInBackground(user);
    if (returnTo) {
      req.session.returnTo = returnTo;
    }
    return redirectAfterLogin(req, res, user);
    
  } catch (error) {
    logger.error('Login error:', error);
    renderLoginPage(req, res, {
      error: 'An error occurred. Please try again.',
      email: normalizeEmail(req.body?.email),
      returnTo: resolveSafeReturnTo(req.body?.returnTo, '')
    });
  }
});

// Register/Signup Page - redirect if already logged in
function renderSignupPage(req, res, options = {}) {
  const queryMessage = typeof req.query.message === 'string' ? req.query.message : null;
  const queryType = typeof req.query.type === 'string' ? req.query.type : '';

  const error = options.error || (queryType === 'error' ? queryMessage : null);
  const success = options.success || (queryType === 'success' ? queryMessage : null);
  const requestedRole = resolveSignupRole(req.query.role);

  return res.render('auth/signup', {
    error,
    success,
    formData: options.formData || (requestedRole ? { role: requestedRole } : null),
    signupForm: createSignupFormToken(req),
    turnstile: {
      enabled: isTurnstileConfigured(),
      siteKey: getTurnstileSiteKey()
    }
  });
}

router.get('/register', redirectIfAuth, (req, res) => renderSignupPage(req, res));

router.get('/signup', redirectIfAuth, (req, res) => renderSignupPage(req, res));

// Registration handler function
async function handleRegistration(req, res) {
  try {
    const { firstName, lastName, password, confirmPassword, role, agreeTerms } = req.body;
    const email = normalizeEmail(req.body.email);
    const botSignalResult = validateSignupBotSignals(req);
    if (!botSignalResult.ok) {
      logger.warn('Signup bot protection rejected request:', {
        reason: botSignalResult.reason,
        ip: getRequestIpAddress(req),
        email
      });
      return renderSignupPage(req, res, {
        error: botSignalResult.message,
        formData: req.body
      });
    }

    // Validate passwords match
    if (password !== confirmPassword) {
      return renderSignupPage(req, res, {
        error: 'Passwords do not match.',
        formData: req.body
      });
    }

    if (!firstName || !String(firstName).trim() || !lastName || !String(lastName).trim() || !email) {
      return renderSignupPage(req, res, {
        error: 'First name, last name, and email are required.',
        formData: req.body
      });
    }

    if (!['runner', 'organiser'].includes(role)) {
      return renderSignupPage(req, res, {
        error: 'Please choose whether you are signing up as a runner or event organizer.',
        formData: req.body
      });
    }

    // Validate password strength
    if (!passwordService.validatePassword(password)) {
      return renderSignupPage(req, res, {
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and number.',
        formData: req.body
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return renderSignupPage(req, res, {
        error: 'An account with this email already exists.',
        formData: req.body
      });
    }

    if (agreeTerms !== 'on') {
      return renderSignupPage(req, res, {
        error: 'You must agree to the Terms and Conditions, Privacy Policy, Cookie Policy, and Data Usage Policy.',
        formData: req.body
      });
    }

    const turnstileResult = await verifyTurnstileToken({
      token: req.body['cf-turnstile-response'],
      remoteIp: getRequestIpAddress(req)
    });
    if (!turnstileResult.ok) {
      logger.warn('Turnstile rejected signup request:', {
        reason: turnstileResult.reason,
        errorCodes: turnstileResult.errorCodes || [],
        ip: getRequestIpAddress(req),
        email
      });
      return renderSignupPage(req, res, {
        error: turnstileResult.message,
        formData: req.body
      });
    }

    // Hash password
    const passwordHash = await passwordService.hashPassword(password);

    // Generate email verification token
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = passwordService.hashToken(verificationToken);
    const [currentPrivacyPolicy, currentTermsPolicy, currentCookiePolicy, currentDataUsagePolicy] = await Promise.all([
      PrivacyPolicy.findOne({
        slug: 'privacy-policy',
        status: 'published',
        isCurrent: true
      })
        .select('_id versionNumber')
        .lean(),
      PrivacyPolicy.findOne({
        slug: 'terms-of-service',
        status: 'published',
        isCurrent: true
      })
        .select('_id versionNumber')
        .lean(),
      PrivacyPolicy.findOne({
        slug: 'cookie-policy',
        status: 'published',
        isCurrent: true
      })
        .select('_id versionNumber')
        .lean(),
      PrivacyPolicy.findOne({
        slug: 'data-usage-policy',
        status: 'published',
        isCurrent: true
      })
        .select('_id versionNumber')
        .lean()
    ]);
    const consentTimestamp = new Date();

    // Create user
    const userRole = role === 'organiser' ? 'organiser' : 'runner';
    const newUser = new User({
      firstName,
      lastName,
      email,
      passwordHash,
      role: userRole,
      emailVerified: false,
      emailVerificationToken: hashedToken,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
      organizerStatus: userRole === 'organiser' ? 'not_applied' : undefined,
      termsAcceptedAt: consentTimestamp,
      agreedPolicies: {
        privacyPolicyId: currentPrivacyPolicy?._id || null,
        privacyPolicyVersion: currentPrivacyPolicy?.versionNumber || '',
        termsPolicyId: currentTermsPolicy?._id || null,
        termsPolicyVersion: currentTermsPolicy?.versionNumber || '',
        cookiePolicyId: currentCookiePolicy?._id || null,
        cookiePolicyVersion: currentCookiePolicy?.versionNumber || '',
        dataUsagePolicyId: currentDataUsagePolicy?._id || null,
        dataUsagePolicyVersion: currentDataUsagePolicy?.versionNumber || '',
        agreedAt: consentTimestamp,
        ipAddress: getRequestIpAddress(req),
        userAgent: getRequestUserAgent(req)
      }
    });

    await newUser.save();
    await require('../services/year-in-motion-campaign.service').track(req, 'signup_completed');
    syncUserComplianceInBackground(newUser);

    // Send verification email (non-blocking for account creation)
    try {
      await communicationService.notify('account.email_verification', {
        email: {
          to: newUser.email,
          verificationToken,
          firstName: newUser.firstName,
          role: newUser.role,
          recipientUserId: newUser._id,
          metadata: { userId: String(newUser._id), role: newUser.role }
        }
      });
    } catch (emailError) {
      logger.error('Verification email send failed during signup:', emailError);
    }

    // Redirect to verification sent page
    res.redirect(`/verify-email-sent?email=${encodeURIComponent(newUser.email)}`);

  } catch (error) {
    logger.error('Registration error:', error);
    return renderSignupPage(req, res, {
      error: 'An error occurred during registration. Please try again.',
      formData: req.body
    });
  }
}

// Shared registration handler - redirect if already logged in
router.post('/register', redirectIfAuth, requireCsrfProtection, signupIpLimiter, signupEmailLimiter, handleRegistration);
router.post('/signup', redirectIfAuth, requireCsrfProtection, signupIpLimiter, signupEmailLimiter, handleRegistration);

router.get('/auth/google', redirectIfAuth, (req, res) => {
  if (!googleOAuthService.isConfigured()) {
    return res.redirect('/login?type=error&message=Google+sign-in+is+not+configured');
  }

  const intent = String(req.query.intent || '').trim().toLowerCase();
  if (intent === 'signup') {
    if (String(req.query.agreePolicies || '').trim().toLowerCase() !== 'on') {
      return res.redirect('/signup?type=error&message=You+must+agree+to+the+Terms%2C+Privacy%2C+Cookie%2C+and+Data+Usage+policies+before+signing+up+with+Google');
    }

    req.session.googleOAuthSignupConsent = {
      agreedAt: new Date().toISOString(),
      ipAddress: getRequestIpAddress(req),
      userAgent: getRequestUserAgent(req)
    };
  } else {
    delete req.session.googleOAuthSignupConsent;
  }
  req.session.googleOAuthIntent = intent;

  const state = googleOAuthService.createStateToken();
  req.session.googleOAuthState = state;
  req.session.googleOAuthStateCreatedAt = Date.now();

  const maybeReturnTo = resolveLoginReturnTo(req.query.returnTo, req.session?.returnTo, null);
  if (maybeReturnTo) {
    req.session.googleOAuthReturnTo = maybeReturnTo;
  } else {
    delete req.session.googleOAuthReturnTo;
  }

  const authUrl = googleOAuthService.buildAuthorizationUrl({ state });
  return res.redirect(authUrl);
});

router.get('/auth/google/callback', redirectIfAuth, async (req, res) => {
  try {
    if (!googleOAuthService.isConfigured()) {
      return res.redirect('/login?type=error&message=Google+sign-in+is+not+configured');
    }

    if (req.query.error) {
      return res.redirect('/login?type=error&message=Google+sign-in+was+canceled');
    }

    const stateFromGoogle = String(req.query.state || '');
    const expectedState = String(req.session.googleOAuthState || '');
    const stateCreatedAt = Number(req.session.googleOAuthStateCreatedAt || 0);
    const oauthSignupConsent = req.session.googleOAuthSignupConsent || null;

    delete req.session.googleOAuthState;
    delete req.session.googleOAuthStateCreatedAt;
    delete req.session.googleOAuthIntent;
    delete req.session.googleOAuthSignupConsent;

    if (!stateFromGoogle || !expectedState || stateFromGoogle !== expectedState) {
      return res.redirect('/login?type=error&message=Google+sign-in+state+is+invalid');
    }

    if (!stateCreatedAt || (Date.now() - stateCreatedAt) > (10 * 60 * 1000)) {
      return res.redirect('/login?type=error&message=Google+sign-in+session+expired');
    }

    const code = String(req.query.code || '');
    if (!code) {
      return res.redirect('/login?type=error&message=Google+sign-in+code+is+missing');
    }

    const tokens = await googleOAuthService.exchangeCodeForTokens({ code });
    if (!tokens || !tokens.access_token) {
      return res.redirect('/login?type=error&message=Google+token+exchange+failed');
    }

    const profile = await googleOAuthService.fetchUserInfo({ accessToken: tokens.access_token });
    const googleId = String(profile.sub || '').trim();
    const email = String(profile.email || '').trim().toLowerCase();
    const emailVerified = Boolean(profile.email_verified);

    if (!googleId || !email || !emailVerified) {
      return res.redirect('/login?type=error&message=Google+account+is+missing+verified+email');
    }

    let user = await User.findOne({ googleId });
    if (!user) {
      user = await User.findOne({ email });

      if (user) {
        if (user.googleId && user.googleId !== googleId) {
          return res.redirect('/login?type=error&message=Google+account+link+conflict');
        }

        user.googleId = googleId;
        user.avatarUrl = String(profile.picture || user.avatarUrl || '');
        if (!user.emailVerified) {
          user.emailVerified = true;
          user.emailVerificationToken = null;
          user.emailVerificationExpires = null;
        }
        await user.save();
        syncUserComplianceInBackground(user);
        await require('../services/year-in-motion-campaign.service').track(req, 'signup_completed');
      } else {
        if (!oauthSignupConsent) {
          return res.redirect('/signup?type=error&message=You+must+agree+to+the+Terms%2C+Privacy%2C+Cookie%2C+and+Data+Usage+policies+before+signing+up+with+Google');
        }

        const fullName = String(profile.name || '').trim();
        let firstName = String(profile.given_name || '').trim();
        let lastName = String(profile.family_name || '').trim();

        if (!firstName && fullName) {
          const parts = fullName.split(/\s+/).filter(Boolean);
          firstName = parts[0] || 'Runner';
          lastName = parts.slice(1).join(' ');
        }

        const [currentPrivacyPolicy, currentTermsPolicy, currentCookiePolicy, currentDataUsagePolicy] = await Promise.all([
          PrivacyPolicy.findOne({
            slug: 'privacy-policy',
            status: 'published',
            isCurrent: true
          })
            .select('_id versionNumber')
            .lean(),
          PrivacyPolicy.findOne({
            slug: 'terms-of-service',
            status: 'published',
            isCurrent: true
          })
            .select('_id versionNumber')
            .lean(),
          PrivacyPolicy.findOne({
            slug: 'cookie-policy',
            status: 'published',
            isCurrent: true
          })
            .select('_id versionNumber')
            .lean(),
          PrivacyPolicy.findOne({
            slug: 'data-usage-policy',
            status: 'published',
            isCurrent: true
          })
            .select('_id versionNumber')
            .lean()
        ]);
        const consentTimestamp = oauthSignupConsent?.agreedAt
          ? new Date(oauthSignupConsent.agreedAt)
          : new Date();

        req.session.firstLogin = true;
        user = await User.create({
          firstName: firstName || 'Runner',
          lastName,
          email,
          role: 'runner',
          emailVerified: true,
          authProvider: 'google',
          googleId,
          avatarUrl: String(profile.picture || ''),
          organizerStatus: 'not_applied',
          termsAcceptedAt: consentTimestamp,
          agreedPolicies: {
            privacyPolicyId: currentPrivacyPolicy?._id || null,
            privacyPolicyVersion: currentPrivacyPolicy?.versionNumber || '',
            termsPolicyId: currentTermsPolicy?._id || null,
            termsPolicyVersion: currentTermsPolicy?.versionNumber || '',
            cookiePolicyId: currentCookiePolicy?._id || null,
            cookiePolicyVersion: currentCookiePolicy?.versionNumber || '',
            dataUsagePolicyId: currentDataUsagePolicy?._id || null,
            dataUsagePolicyVersion: currentDataUsagePolicy?.versionNumber || '',
            agreedAt: consentTimestamp,
            ipAddress: String(oauthSignupConsent?.ipAddress || getRequestIpAddress(req)),
            userAgent: String(oauthSignupConsent?.userAgent || getRequestUserAgent(req))
          }
        });
        syncUserComplianceInBackground(user);
      }
    }

    const wasNewUser = req.session.firstLogin === true;
    const googleReturnTo = resolveSafeReturnTo(req.session.googleOAuthReturnTo);
    await startAuthenticatedSession(req, user);
    if (wasNewUser) {
      req.session.firstLogin = true;
      communicationService.notify('account.welcome', {
        email: { to: user.email, firstName: user.firstName || '', recipientUserId: user._id, metadata: { userId: String(user._id) } }
      }).catch(() => {});
    }
    syncProfileCompletionInBackground(user);

    if (googleReturnTo) {
      return res.redirect(googleReturnTo);
    }

    return redirectAfterLogin(req, res, user);
  } catch (error) {
    logger.error('Google OAuth callback error:', error);
    return res.redirect('/login?type=error&message=Google+sign-in+failed');
  }
});

// Verification email sent page
router.get('/verify-email-sent', (req, res) => {
  const email = req.query.email || '';
  res.render('auth/verify-email-sent', {
    email: email
  });
});

// Forgot Password Page
router.get('/forgot-password', (req, res) => {
  const prefillEmail = typeof req.query.email === 'string' ? req.query.email.trim().slice(0, 120) : '';
  res.render('auth/forgot-password', {
    error: null,
    success: null,
    prefillEmail
  });
});

// Forgot Password Form Handler
router.post('/forgot-password', requireCsrfProtection, forgotPasswordLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.render('auth/forgot-password', {
        error: null,
        success: 'If an account exists with that email, you will receive a password reset link shortly.',
        prefillEmail: email
      });
    }

    if (!user.canReceivePasswordResetEmail()) {
      return res.render('auth/forgot-password', {
        error: 'Too many password reset requests. Please try again later.',
        success: null,
        prefillEmail: email
      });
    }

    const resetToken = passwordService.generateResetToken();
    const hashedToken = passwordService.hashToken(resetToken);
    
    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          passwordResetToken: hashedToken,
          passwordResetExpires: new Date(Date.now() + passwordService.getResetTokenTtlMs())
        }
      }
    );

    await communicationService.notify('account.password_reset', {
      throwOnEmailFailure: true,
      email: {
        to: email,
        resetToken,
        firstName: user.firstName,
        recipientUserId: user._id,
        metadata: { userId: String(user._id) }
      }
    });

    res.render('auth/forgot-password', {
      error: null,
      success: 'Password reset link sent! Check your email.',
      prefillEmail: email
    });
  } catch (error) {
    logger.error('Forgot password error:', error);
    res.render('auth/forgot-password', {
      error: 'An error occurred. Please try again.',
      success: null,
      prefillEmail: req.body?.email || ''
    });
  }
});

// Reset Password Page (GET)
router.get('/reset-password/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const hashedToken = passwordService.hashToken(token);
    
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: Date.now() }
    });

    if (!user) {
      return res.render('auth/reset-password', {
        error: 'Password reset link is invalid or has expired.',
        success: null,
        token: null
      });
    }

    res.render('auth/reset-password', {
      error: null,
      success: null,
      token: token
    });
  } catch (error) {
    logger.error('Reset password page error:', error);
    res.render('auth/reset-password', {
      error: 'An error occurred. Please try again.',
      success: null,
      token: null
    });
  }
});

// Reset Password Form Handler (POST)
router.post('/reset-password/:token', requireCsrfProtection, async (req, res) => {
  try {
    const { token } = req.params;
    const { password, confirmPassword } = req.body;
    
    if (password !== confirmPassword) {
      return res.render('auth/reset-password', {
        error: 'Passwords do not match.',
        success: null,
        token: token
      });
    }

    if (!passwordService.validatePassword(password)) {
      return res.render('auth/reset-password', {
        error: 'Password must be at least 8 characters and include uppercase, lowercase, and number.',
        success: null,
        token: token
      });
    }

    const hashedToken = passwordService.hashToken(token);

    // Hash the new password before the atomic update so the token is cleared
    // and the password is set in a single round trip — eliminating the race
    // window where a concurrent request could reuse the same token.
    const newPasswordHash = await passwordService.hashPassword(password);

    const user = await User.findOneAndUpdate(
      {
        passwordResetToken: hashedToken,
        passwordResetExpires: { $gt: Date.now() }
      },
      {
        $set: {
          passwordHash: newPasswordHash,
          passwordResetToken: null,
          passwordResetExpires: null
        }
      },
      { new: false }
    );

    if (!user) {
      return res.render('auth/reset-password', {
        error: 'Password reset link is invalid or has expired.',
        success: null,
        token: null
      });
    }

    communicationService.notify('account.password_reset_confirmation', {
      email: {
        to: user.email,
        firstName: user.firstName,
        recipientUserId: user._id,
        metadata: { userId: String(user._id) }
      }
    })
      .catch(err => logger.error('Failed to send confirmation email:', err));

    res.render('auth/reset-password', {
      error: null,
      success: 'Password reset successful! Redirecting to login...',
      token: null,
      redirectToLogin: true
    });
  } catch (error) {
    logger.error('Reset password error:', error);
    res.render('auth/reset-password', {
      error: 'An error occurred. Please try again.',
      success: null,
      token: req.params.token
    });
  }
});

// Email Verification Handler - Handles all scenarios
router.get('/verify-email/:token', async (req, res) => {
  try {
    const { token } = req.params;
    const email = req.query.email || null;

    // SCENARIO 5: Handle null/malformed token
    if (!token || token.trim() === '') {
      logger.warn('[Email Verification] Empty token provided');
      return res.render('auth/verify-email-result', {
        success: false,
        message: 'Invalid verification link.',
        isOrganizer: false,
        showResendButton: true,
        email: email
      });
    }

    // Hash the token for database lookup
    const hashedToken = passwordService.hashToken(token);

    // Find user by verification token
    const user = await User.findOne({
      emailVerificationToken: hashedToken
    });

    // SCENARIO 4: Token doesn't exist in database
    if (!user) {
      logger.warn(`[Email Verification] Token not found in database: ${token.substring(0, 10)}...`);
      
      // SCENARIO 3 & 6: Check if email was provided and user exists with that email
      if (email) {
        const userByEmail = await User.findOne({ email: email.toLowerCase() });
        
        if (userByEmail) {
          // User exists - check if already verified
          if (userByEmail.emailVerified === true) {
            logger.info(`[Email Verification] Email already verified: ${email}`);
            return res.render('auth/verify-email-already-verified', {
              email: email,
              firstName: userByEmail.firstName
            });
          } else if (!userByEmail.emailVerificationToken) {
            // Token was cleared but email not verified - likely expired
            logger.info(`[Email Verification] Token expired/cleared for: ${email}`);
            return res.render('auth/verify-email-expired', {
              email: email
            });
          }
        }
      }

      // Generic invalid link response
      return res.render('auth/verify-email-result', {
        success: false,
        message: 'Invalid verification link.',
        isOrganizer: false,
        showResendButton: true,
        email: email
      });
    }

    // User found by token - now check expiration
    const now = Date.now();
    const expiresAt = user.emailVerificationExpires?.getTime?.() || user.emailVerificationExpires;

    // SCENARIO 2: Token exists but IS expired
    if (expiresAt && expiresAt < now) {
      logger.warn(`[Email Verification] Token expired for user: ${user.email}`);
      return res.render('auth/verify-email-expired', {
        email: user.email
      });
    }

    // SCENARIO 1: Valid token + Not expired → Verify email ✅
    logger.info(`[Email Verification] Successfully verified email: ${user.email}`);
    
    // Update user: mark as verified, clear token
    await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          emailVerified: true,
          emailVerificationToken: null,
          emailVerificationExpires: null
        }
      },
      { new: true }
    );

    // Signups that started from an event keep that destination. The session rotation below
    // clears it, and it exists only when the link opens in the browser used to sign up.
    const returnTo = user.role === 'organiser' ? null : resolveSafeReturnTo(req.session?.returnTo);

    // Rotate the anonymous session before establishing authenticated state.
    await startAuthenticatedSession(req, user);
    req.session.firstLogin = true;

    // Send welcome email (non-blocking)
    syncUserComplianceInBackground(user, 'email_verification');
    communicationService.notify('account.welcome', {
      email: { to: user.email, firstName: user.firstName || '', recipientUserId: user._id, metadata: { userId: String(user._id) } }
    }).catch(() => {});

    if (returnTo) return res.redirect(returnTo);

    // Redirect to the correct dashboard with welcome signal
    const dashboardPath = user.role === 'organiser' ? '/organizer/dashboard' : '/runner/dashboard';
    return res.redirect(`${dashboardPath}?welcome=1`);

  } catch (error) {
    logger.error('[Email Verification] Unexpected error:', error);
    res.status(500).render('auth/verify-email-result', {
      success: false,
      message: 'An error occurred during email verification. Please try again.',
      isOrganizer: false,
      showResendButton: true,
      email: req.query.email || null
    });
  }
});

router.post('/workspace/:workspace', requireAuth, requireCsrfProtection, async (req, res, next) => {
  try {
    const requestedWorkspace = String(req.params.workspace || '').trim();
    const user = await User.findById(req.session.userId)
      .select('role organizerStatus emailVerified accountStatus')
      .lean();
    if (user) {
      const { hasOrganizerWorkspaceAccess } = require('../services/event-access.service');
      user.canUseOrganizerWorkspace = await hasOrganizerWorkspaceAccess(user);
    }

    if (
      !['runner', 'organizer'].includes(requestedWorkspace) ||
      !user ||
      !canUseWorkspace(user, requestedWorkspace)
    ) {
      return res.status(403).render('error', {
        title: 'Workspace unavailable',
        status: 403,
        message: 'This workspace is not available for your account.'
      });
    }

    req.session.role = user.role;
    req.session.activeWorkspace = requestedWorkspace;
    return req.session.save((error) => {
      if (error) return next(error);
      return res.redirect(getWorkspaceDashboard(requestedWorkspace));
    });
  } catch (error) {
    return next(error);
  }
});

// Logout Handler (POST) - should already be at root level
router.post('/logout', requireCsrfProtection, (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      logger.error('Logout error:', err);
      return res.redirect('/');
    }
    res.clearCookie('connect.sid');
    res.clearCookie('hr.sid');
    res.redirect('/');
  });
});

// ============================================================================
// EMAIL RESEND VERIFICATION ROUTES
// ============================================================================

// Resend Verification Page
router.get('/resend-verification', (req, res) => {
  renderResendVerificationPage(req, res, {
    success: req.query.success || null,
    error: req.query.error || null,
    prefillEmail: req.query.email || ''
  });
});

// Resend Verification Form Handler
router.post('/resend-verification', requireCsrfProtection, resendVerificationLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!email || typeof email !== 'string') {
      return renderResendVerificationPage(req, res, {
        error: 'Email is required.',
        prefillEmail: ''
      });
    }

    const trimmedEmail = email;
    const user = await User.findOne({ email: trimmedEmail });

    if (user && !user.emailVerified) {
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const hashedToken = passwordService.hashToken(verificationToken);

      user.emailVerificationToken = hashedToken;
      user.emailVerificationExpires = verificationExpires;
      await user.save();

      await communicationService.notify('account.email_verification', {
        throwOnEmailFailure: true,
        email: {
          to: user.email,
          verificationToken,
          firstName: user.firstName,
          role: user.role,
          recipientUserId: user._id,
          metadata: { userId: String(user._id), role: user.role }
        }
      });
    }

    return renderResendVerificationPage(req, res, {
      success: 'If the account exists and still needs verification, a new link has been sent.',
      prefillEmail: trimmedEmail
    });

  } catch (error) {
    logger.error('Resend verification error:', error.message);

    return renderResendVerificationPage(req, res, {
      error: 'Something went wrong. Please try again later.',
      prefillEmail: req.body.email || ''
    });
  }
});

module.exports = router;
