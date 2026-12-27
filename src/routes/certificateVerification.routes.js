const express = require('express');
const router = express.Router();
const certificateVerificationController = require('../controllers/certificateVerification.controller');
const { getCertificateShareImage } = require('../controllers/page/share-card.controller');
const { requireCsrfProtection } = require('../middleware/csrf.middleware');
const { createRateLimiter } = require('../middleware/rate-limit.middleware');
const { getClientIpKey } = require('../utils/client-ip');

const verificationLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 60,
  message: 'Too many certificate verification attempts. Please try again later.',
  keyFn: (req) => `certificate-verify|${getClientIpKey(req)}`
});

const shareImageLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 60,
  message: 'Too many share image requests. Please try again later.',
  keyFn: (req) => `certificate-share-image|${getClientIpKey(req)}`
});

router.get('/certificates/verify', verificationLimiter, certificateVerificationController.getVerificationSearch);
router.post('/certificates/verify', verificationLimiter, requireCsrfProtection, certificateVerificationController.postVerificationSearch);
router.get('/certificates/verify/:certificateNumber', verificationLimiter, certificateVerificationController.getVerificationResult);
router.get('/certificates/verify/:certificateNumber/share-image.jpg', shareImageLimiter, getCertificateShareImage);

module.exports = router;
