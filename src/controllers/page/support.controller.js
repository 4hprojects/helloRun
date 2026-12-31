'use strict';

const { getSupportConfig } = require('../../config/support');

exports.getSupport = (req, res, next) => {
  const support = getSupportConfig();
  // Off means the app's standard not-found page.
  if (!support.pageEnabled) return next();

  const baseUrl = String(process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const canonicalUrl = baseUrl ? `${baseUrl}/support` : '';
  const heading = 'Support HelloRun | Help Us Build a Better Running Community';

  return res.render('pages/support', {
    title: heading,
    seo: {
      description: "Support HelloRun's running community and continued platform development through voluntary contributions, or help by sharing, joining events and providing feedback.",
      canonicalUrl,
      ogTitle: heading
    },
    support,
    shareUrl: canonicalUrl || 'https://hellorun.online/support'
  });
};
