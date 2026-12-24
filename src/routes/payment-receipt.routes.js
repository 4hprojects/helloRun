'use strict';

const express = require('express');
const { requireAuth } = require('../middleware/auth.middleware');
const { canViewPaymentReceipt } = require('../services/payment-receipt-access.service');
const uploadService = require('../services/upload.service');
const { parsePrivateReceiptKey } = require('../utils/payment-receipt-key');

function createPaymentReceiptHandler({ canView = canViewPaymentReceipt, readReceipt = uploadService.readPaymentReceipt } = {}) {
  return async function getPaymentReceipt(req, res, next) {
    try {
      const key = String(req.params[0] || '');
      const receipt = parsePrivateReceiptKey(key);
      // One answer for "not yours" and "does not exist", so neither can be probed.
      const notFound = () => res.status(404).render('error', {
        title: 'Receipt Not Found',
        status: 404,
        message: 'This payment receipt was not found.'
      });
      res.set('Cache-Control', 'private, no-store');
      if (!receipt || !await canView({ viewerId: req.session?.userId, key })) return notFound();

      let body;
      try {
        body = await readReceipt(key);
      } catch (error) {
        if (uploadService.isMissingObjectError(error)) return notFound();
        throw error;
      }
      res.set('Content-Type', receipt.contentType);
      res.set('X-Content-Type-Options', 'nosniff');
      res.set('Content-Disposition', `inline; filename="${receipt.fileName}"`);
      return res.send(body);
    } catch (error) {
      return next(error);
    }
  };
}

const router = express.Router();
router.get('/payment-receipts/*', requireAuth, createPaymentReceiptHandler());

module.exports = router;
module.exports.createPaymentReceiptHandler = createPaymentReceiptHandler;
