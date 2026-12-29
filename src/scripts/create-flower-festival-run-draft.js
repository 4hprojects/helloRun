require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Saves Flower Festival Run 2027 as a private draft; it cannot publish. Dry run unless --apply.
 *
 *   node src/scripts/create-flower-festival-run-draft.js [--apply] [--no-media]
 */

const { runDraftCli } = require('./create-accumulated-draft');
const { TITLE, SLUG, CERTIFICATE_COPY, buildFlowerFestivalDraft } = require('../content/events/flower-festival-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildDraft: buildFlowerFestivalDraft,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#173B2C', accentColor: '#FFB84D', secondaryAccentColor: '#2F6B4A' }
});

if (require.main === module) runDraftCli(EDITION);

module.exports = { EDITION };
