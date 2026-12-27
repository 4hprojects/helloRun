'use strict';

// Every share menu uses these options, in this order. Instagram has no web address that accepts
// a link, so its option hands over an image instead. See src/public/js/share-menu.js.

function buildShareLinks({ url, title, text } = {}) {
  const shareUrl = String(url || '');
  const shareTitle = String(title || 'HelloRun');
  const shareText = String(text || shareTitle);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  return {
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    x: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    whatsapp: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`,
    email: `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl}`)}`
  };
}

/** The image for a shared page sits below that page's own address, on the same site. */
function getShareImagePath(url) {
  try {
    const pathname = new URL(String(url || ''), 'https://hellorun.invalid').pathname.replace(/\/+$/, '');
    return pathname ? `${pathname}/share-image.jpg` : '';
  } catch (_) {
    return '';
  }
}

function buildShareMenu(input = {}) {
  const links = buildShareLinks(input);
  return {
    url: String(input.url || ''),
    title: String(input.title || 'HelloRun'),
    imagePath: getShareImagePath(input.url),
    options: [
      { key: 'instagram', label: 'Instagram', action: 'instagram' },
      { key: 'facebook', label: 'Facebook', href: links.facebook },
      { key: 'x', label: 'X', href: links.x },
      { key: 'linkedin', label: 'LinkedIn', href: links.linkedin },
      { key: 'whatsapp', label: 'WhatsApp', href: links.whatsapp },
      { key: 'email', label: 'Email', href: links.email },
      { key: 'copy', label: 'Copy link', action: 'copy' }
    ]
  };
}

module.exports = { buildShareLinks, buildShareMenu, getShareImagePath };
