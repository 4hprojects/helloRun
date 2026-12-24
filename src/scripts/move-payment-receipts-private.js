'use strict';

require('dotenv').config({ path: process.env.DOTENV_CONFIG_PATH || '.env' });

/*
 * Moves payment receipts saved at a public address into private storage.
 *
 *   node src/scripts/move-payment-receipts-private.js                          # dry run
 *   node src/scripts/move-payment-receipts-private.js --apply                  # copy and relink
 *   node src/scripts/move-payment-receipts-private.js --delete-public <backup> # dry run
 *   node src/scripts/move-payment-receipts-private.js --delete-public <backup> --apply
 *
 * Deploy the private receipt route first. --apply needs PAYMENT_RECEIPT_R2_BUCKET, writes a
 * backup to tmp/ before the first change, and keeps the public originals. They stay readable
 * until --delete-public removes the ones that no record uses any more.
 * Output never includes receipt addresses or runner details.
 */

const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Registration = require('../models/Registration');
const ReviewDecision = require('../models/ReviewDecision');
const uploadService = require('../services/upload.service');
const { getPostgresClient, closePostgresClient } = require('../db/postgres');
const { syncRegistrationPaymentShadow } = require('../services/registration-payment-shadow.service');
const { isPrivateReceiptKey } = require('../utils/payment-receipt-key');

const ROOT = path.resolve(__dirname, '../..');
const PUBLIC_KEY = /^(?:smoke-tests\/[^/]+\/)?payments\/proofs\/([a-zA-Z0-9_-]+)\/[^/]+$/;

function resolveKey(key, url) {
  return String(key || '').trim() || uploadService.extractObjectKeyFromPublicUrl(url);
}

/** Group every record by the public file it uses, so a shared file is copied once. */
function planMoves({ registrations = [], decisions = [], shopPayments = [] }) {
  const moves = new Map();
  const unrecognised = [];
  const add = (kind, id, key, url) => {
    if (isPrivateReceiptKey(key)) return;
    const match = PUBLIC_KEY.exec(key);
    if (!match) {
      unrecognised.push({ kind, id });
      return;
    }
    const move = moves.get(key) || { key, ownerId: match[1], records: [] };
    move.records.push({ kind, id, url });
    moves.set(key, move);
  };
  registrations.forEach((row) => add('registration', String(row._id), resolveKey(row.paymentProof?.key, row.paymentProof?.url), row.paymentProof?.url || ''));
  decisions.forEach((row) => {
    const proof = row.evidence?.paymentProof;
    add('decision', String(row._id), resolveKey(proof?.key, proof?.url), proof?.url || '');
  });
  shopPayments.forEach((row) => add('shop_payment', String(row.id), resolveKey('', row.proof_image_url), row.proof_image_url));
  return { moves: [...moves.values()], unrecognised };
}

async function loadRecords() {
  const [registrations, decisions, shopPayments] = await Promise.all([
    Registration.find({ 'paymentProof.url': { $nin: [null, ''] } }).select('paymentProof').lean(),
    ReviewDecision.find({ 'evidence.paymentProof.url': { $nin: [null, ''] } }).select('evidence.paymentProof').lean(),
    process.env.DATABASE_URL
      ? getPostgresClient()`select id, proof_image_url from shop_payments where coalesce(proof_image_url, '') <> ''`
      : []
  ]);
  return { registrations, decisions, shopPayments };
}

// Each update matches the old address, so a receipt replaced meanwhile is left alone.
async function relink(record, { key, url }) {
  if (record.kind === 'shop_payment') {
    await getPostgresClient()`
      update shop_payments set proof_image_url = ${url}
      where id = ${record.id} and proof_image_url = ${record.url}
    `;
    return;
  }
  if (record.kind === 'decision') {
    await ReviewDecision.updateOne(
      { _id: record.id, 'evidence.paymentProof.url': record.url },
      { $set: { 'evidence.paymentProof.url': url, 'evidence.paymentProof.key': key } }
    );
    return;
  }
  await Registration.updateOne(
    { _id: record.id, 'paymentProof.url': record.url },
    { $set: { 'paymentProof.url': url, 'paymentProof.key': key } }
  );
  const registration = await Registration.findById(record.id);
  if (registration && process.env.DATABASE_URL) {
    await syncRegistrationPaymentShadow(registration, { operation: 'live_sync' });
  }
}

async function deletePublicCopies(backupFile, apply) {
  const backup = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  const stillUsed = new Set(planMoves(await loadRecords()).moves.map((move) => move.key));
  const keys = backup.moves.map((move) => move.key).filter((key) => PUBLIC_KEY.test(key) && !stillUsed.has(key));
  console.log(`Public copies: ${backup.moves.length}. Safe to delete: ${keys.length}. Still used: ${backup.moves.length - keys.length}.`);
  if (!apply) return console.log('Dry run: nothing deleted. This cannot be undone once applied.');
  await uploadService.deleteObjects(keys);
  return console.log(`Deleted ${keys.length} public copies.`);
}

async function main(argv = process.argv.slice(2)) {
  const apply = argv.includes('--apply');
  if (apply && !uploadService.hasPrivateReceiptBucket()) {
    throw new Error('Set PAYMENT_RECEIPT_R2_BUCKET to a bucket other than R2_BUCKET before --apply.');
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`);

  const deleteIndex = argv.indexOf('--delete-public');
  if (deleteIndex !== -1) {
    if (!argv[deleteIndex + 1] || argv[deleteIndex + 1].startsWith('--')) throw new Error('--delete-public needs a backup file.');
    return deletePublicCopies(argv[deleteIndex + 1], apply);
  }

  const { moves, unrecognised } = planMoves(await loadRecords());
  const count = (kind) => moves.reduce((sum, move) => sum + move.records.filter((record) => record.kind === kind).length, 0);
  console.log(`Public receipts: ${moves.length}. Records: ${count('registration')} registrations, ${count('decision')} payment decisions, ${count('shop_payment')} shop payments.`);
  if (unrecognised.length) console.log(`Skipped, address not recognised: ${unrecognised.map((row) => `${row.kind} ${row.id}`).join(', ')}`);
  if (!apply) return console.log('Dry run: nothing copied or changed.');
  if (!moves.length) return undefined;

  const backupFile = path.join(ROOT, 'tmp', `payment-receipts-backup-${Date.now()}.json`);
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(backupFile, JSON.stringify({ createdAt: new Date().toISOString(), moves }, null, 2), { mode: 0o600 });
  console.log(`Backup: ${backupFile}`);

  let failed = 0;
  for (const move of moves) {
    try {
      const copy = await uploadService.copyReceiptToPrivateStorage(move);
      for (const record of move.records) await relink(record, copy);
    } catch (error) {
      failed += 1;
      console.error(`Failed for ${move.records.map((record) => `${record.kind} ${record.id}`).join(', ')}: ${error.name}`);
    }
  }
  console.log(`Moved ${moves.length - failed} of ${moves.length}. Public originals were kept.`);
  if (failed) process.exitCode = 1;
  return undefined;
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
      await closePostgresClient();
    });
}

module.exports = { planMoves };
