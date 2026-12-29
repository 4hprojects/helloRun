const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const CertificateTemplate = require('../src/models/CertificateTemplate');
const { DESIGN, applyDesign } = require('../src/scripts/update-january-quest-certificate');

test('applies the January design and keeps the rest of the template', async () => {
  const template = new CertificateTemplate({
    eventId: new mongoose.Types.ObjectId(),
    content: { heading: 'Certificate of Completion', bodyText: 'old', signatureName: 'HelloRun' },
    assets: { organizerLogoUrl: 'logo' }
  });
  let saves = 0;
  template.save = async () => { saves += 1; };

  await applyDesign(template, { artworkUrl: 'art', badgeUrl: 'badge' });

  assert.equal(saves, 1);
  assert.equal(template.content.bodyText, DESIGN.bodyText);
  assert.equal(template.content.heading, 'Certificate of Completion');
  assert.equal(template.styleOptions.primaryColor, DESIGN.primaryColor);
  assert.equal(template.assets.eventArtworkUrl, 'art');
  assert.equal(template.assets.eventLogoUrl, 'badge');
  assert.equal(template.assets.organizerLogoUrl, 'logo');
  await assert.rejects(applyDesign(template, { artworkUrl: '', badgeUrl: 'badge' }), /required/);
});
