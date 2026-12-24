require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Offers merch once to runners who registered before an event turned merch on.
 *
 *   node src/scripts/send-merch-offer.js --event <slug>           # dry run, counts only
 *   node src/scripts/send-merch-offer.js --event <slug> --apply   # send
 *
 * Names and email addresses are never printed. Running it again skips everyone already
 * offered. It needs the production email settings (RESEND_API_KEY, EMAIL_FROM, APP_URL,
 * SESSION_SECRET), because the unsubscribe links are signed.
 */

const mongoose = require('mongoose');
const Event = require('../models/Event');
const { sendMerchOffers } = require('../services/merch-offer.service');

function parseArgs(argv) {
  const at = argv.indexOf('--event');
  return { slug: at >= 0 ? String(argv[at + 1] || '') : '', isApply: argv.includes('--apply') };
}

async function main() {
  const { slug, isApply } = parseArgs(process.argv.slice(2));
  if (!slug || slug.startsWith('--')) throw new Error('Add --event <slug>.');
  if (isApply) {
    const missing = ['RESEND_API_KEY', 'EMAIL_FROM', 'APP_URL', 'SESSION_SECRET'].filter((name) => !process.env[name]);
    if (missing.length) throw new Error(`Missing settings: ${missing.join(', ')}`);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const event = await Event.findOne({ slug, isDeleted: { $ne: true } }).lean();
  if (!event) throw new Error('Event not found.');
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`);
  console.log(`Event: ${event.title}`);
  if (!event.merchOffersEnabled) throw new Error('Merch is not turned on for this event.');
  const counts = await sendMerchOffers({ event, audience: 'early', limit: 200, dryRun: !isApply });
  console.table(counts);
  console.log(isApply ? 'Finished.' : 'Dry run. Nothing was sent. "ready" is how many runners would get the email.');
}

if (require.main === module) {
  main()
    .catch((error) => { console.error(error.message); process.exitCode = 1; })
    .finally(() => mongoose.disconnect());
}

module.exports = { parseArgs };
