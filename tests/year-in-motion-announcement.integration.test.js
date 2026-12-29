'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Notification = require('../src/models/Notification');
const { Delivery, DailyQuota } = require('../src/models/YearInMotionAnnouncement');
const announcements = require('../src/services/year-in-motion-announcement.service');
const yim = require('../src/services/year-in-motion.service');
const communication = require('../src/services/communication.service');

test('announcements deduplicate and concurrent email attempts obey the daily cap', { skip: !process.env.YIM_ANNOUNCEMENT_TEST_MONGODB_URI }, async (t) => {
  const uri = process.env.YIM_ANNOUNCEMENT_TEST_MONGODB_URI;
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:27018\/yim_announcement_test_[a-z0-9]+$/);
  await mongoose.connect(uri, { directConnection: true, serverSelectionTimeoutMS: 5000 });
  t.after(async () => { await mongoose.connection.dropDatabase(); await mongoose.disconnect(); });
  await Promise.all([Delivery.init(), DailyQuota.init(), Notification.init()]);
  const users = Array.from({ length: 31 }, (_, i) => ({
    _id: new mongoose.Types.ObjectId(), role: 'runner', accountStatus: 'active', emailVerified: true,
    email: `runner${i}@example.test`, firstName: 'Runner'
  }));
  await User.collection.insertMany(users);
  let featureOn = true;
  t.mock.method(yim, 'operatorEnabled', () => featureOn);
  t.mock.method(yim, 'getSettings', async () => ({ enabled: true }));
  t.mock.method(communication, 'getCommunicationSetting', async () => ({ inAppNotificationsEnabled: true }));
  t.mock.method(communication, 'getEventSetting', async () => ({ inAppEnabled: true, emailEnabled: true, priority: 'low' }));
  let sent = 0;
  t.mock.method(communication, 'notify', async () => { sent += 1; return { email: { status: 'sent' } }; });
  const announcement = require('../src/services/year-in-motion-announcement-window').announcementForDate(new Date('2026-12-01T00:00:00Z'));
  await announcements.createAnnouncements(announcement);
  await announcements.createAnnouncements(announcement);
  assert.equal(await Delivery.countDocuments(), 31);
  assert.equal(await Notification.countDocuments(), 31);
  await Promise.all(Array.from({ length: 35 }, () => announcements.processEmail(new Date('2026-12-01T00:00:00Z'))));
  assert.equal(sent, 30);
  assert.equal((await DailyQuota.findOne({ date: '2026-12-01' })).attempts, 30);
  assert.equal(await Delivery.countDocuments({ state: 'sent' }), 30);
  await announcements.processEmail(new Date('2026-12-02T00:00:00Z'));
  assert.equal(sent, 31);
  const optedOut = new mongoose.Types.ObjectId();
  const retryUser = new mongoose.Types.ObjectId();
  await User.collection.insertMany([
    { _id: optedOut, role: 'runner', accountStatus: 'active', emailVerified: true, email: 'opted@example.test', notificationPreferences: { emailOptOut: [announcements.EVENT] } },
    { _id: retryUser, role: 'runner', accountStatus: 'active', emailVerified: true, email: 'retry@example.test' }
  ]);
  await announcements.createAnnouncements(announcement);
  featureOn = false;
  await announcements.processEmail(new Date('2026-12-03T00:00:00Z'));
  assert.equal(await Delivery.countDocuments({ state: 'pending' }), 2);
  featureOn = true;
  const attempts = [];
  t.mock.method(communication, 'notify', async (_event, payload) => {
    attempts.push(payload.email);
    return { email: attempts.length === 1 ? { status: 'failed', error: new Error('temporary') } : { status: 'sent' } };
  });
  await announcements.processEmail(new Date('2026-12-03T00:00:00Z'));
  await announcements.processEmail(new Date('2026-12-03T00:00:00Z'));
  assert.equal((await Delivery.findOne({ runnerId: optedOut })).state, 'suppressed');
  assert.equal((await Delivery.findOne({ runnerId: retryUser })).state, 'pending');
  await announcements.processEmail(new Date('2026-12-03T00:16:00Z'));
  assert.equal((await Delivery.findOne({ runnerId: retryUser })).state, 'sent');
  assert.equal(attempts[0].idempotencyKey, attempts[1].idempotencyKey);
  assert.equal(+new Date(attempts[0].firstAttemptAt), +new Date(attempts[1].firstAttemptAt));
  const beforeJanuary = attempts.length;
  const stale = new mongoose.Types.ObjectId();
  await User.collection.insertOne({ _id: stale, role: 'runner', accountStatus: 'active', emailVerified: true, email: 'stale@example.test' });
  await Delivery.create({ runnerId: stale, year: 2026, period: 'preview' });
  await announcements.processEmail(new Date('2027-01-01T01:00:00Z'));
  assert.equal((await Delivery.findOne({ runnerId: stale })).state, 'suppressed');
  assert.equal(attempts.length, beforeJanuary);
  assert.equal(await DailyQuota.countDocuments({ date: '2027-01-01' }), 0);
});
