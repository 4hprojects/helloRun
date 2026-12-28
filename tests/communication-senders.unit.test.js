'use strict';

// Every communication event must have an email sender.
//
// sendEventEmail throws "No email sender registered" for an unknown key. notify() catches
// that and records a failed send, so a registered event with no sender looks like a
// delivery failure forever. The public contact-organiser flow checks
// `result?.email?.status !== 'sent'` and told every runner their message had failed —
// because it had, and the organiser never received it.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');

const ROOT = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const registry = read('src/services/communication-events.registry.js');
const communication = read('src/services/communication.service.js');

/**
 * Load email.service with the Resend client stubbed, so nothing leaves the machine and
 * the exact payload can be inspected.
 */
function loadEmailServiceWithCapture() {
  const sent = [];
  const options = [];
  const original = Module.prototype.require;
  process.env.EMAIL_FROM = 'test@hellorun.online';
  process.env.RESEND_API_KEY = 'stub-key-not-real';

  Module.prototype.require = function stubbed(id) {
    if (id === 'resend') {
      return {
        Resend: class {
          constructor() {
            this.headers = new Headers({ Authorization: 'Bearer stub', 'Content-Type': 'application/json' });
            this.emails = {
              send: async (payload, requestOptions) => {
                options.push(requestOptions);
                sent.push(payload);
                return { data: { id: 'stub' }, error: null };
              }
            };
          }
        }
      };
    }
    return original.apply(this, arguments);
  };

  delete require.cache[require.resolve('../src/services/email.service')];
  const emailService = require('../src/services/email.service');
  Module.prototype.require = original;
  delete require.cache[require.resolve('../src/services/email.service')];

  return { emailService, sent, options };
}

function assertEmailSafeBrandedHeader(html) {
  assert.match(html, /helloRun-icon\.png/);
  assert.doesNotMatch(html, /helloRun-icon\.webp/);
  assert.match(html, /<table role="presentation" width="100%"[^>]*bgcolor="#FA9A4B"/);
  assert.match(html, /bgcolor="#ffffff" style="width:40px;height:40px;background-color:#ffffff;border-radius:50%/);
  assert.match(html, /<img[^>]*alt=""[^>]*width="30" height="32"/);
  assert.match(html, /<td width="12"[^>]*>&nbsp;<\/td>/);
  assert.match(html, />HelloRun<\/td>/);
  assert.doesNotMatch(html, /header-content/);
}

test('account and promotion emails use the shared email-safe branded header', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();
  process.env.APP_URL = 'https://hellorun.online';
  process.env.SESSION_SECRET = 'unit-test-session-secret';

  await emailService.sendPasswordResetEmail('runner@example.com', 'reset-token', 'Ana');
  await emailService.sendEventPromotionEmail(
    'runner@example.com',
    'Ana',
    'Bayani Run 2026',
    '',
    'https://hellorun.online/events/bayani-run-2026',
    'Bayani Running Club',
    '507f1f77bcf86cd799439011'
  );

  assert.equal(sent.length, 2);
  sent.forEach((payload) => assertEmailSafeBrandedHeader(payload.html));
  assert.match(sent[1].html, /\/unsubscribe\?token=/);
});

test('promotion email rejects unsafe media URLs and escapes links and subject newlines', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();
  process.env.APP_URL = 'https://hellorun.online';
  process.env.SESSION_SECRET = 'unit-test-session-secret';

  await emailService.sendEventPromotionEmail(
    'runner@example.com',
    'Ana',
    'Unsafe\r\nBcc: injected@example.com',
    'javascript:alert(1)',
    'https://hellorun.online/events/test?x=1&y=2',
    'Organizer',
    '507f1f77bcf86cd799439011'
  );

  assert.doesNotMatch(sent[0].subject, /[\r\n]/);
  assert.doesNotMatch(sent[0].html, /javascript:/);
  assert.match(sent[0].html, /x=1&amp;y=2/);
});

test('every registered communication event has an email sender', () => {
  const keys = [...registry.matchAll(/eventKey: '([^']+)'/g)].map((match) => match[1]);
  const missing = keys.filter((key) => !communication.includes(`eventKey === '${key}'`));

  assert.equal(keys.length > 0, true);
  assert.deepEqual(missing, [], `these events would throw on send: ${missing.join(', ')}`);
});

test('a runner contacting an organiser produces a reply-addressed email', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();

  await emailService.sendRunnerContactEmailToOrganizer('organizer@example.com', {
    senderName: 'Ana Reyes',
    senderEmail: 'ana@example.com',
    eventTitle: 'Test Run',
    subject: '[HelloRun] Question about parking',
    message: 'Where do we park?',
    replyTo: 'ana@example.com'
  });

  assert.equal(sent.length, 1);
  // The point of a relay: the organiser replies to the runner, not to HelloRun.
  assert.equal(sent[0].reply_to, 'ana@example.com');
  assert.equal(sent[0].to, 'organizer@example.com');
  assert.equal(sent[0].subject, '[HelloRun] Question about parking');
  assert.match(sent[0].html, /Where do we park\?/);
});

test('an organiser messaging a runner replies back to the organiser', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();

  await emailService.sendOrganizerDirectMessageEmail('runner@example.com', {
    firstName: 'Ben',
    organiserName: 'Race Director',
    eventTitle: 'Test Run',
    subject: '[Test Run] Start time change',
    message: 'We start at 5am.',
    replyTo: 'director@example.com'
  });

  assert.equal(sent[0].reply_to, 'director@example.com');
  assert.equal(sent[0].to, 'runner@example.com');
  assert.match(sent[0].html, /Ben/);
});

test('a relayed message cannot inject markup, and keeps its line breaks', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();

  await emailService.sendRunnerContactEmailToOrganizer('organizer@example.com', {
    senderName: 'Ana <script>alert(1)</script>',
    senderEmail: 'ana@example.com',
    eventTitle: 'Test Run',
    subject: 'Hi',
    message: 'Line one\nLine two <img src=x onerror=alert(1)>',
    replyTo: 'ana@example.com'
  });

  const html = sent[0].html;
  // This text is written by one user and read by another, so escaping is not optional.
  assert.ok(!html.includes('<script>'), 'script tag must not survive');
  assert.ok(!html.includes('<img src=x'), 'image payload must not survive');
  assert.match(html, /&lt;script&gt;/);
  // Escaping must not cost the message its shape.
  assert.match(html, /Line one<br>Line two/);
});

test('reply-to falls back to the sender address rather than going out unset', async () => {
  const { emailService, sent } = loadEmailServiceWithCapture();

  await emailService.sendRunnerContactEmailToOrganizer('organizer@example.com', {
    senderName: 'Ana',
    senderEmail: 'ana@example.com',
    eventTitle: 'Test Run',
    subject: 'Hi',
    message: 'Hello'
    // no replyTo
  });

  assert.equal(sent[0].reply_to, 'ana@example.com');
});


test('Year in Motion email uses stable provider idempotency and an unsubscribe link', async () => {
  const { emailService, sent, options } = loadEmailServiceWithCapture();
  process.env.APP_URL = 'https://hellorun.online';
  process.env.SESSION_SECRET = 'unit-test-session-secret';
  const input = { recipientUserId: '507f1f77bcf86cd799439011', year: 2026, period: 'preview', firstAttemptAt: new Date(), idempotencyKey: 'yim/2026/preview/runner' };
  await emailService.sendYearInMotionAnnouncementEmail('runner@example.com', input);
  await emailService.sendYearInMotionAnnouncementEmail('runner@example.com', input);
  assert.equal(options[0].headers.get('Idempotency-Key'), input.idempotencyKey);
  assert.equal(options[0].headers.get('Authorization'), 'Bearer stub');
  assert.equal(sent[0].html, sent[1].html);
  assert.match(sent[0].html, /unsubscribe\?token=/);
  assert.match(sent[0].html, /year-in-motion\?year=2026/);
});
