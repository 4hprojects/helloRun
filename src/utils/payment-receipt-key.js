'use strict';

/*
 * New payment receipts are stored under this category and saved as an in-app address, so
 * every screen that links a receipt goes through the permission check. Receipts uploaded
 * before this change keep their old public address.
 */
const PRIVATE_RECEIPT_CATEGORY = 'private/payments/proofs';
const PRIVATE_RECEIPT_ROUTE = '/payment-receipts/';
const KEY_PATTERN = /^(?:smoke-tests\/[a-zA-Z0-9._-]+\/)?private\/payments\/proofs\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+\.(webp|jpg|jpeg|png|pdf))$/;

const CONTENT_TYPES = {
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  pdf: 'application/pdf'
};

function parsePrivateReceiptKey(key) {
  const match = KEY_PATTERN.exec(String(key || ''));
  return match ? { ownerId: match[1], fileName: match[2], contentType: CONTENT_TYPES[match[3]] } : null;
}

function isPrivateReceiptKey(key) {
  return Boolean(parsePrivateReceiptKey(key));
}

function buildPrivateReceiptUrl(key) {
  return `${PRIVATE_RECEIPT_ROUTE}${key}`;
}

function extractPrivateReceiptKey(url) {
  const value = String(url || '').trim();
  const key = value.startsWith(PRIVATE_RECEIPT_ROUTE) ? value.slice(PRIVATE_RECEIPT_ROUTE.length) : '';
  return isPrivateReceiptKey(key) ? key : '';
}

module.exports = {
  PRIVATE_RECEIPT_CATEGORY,
  parsePrivateReceiptKey,
  isPrivateReceiptKey,
  buildPrivateReceiptUrl,
  extractPrivateReceiptKey
};
