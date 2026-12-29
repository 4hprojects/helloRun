require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Saves Songkran Splash Run 2027 as a private draft; it cannot publish. Dry run unless --apply.
 *
 *   node src/scripts/create-songkran-splash-run-draft.js [--apply] [--no-media]
 */

const { runDraftCli } = require('./create-accumulated-draft');
const { TITLE, SLUG, CERTIFICATE_COPY, buildSongkranSplashRunDraft } = require('../content/events/songkran-splash-run-2027');

const EDITION = Object.freeze({
  title: TITLE,
  slug: SLUG,
  buildDraft: buildSongkranSplashRunDraft,
  certificateCopy: CERTIFICATE_COPY,
  certificateColors: { primaryColor: '#06363D', accentColor: '#D9772B', secondaryAccentColor: '#108A93' }
});

if (require.main === module) runDraftCli(EDITION);

module.exports = { EDITION };
