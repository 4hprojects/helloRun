'use strict';

const express = require('express');
const { requireAuth, requireRunnerWorkspace } = require('../middleware/auth.middleware');
const { BUSINESS_TIME_ZONE, formatCriticalTime } = require('../utils/timezone');
const uploadService = require('../services/upload.service');
const paymentService = require('../services/registration-payment.service');

function renderNotFound(res) {
  return res.status(404).render('error', {
    title: 'Payment Not Found',
    status: 404,
    message: 'This payment page was not found.'
  });
}

function createPaymentHandlers({
  getPage = paymentService.getRegistrationPaymentPage,
  getQrKey = paymentService.getPaymentQrKey,
  readQr = uploadService.readPaymentMethodQr,
  idParam = 'registrationId'
} = {}) {
  return {
    async page(req, res, next) {
      try {
        res.set('Cache-Control', 'private, no-store');
        const registrationId = req.params[idParam];
        const payment = await getPage({ registrationId, userId: req.session.userId });
        if (!payment) return renderNotFound(res);
        if (!payment.isDue) return res.redirect(`/my-registrations#registration-${payment.registration.registrationId || payment.registration._id}`);
        return res.render('pages/registration-payment', {
          title: `Pay for ${payment.event.title} - HelloRun`,
          payment,
          deadlineText: formatCriticalTime(payment.registration.paymentDeadlineAt, BUSINESS_TIME_ZONE),
          justRegistered: req.query.registered === '1'
        });
      } catch (error) {
        return next(error);
      }
    },
    async qr(req, res, next) {
      try {
        res.set('Cache-Control', 'private, no-store');
        const { code } = req.params;
        const registrationId = req.params[idParam];
        const key = await getQrKey({ registrationId, userId: req.session.userId, code });
        if (!key) return renderNotFound(res);
        const image = await readQr(key);
        res.set('Content-Type', 'image/png');
        res.set('X-Content-Type-Options', 'nosniff');
        res.set('Content-Disposition', `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="hellorun-${code}-qr.png"`);
        return res.send(image);
      } catch (error) {
        return next(error);
      }
    }
  };
}

const router = express.Router();
const handlers = createPaymentHandlers();
router.get('/my-registrations/:registrationId/payment', requireAuth, requireRunnerWorkspace, handlers.page);
router.get('/my-registrations/:registrationId/payment-qr/:code([a-z0-9_]{2,30})', requireAuth, requireRunnerWorkspace, handlers.qr);

module.exports = router;
module.exports.createPaymentHandlers = createPaymentHandlers;
