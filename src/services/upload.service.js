const crypto = require('node:crypto');
const multer = require('multer');
const logger = require('../utils/logger');
const { isActivityFileImportEnabled } = require('./ocr/ocr-config');
const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command
} = require('@aws-sdk/client-s3');
const sharp = require('sharp');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const {
  PRIVATE_RECEIPT_CATEGORY,
  buildPrivateReceiptUrl,
  extractPrivateReceiptKey,
  isPrivateReceiptKey
} = require('../utils/payment-receipt-key');

const DEFAULT_ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const DEFAULT_RESULT_ALLOWED_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_UPLOAD_BYTES = parseInt(process.env.UPLOAD_MAX_SIZE, 10) || 5242880;
const testObjectStore = new Map();
const PAYMENT_QR_CATEGORY = 'private/payment-methods';
const TEST_UPLOAD_BASE_URL = 'https://test-uploads.invalid';

const configuredAllowedMimes = String(
  process.env.ALLOWED_FILE_TYPES || process.env.UPLOAD_ALLOWED_TYPES || ''
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const allowedMimes = configuredAllowedMimes.length ? configuredAllowedMimes : DEFAULT_ALLOWED_MIMES;
const configuredResultAllowedMimes = String(
  process.env.RESULT_UPLOAD_ALLOWED_TYPES || process.env.UPLOAD_RESULT_ALLOWED_TYPES || ''
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);
const resultAllowedMimes = configuredResultAllowedMimes.length
  ? configuredResultAllowedMimes
  : DEFAULT_RESULT_ALLOWED_MIMES;

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and PDF files are allowed.'), false);
  },
  limits: {
    fileSize: MAX_UPLOAD_BYTES
  }
});

const resultProofUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    if (resultAllowedMimes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }
    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP files are allowed.'), false);
  },
  limits: {
    fileSize: MAX_UPLOAD_BYTES
  }
});

// Result imports. Kept separate from the image uploads: these are parsed in memory and
// never stored, so the type list and size limit are their own.
const RESULT_SHEET_MIMES = new Set([
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/octet-stream'
]);

const resultSheetUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    // Browsers disagree on the CSV mime type, so the extension is the tiebreaker.
    const hasSheetExtension = /\.(csv|xlsx|xls)$/i.test(file.originalname || '');
    if (RESULT_SHEET_MIMES.has(file.mimetype) && hasSheetExtension) {
      cb(null, true);
      return;
    }
    cb(new Error('Upload a .csv or .xlsx results file.'), false);
  },
  limits: {
    fileSize: MAX_UPLOAD_BYTES
  }
});

const brandingUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (allowedImageMimes.has(file.mimetype)) {
      cb(null, true);
      return;
    }
    const typeError = new Error('Invalid image type. Only JPEG, PNG, and WebP files are allowed.');
    typeError.fieldName = file.fieldname;
    cb(typeError, false);
  },
  limits: {
    fileSize: MAX_UPLOAD_BYTES
  }
});

const r2Config = {
  accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
  bucket: process.env.R2_BUCKET,
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  endpoint: process.env.R2_ENDPOINT
};

const r2Client = isR2Configured()
  ? new S3Client({
      region: 'auto',
      endpoint: r2Config.endpoint,
      forcePathStyle: true,
      credentials: {
        accessKeyId: r2Config.accessKeyId,
        secretAccessKey: r2Config.secretAccessKey
      }
    })
  : null;

exports.uploadOrganizerDocs = (req, res, next) => {
  const uploadFields = upload.fields([
    { name: 'idProof', maxCount: 1 },
    { name: 'businessProof', maxCount: 1 }
  ]);

  uploadFields(req, res, (err) => {
    handleMulterError(err, req, res, next);
  });
};

// One optional photo per registration package card. The builder caps packages at 10,
// and each card posts `registrationPackageImageFile_<cardIndex>`.
const MAX_REGISTRATION_PACKAGE_IMAGES = 10;
const REGISTRATION_PACKAGE_IMAGE_FIELD_PATTERN = /^registrationPackageImageFile_(\d+)$/;
exports.REGISTRATION_PACKAGE_IMAGE_FIELD_PATTERN = REGISTRATION_PACKAGE_IMAGE_FIELD_PATTERN;

/**
 * Collect uploaded package photos from a multer `fields()` result, keyed by builder
 * card index so routes can match them to normalized packages via `formIndex`.
 */
exports.getRegistrationPackageImageFiles = (files = {}) => {
  const byIndex = {};
  Object.entries(files || {}).forEach(([fieldName, list]) => {
    const match = REGISTRATION_PACKAGE_IMAGE_FIELD_PATTERN.exec(fieldName);
    if (!match || !Array.isArray(list) || !list[0]) return;
    byIndex[Number(match[1])] = list[0];
  });
  return byIndex;
};

exports.uploadEventBranding = (req, res, next) => {
  const uploadFields = brandingUpload.fields([
    { name: 'bannerImageFile', maxCount: 1 },
    { name: 'logoFile', maxCount: 1 },
    { name: 'posterImageFile', maxCount: 1 },
    { name: 'paymentQrImageFile', maxCount: 1 },
    { name: 'galleryImageFiles', maxCount: 12 },
    ...Array.from({ length: MAX_REGISTRATION_PACKAGE_IMAGES }, (_, index) => ({
      name: `registrationPackageImageFile_${index}`,
      maxCount: 1
    }))
  ]);

  uploadFields(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || null;
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Branding image exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Branding upload failed.';
    }
    next();
  });
};

exports.uploadCertificateAssets = (req, res, next) => {
  const uploadFields = brandingUpload.fields([
    { name: 'backgroundImageFile', maxCount: 1 },
    { name: 'organizerLogoFile', maxCount: 1 },
    { name: 'eventLogoFile', maxCount: 1 },
    { name: 'eventArtworkFile', maxCount: 1 },
    { name: 'signatureImageFile', maxCount: 1 },
    { name: 'sponsorLogoFiles', maxCount: 6 }
  ]);

  uploadFields(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || null;
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Certificate image exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Certificate asset upload failed.';
    }
    next();
  });
};

exports.uploadRaceBibArtwork = (req, res, next) => {
  const uploadFields = brandingUpload.fields([
    { name: 'artworkFile', maxCount: 1 },
    { name: 'partnerLogoFiles', maxCount: 3 }
  ]);
  uploadFields(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      next();
      return;
    }
    req.uploadError = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
      ? `Bib artwork exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
      : err.message || 'Bib artwork upload failed.';
    next();
  });
};

exports.uploadBlogAssets = (req, res, next) => {
  const uploadFields = brandingUpload.fields([
    { name: 'coverImageFile', maxCount: 1 },
    { name: 'galleryImageFiles', maxCount: 3 },
    { name: 'inlineImageFile', maxCount: 1 }
  ]);

  uploadFields(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || null;
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Blog image exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Blog upload failed.';
    }
    next();
  });
};

exports.uploadAvatarImage = (req, res, next) => {
  const avatarUpload = brandingUpload.single('avatarImageFile');
  avatarUpload(req, res, (err) => {
    if (!err) { req.uploadError = null; next(); return; }
    req.uploadError = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
      ? `Avatar image exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
      : (err.message || 'Avatar upload failed.');
    next();
  });
};

exports.uploadBadgeImage = (req, res, next) => {
  const badgeUpload = brandingUpload.single('badgeImageFile');
  badgeUpload(req, res, (err) => {
    if (!err) { req.uploadError = null; next(); return; }
    req.uploadError = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
      ? `Badge image exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
      : (err.message || 'Badge image upload failed.');
    next();
  });
};

exports.uploadPaymentProof = (req, res, next) => {
  const uploadSingle = upload.single('paymentProofFile');

  uploadSingle(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || 'paymentProofFile';
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Payment receipt exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Payment receipt upload failed.';
    }
    next();
  });
};

// Browsers send no useful MIME type for .fit or .tcx, so the parser checks the content.
const activityFileUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    if (file.fieldname === 'activityFile') {
      const allowed = /\.(fit|tcx)$/i.test(file.originalname || '');
      cb(allowed ? null : new Error('Upload a .FIT or .TCX activity file.'), allowed);
      return;
    }
    const allowed = resultAllowedMimes.includes(file.mimetype);
    cb(allowed ? null : new Error('Invalid file type. Only JPEG, PNG, and WebP files are allowed.'), allowed);
  },
  limits: {
    fileSize: MAX_UPLOAD_BYTES
  }
});

exports.uploadActivityFilePreview = (req, res, next) => {
  activityFileUpload.fields([{ name: 'activityFile', maxCount: 1 }])(req, res, (err) => {
    req.activityFile = req.files?.activityFile?.[0] || null;
    req.uploadError = null;
    if (err) {
      req.uploadError = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
        ? `Activity file exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
        : err.message || 'Activity file upload failed.';
    }
    next();
  });
};

exports.uploadResultProof = (req, res, next) => {
  const importEnabled = isActivityFileImportEnabled();
  const uploadSingle = importEnabled
    ? activityFileUpload.fields([{ name: 'resultProofFile', maxCount: 1 }, { name: 'activityFile', maxCount: 1 }])
    : resultProofUpload.single('resultProofFile');

  uploadSingle(req, res, (err) => {
    if (importEnabled) {
      req.file = req.files?.resultProofFile?.[0];
      req.activityFile = req.files?.activityFile?.[0] || null;
    }
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || 'resultProofFile';
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Run result evidence exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Run result evidence upload failed.';
    }
    next();
  });
};

// Admin Test OCR (/admin/ocr-training/platforms/test). Same type and size rules as run
// proofs; the buffer is processed in memory and never stored.
exports.uploadOcrTestImage = (req, res, next) => {
  resultProofUpload.single('ocrTestImage')(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      next();
      return;
    }
    const tooLarge = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE';
    req.uploadError = {
      status: tooLarge ? 413 : 400,
      code: tooLarge ? 'file_too_large' : 'invalid_upload',
      message: tooLarge
        ? `Screenshot exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
        : 'Upload a JPEG, PNG or WebP screenshot.'
    };
    next();
  });
};

exports.uploadResultSheet = (req, res, next) => {
  const uploadSingle = resultSheetUpload.single('resultsFile');

  uploadSingle(req, res, (err) => {
    if (!err) {
      req.uploadError = null;
      req.uploadErrorField = null;
      next();
      return;
    }
    req.uploadErrorField = err.field || err.fieldName || 'resultsFile';
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      req.uploadError = `Results file exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`;
    } else {
      req.uploadError = err.message || 'Results file upload failed.';
    }
    next();
  });
};

exports.uploadOrganizerDocsToR2 = async ({ userId, idProofFile, businessProofFile }) => {
  assertR2Configured();

  const idProof = idProofFile
    ? await uploadFileToR2({
        userId,
        file: idProofFile,
        category: 'organizer-docs/id-proof',
        label: 'id-proof'
      })
    : null;
  const businessProof = businessProofFile
    ? await uploadFileToR2({
        userId,
        file: businessProofFile,
        category: 'organizer-docs/business-proof',
        label: 'business-proof'
      })
    : null;

  return { idProof, businessProof };
};

// Artwork for one edition's badges. The caller points the event badge rows at the result.
exports.uploadEventBadgeImageToR2 = async ({ userId, label, file }) => {
  assertR2Configured();
  return uploadFileToR2({
    userId, file, category: 'event-branding/badge', label, convertImagesToWebp: false
  });
};

// Link-preview image. Kept in its original format because some crawlers still reject WebP.
exports.uploadEventSocialImageToR2 = async ({ userId, slug, file }) => {
  assertR2Configured();
  return uploadFileToR2({
    userId,
    file,
    category: 'event-branding/social',
    label: slug ? `${slug}-social` : 'social',
    convertImagesToWebp: false
  });
};

exports.uploadEventHeroPhotosToR2 = async ({ userId, slug, wideFile, phoneFile }) => {
  assertR2Configured();
  const upload = (file, size) => uploadFileToR2({
    userId, file, category: 'event-branding/hero', label: `${slug}-hero-${size}`, convertImagesToWebp: false
  });
  const wide = await upload(wideFile, 'wide');
  try {
    return { wide, phone: await upload(phoneFile, 'phone') };
  } catch (error) {
    await exports.deleteObjects([wide.key]).catch(() => {});
    throw error;
  }
};

exports.uploadEventBrandingToR2 = async ({
  userId,
  slug,
  bannerImageFile,
  logoFile,
  posterImageFile,
  paymentQrImageFile,
  galleryImageFiles,
  packageImageFiles,
  merchandiseImageFiles
}) => {
  assertR2Configured();

  const safeSlug = slug
    ? String(slug).replace(/[^a-z0-9_-]/gi, '-').toLowerCase().replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
    : null;

  const result = {};
  const uploadedKeys = [];

  try {
    if (bannerImageFile) {
      result.banner = await uploadFileToR2({
        userId,
        file: bannerImageFile,
        category: 'event-branding/banner',
        label: safeSlug ? `${safeSlug}-banner` : 'banner'
      });
      uploadedKeys.push(result.banner.key);
    }

    if (logoFile) {
      result.logo = await uploadFileToR2({
        userId,
        file: logoFile,
        category: 'event-branding/logo',
        label: safeSlug ? `${safeSlug}-logo` : 'logo'
      });
      uploadedKeys.push(result.logo.key);

      const badgeBuffer = await createCircularBadgeImage(logoFile.buffer);
      result.badgeImage = await uploadFileToR2({
        userId,
        file: {
          buffer: badgeBuffer,
          mimetype: 'image/webp',
          originalname: `${safeSlug || 'event'}-badge.webp`
        },
        category: 'event-branding/badge',
        label: safeSlug ? `${safeSlug}-badge` : 'badge'
      });
      uploadedKeys.push(result.badgeImage.key);
    }

    if (posterImageFile) {
      result.poster = await uploadFileToR2({
        userId,
        file: posterImageFile,
        category: 'event-branding/poster',
        label: safeSlug ? `${safeSlug}-poster` : 'poster'
      });
      uploadedKeys.push(result.poster.key);
    }

    if (paymentQrImageFile) {
      result.paymentQr = await uploadFileToR2({
        userId,
        file: paymentQrImageFile,
        category: 'event-payments/qr',
        label: safeSlug ? `${safeSlug}-payment-qr` : 'payment-qr'
      });
      uploadedKeys.push(result.paymentQr.key);
    }

    const galleryFiles = Array.isArray(galleryImageFiles) ? galleryImageFiles : [];
    if (galleryFiles.length) {
      result.gallery = [];
      for (const [i, galleryFile] of galleryFiles.entries()) {
        // eslint-disable-next-line no-await-in-loop
        const uploadedGallery = await uploadFileToR2({
          userId,
          file: galleryFile,
          category: 'event-branding/gallery',
          label: safeSlug ? `${safeSlug}-gallery-${i + 1}` : `gallery-${i + 1}`
        });
        result.gallery.push(uploadedGallery);
        uploadedKeys.push(uploadedGallery.key);
      }
    }

    const packageEntries = Object.entries(packageImageFiles || {});
    if (packageEntries.length) {
      result.packageImages = {};
      for (const [cardIndex, packageFile] of packageEntries) {
        // eslint-disable-next-line no-await-in-loop
        const uploadedPackage = await uploadFileToR2({
          userId,
          file: packageFile,
          category: 'event-branding/package',
          label: safeSlug ? `${safeSlug}-package-${Number(cardIndex) + 1}` : `package-${Number(cardIndex) + 1}`
        });
        result.packageImages[cardIndex] = uploadedPackage;
        uploadedKeys.push(uploadedPackage.key);
      }
    }

    const merchandiseFiles = Array.isArray(merchandiseImageFiles) ? merchandiseImageFiles : [];
    if (merchandiseFiles.length) {
      result.merchandiseImages = [];
      for (const [i, merchandiseFile] of merchandiseFiles.entries()) {
        // eslint-disable-next-line no-await-in-loop
        const uploadedMerchandise = await uploadFileToR2({
          userId,
          file: merchandiseFile,
          category: 'event-branding/merchandise',
          label: safeSlug ? `${safeSlug}-merchandise-${i + 1}` : `merchandise-${i + 1}`
        });
        result.merchandiseImages.push(uploadedMerchandise);
        uploadedKeys.push(uploadedMerchandise.key);
      }
    }
  } catch (error) {
    await exports.deleteObjects(uploadedKeys);
    throw error;
  }

  return result;
};

async function createCircularBadgeImage(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Event logo buffer is required to generate badge artwork.');
  }

  const circleMask = Buffer.from(
    '<svg width="512" height="512"><circle cx="256" cy="256" r="256" fill="white"/></svg>'
  );

  return sharp(buffer)
    .rotate()
    .resize(512, 512, { fit: 'cover', position: 'centre' })
    .composite([{ input: circleMask, blend: 'dest-in' }])
    .webp({ quality: 82 })
    .toBuffer();
}

exports._createCircularBadgeImage = createCircularBadgeImage;

exports.uploadCertificateAssetsToR2 = async ({
  userId,
  eventId,
  backgroundImageFile,
  organizerLogoFile,
  eventLogoFile,
  eventArtworkFile,
  signatureImageFile,
  sponsorLogoFiles
}) => {
  assertR2Configured();
  const safeEventId = String(eventId || 'event').replace(/[^a-z0-9_-]/gi, '-').slice(0, 80);
  const result = {};

  if (backgroundImageFile) {
    result.background = await uploadFileToR2({
      userId,
      file: backgroundImageFile,
      category: `events/${safeEventId}/certificate-assets/backgrounds`,
      label: 'certificate-background'
    });
  }
  if (organizerLogoFile) {
    result.organizerLogo = await uploadFileToR2({
      userId,
      file: organizerLogoFile,
      category: `events/${safeEventId}/certificate-assets/logos`,
      label: 'organizer-logo'
    });
  }
  if (eventLogoFile) {
    result.eventLogo = await uploadFileToR2({
      userId,
      file: eventLogoFile,
      category: `events/${safeEventId}/certificate-assets/logos`,
      label: 'event-logo'
    });
  }
  if (eventArtworkFile) {
    result.eventArtwork = await uploadFileToR2({
      userId,
      file: eventArtworkFile,
      category: `events/${safeEventId}/certificate-assets/artwork`,
      label: 'event-artwork'
    });
  }
  if (signatureImageFile) {
    result.signature = await uploadFileToR2({
      userId,
      file: signatureImageFile,
      category: `events/${safeEventId}/certificate-assets/signatures`,
      label: 'signature'
    });
  }

  const sponsorFiles = Array.isArray(sponsorLogoFiles) ? sponsorLogoFiles : [];
  if (sponsorFiles.length) {
    result.sponsorLogos = [];
    for (const [index, file] of sponsorFiles.entries()) {
      // eslint-disable-next-line no-await-in-loop
      const uploaded = await uploadFileToR2({
        userId,
        file,
        category: `events/${safeEventId}/certificate-assets/sponsors`,
        label: `sponsor-${index + 1}`
      });
      result.sponsorLogos.push(uploaded);
    }
  }

  return result;
};

exports.uploadRaceBibArtworkToR2 = async ({ userId, eventId, file }) => {
  if (!file?.buffer) throw new Error('Choose an artwork image.');
  const metadata = await sharp(file.buffer, { failOn: 'error', limitInputPixels: 40_000_000 }).metadata();
  const expectedFormats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
  if (!expectedFormats[file.mimetype] || metadata.format !== expectedFormats[file.mimetype]) {
    throw new Error('Bib artwork file contents do not match its image type.');
  }
  if (!metadata.width || !metadata.height || metadata.width < 600 || metadata.height < 360) {
    throw new Error('Bib artwork must be at least 600 × 360 pixels.');
  }
  if (metadata.width * metadata.height > 40_000_000) {
    throw new Error('Bib artwork has too many pixels.');
  }
  return uploadFileToR2({
    userId,
    file,
    category: `events/${String(eventId).replace(/[^a-z0-9_-]/gi, '-')}/bib-assets/artwork`,
    label: 'race-bib-artwork'
  });
};

exports.uploadRaceBibPartnerLogosToR2 = async ({ userId, eventId, files = [] }) => {
  if (!files.length) throw new Error('Choose at least one partner logo.');
  if (files.length > 3) throw new Error('A bib supports up to three partner logos.');
  const uploaded = [];
  for (const [index, file] of files.entries()) {
    const metadata = await sharp(file.buffer, { failOn: 'error', limitInputPixels: 20_000_000 }).metadata();
    const expectedFormats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
    if (!expectedFormats[file.mimetype] || metadata.format !== expectedFormats[file.mimetype]) {
      throw new Error(`Partner logo ${index + 1} contents do not match its image type.`);
    }
    if (!metadata.width || !metadata.height || metadata.width < 64 || metadata.height < 64) {
      throw new Error(`Partner logo ${index + 1} must be at least 64 × 64 pixels.`);
    }
    if (metadata.width * metadata.height > 20_000_000) {
      throw new Error(`Partner logo ${index + 1} has too many pixels.`);
    }
    // eslint-disable-next-line no-await-in-loop
    uploaded.push(await uploadFileToR2({
      userId,
      file,
      category: `events/${String(eventId).replace(/[^a-z0-9_-]/gi, '-')}/bib-assets/partners`,
      label: `race-bib-partner-${index + 1}`
    }));
  }
  return uploaded;
};

exports.uploadBlogCoverToR2 = async ({ userId, coverImageFile }) => {
  assertR2Configured();
  if (!coverImageFile) {
    throw new Error('Cover image file is required.');
  }
  return uploadFileToR2({
    userId,
    file: coverImageFile,
    category: 'blog/covers'
  });
};

exports.uploadBlogGalleryToR2 = async ({ userId, galleryImageFiles }) => {
  assertR2Configured();
  const galleryFiles = Array.isArray(galleryImageFiles) ? galleryImageFiles : [];
  if (!galleryFiles.length) {
    return [];
  }

  const uploads = [];
  try {
    for (const galleryImageFile of galleryFiles) {
      // eslint-disable-next-line no-await-in-loop
      const uploaded = await uploadFileToR2({
        userId,
        file: galleryImageFile,
        category: 'blog/gallery'
      });
      uploads.push(uploaded);
    }
  } catch (error) {
    await exports.deleteObjects(uploads.map((item) => item.key));
    throw error;
  }
  return uploads;
};

exports.uploadBlogInlineToR2 = async ({ userId, inlineImageFile }) => {
  assertR2Configured();
  if (!inlineImageFile) {
    throw new Error('Inline image file is required.');
  }
  return uploadFileToR2({
    userId,
    file: inlineImageFile,
    category: 'blog/inline'
  });
};

exports.uploadPaymentProofToR2 = async ({ userId, paymentProofFile }) => {
  assertR2Configured();
  if (!paymentProofFile) {
    throw new Error('Payment receipt file is required.');
  }
  return uploadFileToR2({
    userId,
    file: paymentProofFile,
    category: PRIVATE_RECEIPT_CATEGORY,
    // The original file name can hold a name or an account number.
    label: 'receipt',
    isPrivate: true
  });
};

/**
 * Bucket for payment receipts. Without PAYMENT_RECEIPT_R2_BUCKET they stay in the main
 * bucket: no page shows their public address, but only a bucket with no public domain
 * makes them truly private.
 */
function getReceiptBucketName() {
  return String(process.env.PAYMENT_RECEIPT_R2_BUCKET || r2Config.bucket || '').trim();
}

function isMissingObjectError(error) {
  return ['NoSuchKey', 'NotFound'].includes(error?.code) || ['NoSuchKey', 'NotFound'].includes(error?.name);
}
exports.isMissingObjectError = isMissingObjectError;

/** Read a private receipt. Also finds receipts stored before a separate bucket was set. */
exports.readPaymentReceipt = async (key) => {
  if (!isPrivateReceiptKey(key)) throw new Error('A private receipt key is required.');
  const bucket = getReceiptBucketName();
  try {
    return await exports.getObjectBufferFromR2(key, { bucket });
  } catch (error) {
    if (bucket === r2Config.bucket || !isMissingObjectError(error)) throw error;
    return exports.getObjectBufferFromR2(key);
  }
};

/** Payment QR images can hold an account number, so they are kept with the private receipts. */
exports.uploadPaymentMethodQr = async ({ eventId, code, buffer }) => {
  assertR2Configured();
  const { key } = await uploadFileToR2({
    userId: eventId,
    file: { buffer, originalname: `${code}.png`, mimetype: 'image/png' },
    category: PAYMENT_QR_CATEGORY,
    label: code,
    convertImagesToWebp: false,
    isPrivate: true
  });
  return key;
};

exports.readPaymentMethodQr = async (key) => {
  if (!String(key || '').includes(`${PAYMENT_QR_CATEGORY}/`)) throw new Error('A payment QR key is required.');
  return exports.getObjectBufferFromR2(key, { bucket: getReceiptBucketName() });
};

/** True only when receipts have their own bucket, separate from public files. */
exports.hasPrivateReceiptBucket = () => {
  const bucket = getReceiptBucketName();
  return Boolean(bucket) && bucket !== r2Config.bucket;
};

/** Copy an old public receipt into private storage. The original is left in place. */
exports.copyReceiptToPrivateStorage = async ({ key, ownerId }) => {
  const buffer = await exports.getObjectBufferFromR2(key);
  return uploadFileToR2({
    userId: ownerId,
    file: { buffer, originalname: key },
    category: PRIVATE_RECEIPT_CATEGORY,
    label: 'receipt',
    convertImagesToWebp: false,
    isPrivate: true
  });
};

exports.uploadResultProofToR2 = async ({ userId, resultProofFile }) => {
  assertR2Configured();
  if (!resultProofFile) {
    throw new Error('Run result evidence file is required.');
  }
  return uploadFileToR2({
    userId,
    file: resultProofFile,
    category: 'results/proofs'
  });
};

exports.uploadBufferToR2 = async ({ userId, buffer, contentType, category, fileName }) => {
  assertR2Configured();
  if (!buffer || !Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Binary file buffer is required.');
  }

  const extension = getSafeExtension(fileName || 'file.bin');
  const originalBase = String(fileName || 'file').replace(/\.[^.]+$/, '');
  const sanitizedBase = originalBase.replace(/[^a-z0-9_-]/gi, '_').toLowerCase().slice(0, 80) || 'file';
  const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const baseCategory = String(category || 'misc/files').replace(/^\/+|\/+$/g, '');
  const scopedCategory = scopeCategoryForSmokeTests(baseCategory);
  const key = `${scopedCategory}/${String(userId || 'unknown')}/${uniqueSuffix}-${sanitizedBase}${extension}`;

  if (usesTestObjectStore()) {
    testObjectStore.set(key, Buffer.from(buffer));
    return { key, url: buildPublicUrl(key) };
  }

  await r2Client.send(
    new PutObjectCommand({
      Bucket: r2Config.bucket,
      Key: key,
      Body: buffer,
      ContentType: String(contentType || 'application/octet-stream')
    })
  );

  return {
    key,
    url: buildPublicUrl(key)
  };
};

exports.deleteObjects = async (keys = []) => {
  if (usesTestObjectStore()) {
    for (const key of keys) testObjectStore.delete(String(key || '').trim());
    return;
  }
  if (!r2Client || !r2Config.bucket) return;

  const validKeys = keys
    .map((key) => String(key || '').trim())
    .filter(Boolean);

  await Promise.all(
    validKeys.map(async (key) => {
      const buckets = isPrivateReceiptKey(key)
        ? new Set([getReceiptBucketName(), r2Config.bucket])
        : new Set([r2Config.bucket]);
      try {
        for (const bucket of buckets) {
          // eslint-disable-next-line no-await-in-loop
          await r2Client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        }
      } catch (error) {
        logger.error(`[R2] Failed to delete object ${key}:`, error.message);
      }
    })
  );
};

exports.listObjectKeysByPrefix = async (prefix) => {
  if (usesTestObjectStore()) {
    const safePrefix = String(prefix || '').trim().replace(/^\/+/, '');
    return safePrefix
      ? [...testObjectStore.keys()].filter((key) => key.startsWith(safePrefix))
      : [];
  }
  if (!r2Client || !r2Config.bucket) return [];

  const safePrefix = String(prefix || '').trim().replace(/^\/+/, '');
  if (!safePrefix) return [];

  const keys = new Set();
  for (const bucket of new Set([r2Config.bucket, getReceiptBucketName()])) {
    let continuationToken;
    do {
      // eslint-disable-next-line no-await-in-loop
      const response = await r2Client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: safePrefix,
          ContinuationToken: continuationToken
        })
      );

      const objects = Array.isArray(response.Contents) ? response.Contents : [];
      for (const object of objects) {
        const key = String(object?.Key || '').trim();
        if (key) keys.add(key);
      }

      continuationToken = response.IsTruncated ? response.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  return [...keys];
};

exports.extractObjectKeyFromPublicUrl = (urlValue) => {
  const fullUrl = String(urlValue || '').trim();
  if (!fullUrl) return '';

  const receiptKey = extractPrivateReceiptKey(fullUrl);
  if (receiptKey) return receiptKey;

  if (usesTestObjectStore() && fullUrl.startsWith(`${TEST_UPLOAD_BASE_URL}/`)) {
    return decodeURIComponent(fullUrl.slice(TEST_UPLOAD_BASE_URL.length + 1));
  }

  const customBase = String(process.env.R2_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  if (customBase && fullUrl.startsWith(`${customBase}/`)) {
    return fullUrl.slice(customBase.length + 1);
  }

  const endpoint = String(r2Config.endpoint || '').trim().replace(/\/+$/, '');
  if (endpoint && r2Config.bucket) {
    const bucketPrefix = `${endpoint}/${r2Config.bucket}/`;
    if (fullUrl.startsWith(bucketPrefix)) {
      return fullUrl.slice(bucketPrefix.length);
    }
  }

  return '';
};

exports.getSignedReadUrlFromR2 = async (key, options = {}) => {
  assertR2Configured();
  const safeKey = String(key || '').trim().replace(/^\/+/, '');
  if (!safeKey) {
    throw new Error('R2 object key is required.');
  }

  if (usesTestObjectStore()) {
    if (!testObjectStore.has(safeKey)) throw createMissingTestObjectError(safeKey);
    return `${TEST_UPLOAD_BASE_URL}/${encodeURI(safeKey)}`;
  }

  const commandInput = {
    Bucket: String(options.bucket || r2Config.bucket),
    Key: safeKey
  };

  if (options.contentDisposition) {
    commandInput.ResponseContentDisposition = String(options.contentDisposition);
  }
  if (options.contentType) {
    commandInput.ResponseContentType = String(options.contentType);
  }

  return getSignedUrl(r2Client, new GetObjectCommand(commandInput), {
    expiresIn: Number(options.expiresIn || 300)
  });
};

/**
 * Read one object into memory with a byte ceiling (server OCR re-reads stored proofs).
 * Rejects before buffering past `maxBytes` so a large object cannot exhaust memory.
 */
exports.getObjectBufferFromR2 = async (key, options = {}) => {
  assertR2Configured();
  const safeKey = String(key || '').trim().replace(/^\/+/, '');
  if (!safeKey) throw new Error('R2 object key is required.');
  const maxBytes = Number(options.maxBytes || MAX_UPLOAD_BYTES * 2);
  if (usesTestObjectStore()) {
    const stored = testObjectStore.get(safeKey);
    if (!stored) throw createMissingTestObjectError(safeKey);
    if (stored.length > maxBytes) {
      const error = new Error('Stored object exceeds the allowed size.');
      error.code = 'object_too_large';
      throw error;
    }
    return Buffer.from(stored);
  }
  const response = await r2Client.send(new GetObjectCommand({
    Bucket: String(options.bucket || r2Config.bucket),
    Key: safeKey
  }));
  const declared = Number(response.ContentLength || 0);
  if (declared && declared > maxBytes) {
    const error = new Error('Stored object exceeds the allowed size.');
    error.code = 'object_too_large';
    throw error;
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of response.Body) {
    total += chunk.length;
    if (total > maxBytes) {
      if (typeof response.Body.destroy === 'function') response.Body.destroy();
      const error = new Error('Stored object exceeds the allowed size.');
      error.code = 'object_too_large';
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

/**
 * Store an object that must never be linked publicly (OCR crops, model artifacts, logs).
 * Returns only the key: callers read it back with getSignedReadUrlFromR2 or
 * getObjectBufferFromR2. Set OCR_R2_BUCKET to keep these in a bucket with no public
 * domain; otherwise they share the main bucket under unguessable keys.
 */
exports.putPrivateObjectToR2 = async ({ key, body, contentType }) => {
  assertR2Configured();
  const safeKey = String(key || '').trim().replace(/^\/+/, '');
  if (!safeKey || safeKey.includes('..')) throw new Error('A safe R2 object key is required.');
  if (usesTestObjectStore()) {
    testObjectStore.set(safeKey, Buffer.from(body));
    return { key: safeKey, bucket: exports.getPrivateBucketName() };
  }
  await r2Client.send(new PutObjectCommand({
    Bucket: exports.getPrivateBucketName(),
    Key: safeKey,
    Body: body,
    ContentType: String(contentType || 'application/octet-stream')
  }));
  return { key: safeKey, bucket: exports.getPrivateBucketName() };
};

exports.getPrivateBucketName = () => String(
  process.env.OCR_R2_BUCKET || r2Config.bucket || (usesTestObjectStore() ? 'test-object-store' : '')
).trim();

exports.deletePrivateObjectFromR2 = async (key) => {
  assertR2Configured();
  const safeKey = String(key || '').trim().replace(/^\/+/, '');
  if (!safeKey) return;
  if (usesTestObjectStore()) {
    testObjectStore.delete(safeKey);
    return;
  }
  await r2Client.send(new DeleteObjectCommand({ Bucket: exports.getPrivateBucketName(), Key: safeKey }));
};

function handleMulterError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: `File size exceeds ${(MAX_UPLOAD_BYTES / 1024 / 1024).toFixed(0)}MB limit.`
      });
    }
    return res.status(400).json({
      success: false,
      message: `Upload error: ${err.message}`
    });
  }
  if (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  next();
}

async function uploadFileToR2({ userId, file, category, label, convertImagesToWebp = true, isPrivate = false }) {
  if (!file || !file.buffer || !file.originalname) {
    throw new Error('Invalid file payload.');
  }

  const normalizedFile = await normalizeFileForUpload(file, { convertImagesToWebp });
  const extension = normalizedFile.extension || getSafeExtension(file.originalname);
  let sanitizedBase;
  if (label) {
    sanitizedBase = String(label).replace(/[^a-z0-9_-]/gi, '-').toLowerCase().replace(/-+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'file';
  } else {
    const originalBase = String(file.originalname).replace(/\.[^.]+$/, '');
    sanitizedBase = originalBase.replace(/[^a-z0-9_-]/gi, '_').toLowerCase().slice(0, 80) || 'file';
  }
  const uniqueSuffix = isPrivate ? crypto.randomUUID() : `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
  const scopedCategory = scopeCategoryForSmokeTests(String(category || 'misc/files'));
  const key = `${scopedCategory}/${String(userId || 'unknown')}/${uniqueSuffix}-${sanitizedBase}${extension}`;

  if (usesTestObjectStore()) {
    testObjectStore.set(key, Buffer.from(normalizedFile.buffer));
    return { key, url: isPrivate ? buildPrivateReceiptUrl(key) : buildPublicUrl(key) };
  }

  await r2Client.send(
    new PutObjectCommand({
      Bucket: isPrivate ? getReceiptBucketName() : r2Config.bucket,
      Key: key,
      Body: normalizedFile.buffer,
      ContentType: normalizedFile.contentType
    })
  );

  return {
    key,
    url: isPrivate ? buildPrivateReceiptUrl(key) : buildPublicUrl(key)
  };
}

// Magic-byte signatures for uploads before storage or Sharp re-encoding.
// The multer fileFilter only sees the client-supplied MIME type, which is spoofable;
// this confirms the bytes actually match the declared type before they reach R2.
const MAGIC_BYTE_CHECKS = {
  'application/pdf': (buffer) => buffer.subarray(0, 5).toString('latin1') === '%PDF-',
  'image/webp': (buffer) =>
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP',
  'image/jpeg': (buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  'image/png': (buffer) => buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
};

function assertDeclaredTypeMatchesBytes(file) {
  const check = MAGIC_BYTE_CHECKS[String(file.mimetype || '')];
  if (!check) return;
  const buffer = file.buffer || Buffer.alloc(0);
  if (buffer.length < 12 || !check(buffer)) {
    throw new Error(`File content does not match the declared type (${file.mimetype}).`);
  }
}

async function normalizeFileForUpload(file, options = {}) {
  assertDeclaredTypeMatchesBytes(file);
  const shouldConvertImage = options.convertImagesToWebp !== false
    && String(file.mimetype || '').startsWith('image/')
    && file.mimetype !== 'image/webp';

  if (!shouldConvertImage) {
    return {
      buffer: file.buffer,
      contentType: file.mimetype,
      extension: getExtensionForContentType(file.mimetype) || getSafeExtension(file.originalname)
    };
  }

  const buffer = await sharp(file.buffer)
    .rotate()
    .webp({ quality: 82 })
    .toBuffer();

  return {
    buffer,
    contentType: 'image/webp',
    extension: '.webp'
  };
}

exports._normalizeFileForUpload = normalizeFileForUpload;

function buildPublicUrl(key) {
  if (usesTestObjectStore()) {
    return `${TEST_UPLOAD_BASE_URL}/${encodeURI(key)}`;
  }
  const customBase = String(process.env.R2_PUBLIC_BASE_URL || '').trim();
  if (customBase) {
    return `${customBase.replace(/\/+$/, '')}/${key}`;
  }

  throw new Error('Cannot build public URL for R2 object. Set R2_PUBLIC_BASE_URL to a public bucket URL or custom domain.');
}

function getSafeExtension(fileName) {
  const parts = String(fileName || '').split('.');
  if (parts.length < 2) return '';
  const ext = parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '');
  return ext ? `.${ext}` : '';
}

function getExtensionForContentType(contentType) {
  switch (String(contentType || '').toLowerCase()) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'application/pdf':
      return '.pdf';
    default:
      return '';
  }
}

function scopeCategoryForSmokeTests(category) {
  const safeCategory = String(category || 'misc/files').replace(/^\/+|\/+$/g, '');
  const runId = getSmokeTestRunId();
  if (!runId) return safeCategory;
  return `smoke-tests/${runId}/${safeCategory}`;
}

function getSmokeTestRunId() {
  if (process.env.SMOKE_TEST_OBJECT_PREFIX === '0') return '';
  const runId = String(process.env.SMOKE_TEST_RUN_ID || '').trim();
  return runId.replace(/[^a-zA-Z0-9._-]/g, '-');
}

exports._scopeCategoryForSmokeTests = scopeCategoryForSmokeTests;

function isR2Configured() {
  return Boolean(
    r2Config.accountId &&
      r2Config.bucket &&
      r2Config.accessKeyId &&
      r2Config.secretAccessKey &&
      r2Config.endpoint
  );
}

function usesTestObjectStore() {
  return process.env.NODE_ENV === 'test' && process.env.TEST_UPLOAD_STORAGE === 'memory';
}

function createMissingTestObjectError(key) {
  const error = new Error(`Test object does not exist: ${key}`);
  error.code = 'NoSuchKey';
  return error;
}

function assertR2Configured() {
  if (!isR2Configured() && !usesTestObjectStore()) {
    throw new Error(
      'R2 is not fully configured. Set CLOUDFLARE_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_ENDPOINT.'
    );
  }
}

// Multer parses multipart bodies after the global operator-key guard has run, and it builds
// nested objects from field names such as `email[$ne]`. Re-check the parsed body here so
// every multipart route gets the same protection as JSON and form posts.
const { findOperatorKey, rejectOperatorKey } = require('../middleware/operator-key-guard.middleware');

const MULTIPART_UPLOAD_MIDDLEWARE = [
  'uploadOrganizerDocs',
  'uploadEventBranding',
  'uploadCertificateAssets',
  'uploadBlogAssets',
  'uploadAvatarImage',
  'uploadBadgeImage',
  'uploadPaymentProof',
  'uploadResultProof',
  'uploadActivityFilePreview',
  'uploadResultSheet',
  'uploadOcrTestImage'
];

for (const name of MULTIPART_UPLOAD_MIDDLEWARE) {
  const parseMultipart = exports[name];
  exports[name] = (req, res, next) => parseMultipart(req, res, (err) => {
    if (err) return next(err);
    if (findOperatorKey(req.body)) return rejectOperatorKey(req, res);
    return next();
  });
}

exports.MULTIPART_UPLOAD_MIDDLEWARE = MULTIPART_UPLOAD_MIDDLEWARE;
