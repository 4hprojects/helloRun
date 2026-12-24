require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Loads the payment QR codes and account details that runners see on their payment page.
 *
 *   node src/scripts/set-event-payment-methods.js --event <slug> --dir <folder>           # dry run
 *   node src/scripts/set-event-payment-methods.js --event <slug> --dir <folder> --apply   # write
 *   node src/scripts/set-event-payment-methods.js --event <slug> --restore <backup.json> [--apply]
 *
 * The folder must be outside this repository. It holds methods.json and the QR images:
 *   [{ "code": "bank", "label": "Bank", "payeeName": "…", "accountNumber": "…", "qrFile": "bank.png" }]
 *
 * Only the last 4 digits of an account number are printed. The backup holds full numbers,
 * so it is written to the same folder and never to the repository. Replaced QR images are
 * kept so a restore works.
 */

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const sharp = require('sharp');
const Event = require('../models/Event');
const uploadService = require('../services/upload.service');

const ROOT = path.resolve(__dirname, '../..');
const MIN_QR_SIZE = 600;

const maskNumber = (value) => (value ? `ends in ${String(value).slice(-4)}` : 'none');

function describeMethods(methods = []) {
  return methods.map((method) => ({
    code: method.code,
    label: method.label,
    account: maskNumber(method.accountNumber),
    hasQr: Boolean(method.qrImageKey || method.qrBuffer),
    isEnabled: method.isEnabled !== false
  }));
}

function resolvePrivateFolder(folder) {
  const resolved = fs.realpathSync(path.resolve(folder));
  const relative = path.relative(ROOT, resolved);
  if (!relative || (!relative.startsWith('..') && !path.isAbsolute(relative))) {
    throw new Error('Keep payment files outside the repository.');
  }
  return resolved;
}

async function readMethods(folder) {
  const entries = JSON.parse(fs.readFileSync(path.join(folder, 'methods.json'), 'utf8'));
  if (!Array.isArray(entries) || !entries.length) throw new Error('methods.json must list at least one payment method.');
  const codes = new Set();
  const methods = [];
  for (const [index, entry] of entries.entries()) {
    const code = String(entry.code || '');
    if (!/^[a-z0-9_]{2,30}$/.test(code) || codes.has(code)) throw new Error(`Method ${index + 1} needs its own code, such as "bank".`);
    codes.add(code);
    if (!entry.label || !entry.payeeName) throw new Error(`${code}: label and payeeName are required.`);
    const accountNumber = String(entry.accountNumber || '').replace(/[\s-]/g, '');
    if (accountNumber && !/^\d{6,34}$/.test(accountNumber)) throw new Error(`${code}: accountNumber must contain digits only.`);
    let qrBuffer = null;
    if (entry.qrFile) {
      qrBuffer = fs.readFileSync(path.join(folder, path.basename(entry.qrFile)));
      const image = await sharp(qrBuffer).metadata();
      if (image.format !== 'png' || image.width !== image.height || image.width < MIN_QR_SIZE) {
        throw new Error(`${code}: the QR image must be a square PNG of at least ${MIN_QR_SIZE}px.`);
      }
    }
    if (!qrBuffer && !accountNumber) throw new Error(`${code}: add a qrFile or an accountNumber.`);
    methods.push({
      code,
      label: entry.label,
      payeeName: entry.payeeName,
      accountNumber,
      isEnabled: entry.isEnabled !== false,
      sortOrder: index,
      qrBuffer
    });
  }
  return methods;
}

async function saveMethods(eventId, methods) {
  await Event.updateOne({ _id: eventId }, { $set: { paymentMethods: methods } }, { runValidators: true });
}

async function main(argv = process.argv) {
  const readArg = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : '');
  const apply = argv.includes('--apply');
  const slug = readArg('--event');
  const restoreFile = readArg('--restore');
  if (!slug || (!restoreFile && !readArg('--dir'))) throw new Error('Use --event <slug> with --dir <folder> or --restore <backup.json>.');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

  const folder = restoreFile ? '' : resolvePrivateFolder(readArg('--dir'));
  const backup = restoreFile ? JSON.parse(fs.readFileSync(path.resolve(restoreFile), 'utf8')) : null;
  if (backup && backup.slug !== slug) throw new Error('This backup belongs to another event.');
  const next = backup ? backup.paymentMethods : await readMethods(folder);

  await mongoose.connect(process.env.MONGODB_URI);
  const event = await Event.findOne({ slug, isDeleted: { $ne: true } }).select('slug title +paymentMethods').lean();
  if (!event) throw new Error(`Event ${slug} was not found.`);
  const before = event.paymentMethods || [];

  console.log(JSON.stringify({
    mode: `${backup ? 'restore' : 'set'} ${apply ? 'apply' : 'dry-run'}`,
    database: mongoose.connection.host,
    event: event.title,
    hasPrivateBucket: uploadService.hasPrivateReceiptBucket(),
    before: describeMethods(before),
    after: describeMethods(next)
  }, null, 2));

  if (!backup && !uploadService.hasPrivateReceiptBucket()) {
    throw new Error('PAYMENT_RECEIPT_R2_BUCKET must name a private bucket before QR images are uploaded.');
  }
  if (!apply) return;
  if (backup) {
    await saveMethods(event._id, next);
    console.log('Restored.');
    return;
  }

  const backupFile = path.join(folder, `payment-methods-backup-${slug}-${Date.now()}.json`);
  fs.writeFileSync(backupFile, JSON.stringify({ slug, paymentMethods: before }, null, 2), { mode: 0o600 });
  console.log(`Backup: ${backupFile}`);

  const methods = [];
  for (const { qrBuffer, ...method } of next) {
    const qrImageKey = qrBuffer
      ? await uploadService.uploadPaymentMethodQr({ eventId: event._id, code: method.code, buffer: qrBuffer })
      : '';
    methods.push({ ...method, qrImageKey });
  }
  await saveMethods(event._id, methods);
  console.log('Saved.');
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { maskNumber, describeMethods, resolvePrivateFolder, readMethods };
