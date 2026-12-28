'use strict';

// DB-free: the User model and Postgres-backed shop services are patched in place.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const ejs = require('ejs');
const User = require('../src/models/User');
const Submission = require('../src/models/Submission');
const stravaService = require('../src/services/strava.service');
const corosService = require('../src/services/coros-strava-bridge.service');
const achievementService = require('../src/services/achievement.service');
const badgeProgressService = require('../src/services/badge-progress.service');
const orderService = require('../src/services/shop/order.service');
const productService = require('../src/services/shop/product.service');
const finisherEligibility = require('../src/services/shop/finisher-eligibility.service');
const { getMutationErrors } = require('../src/middleware/shop-validation.middleware');

// Patched before the controllers load, because they destructure these on require.
stravaService.getConnectionSummary = async () => ({ connected: false });
corosService.getStatus = async () => ({ status: 'not_started' });
achievementService.getRunnerEarnedBadges = async () => [];
achievementService.getRunnerPointsSummary = async () => ({ totalPoints: 0 });
badgeProgressService.getRunnerBadgeProgress = async () => [];
Submission.find = () => ({ lean: async () => [] });

const runnerController = require('../src/controllers/runner.controller');
const shopController = require('../src/controllers/shop.controller');

const USER_ID = '64b000000000000000000001';
const PH = {
  recipientName: 'Ana Cruz', phone: '0917 123 4567', addressLine: '12 Mabini St', barangay: 'San Roque',
  city: 'Baguio', province: 'Benguet', postalCode: '2600', country: 'PH'
};

function mockRes() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    redirect(url) { this.redirected = url; return this; },
    render(view, data) { this.view = view; this.data = data; return this; },
    json(body) { this.body = body; return this; }
  };
}

function setUser(overrides = {}) {
  const user = new User({ _id: USER_ID, email: 'ana@example.com', passwordHash: 'x', firstName: 'Ana', lastName: 'Cruz', role: 'runner', emailVerified: true, ...overrides });
  const writes = [];
  User.findById = () => {
    const query = Promise.resolve(user);
    query.select = () => ({ lean: async () => user.toObject() });
    return query;
  };
  User.updateOne = async (filter, update) => { writes.push({ filter, update }); return { matchedCount: 1 }; };
  return { user, writes };
}

const profileReq = (body = {}) => ({ session: { userId: USER_ID }, body, query: {}, headers: {}, get: () => '' });

test('profile saves only the normalized address for the signed-in user', async () => {
  const { writes } = setUser();
  const res = mockRes();
  await runnerController.updateShippingAddress(profileReq({ ...PH, city: ' Baguio ', role: 'admin', userId: 'other' }), res);
  assert.match(res.redirected, /type=success.*#shipping-address$/);
  assert.equal(writes.length, 1);
  assert.equal(String(writes[0].filter._id), USER_ID);
  assert.deepEqual(Object.keys(writes[0].update.$set), ['shippingAddress']);
  const { updatedAt, ...saved } = writes[0].update.$set.shippingAddress;
  assert.ok(updatedAt instanceof Date);
  assert.deepEqual(saved, PH);
});

test('an invalid profile address is not saved and the page keeps the typed values', async () => {
  const { writes } = setUser();
  const res = mockRes();
  await runnerController.updateShippingAddress(profileReq({ ...PH, postalCode: 'abc' }), res);
  assert.equal(writes.length, 0);
  assert.equal(res.statusCode, 400);
  assert.equal(res.view, 'runner/profile');
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/runner/partials/profile-main.ejs'), res.data);
  assert.match(html, /name="postalCode" value="abc"/);
  assert.match(html, /Enter a 4-digit Philippine postal code/);
  assert.match(html, /data-profile-editor open/);
});

test('a saved profile address renders with the phone masked and can be removed', async () => {
  const { writes } = setUser({ shippingAddress: PH });
  const page = mockRes();
  await runnerController.getProfilePage(profileReq(), page);
  const html = await ejs.renderFile(path.join(__dirname, '../src/views/runner/partials/profile-main.ejs'), page.data);
  assert.match(html, /12 Mabini St\nSan Roque, Baguio\nBenguet 2600\nPhilippines/);
  assert.match(html, /•••• •••• 4567/);
  const res = mockRes();
  await runnerController.removeShippingAddress(profileReq(), res);
  assert.deepEqual(writes[0].update, { $set: { shippingAddress: null } });
  assert.match(res.redirected, /removed/);
});

async function checkout(t, body) {
  t.mock.restoreAll();
  const created = [];
  const product = {
    id: '11111111-1111-4111-8111-111111111111', name: 'Shirt', slug: 'shirt', base_price: 100, currency: 'PHP',
    stock_quantity: 10, allow_pickup: true, allow_delivery: true, delivery_fee: 50, status: 'active',
    is_visible: true, show_in_event_shop: true
  };
  t.mock.method(productService, 'getProductWithEventById', async () => product);
  t.mock.method(finisherEligibility, 'checkProductEligibility', async () => ({ eligible: true }));
  t.mock.method(orderService, 'resolveBuyerForMongoUser', async () => ({ id: 'buyer', email: 'ana@example.com', displayName: 'Ana' }));
  t.mock.method(orderService, 'createOrderFromCart', async (input) => { created.push(input); return { order_number: 'HR-1' }; });
  const req = {
    session: { userId: USER_ID, shopCart: { mongoEventId: 'platform', items: [{ itemId: 'i', productId: product.id, variantId: null, quantity: 1 }] } },
    body
  };
  const res = mockRes();
  let failure = null;
  await shopController.postCheckout(req, res, (error) => { failure = error; });
  if (failure) throw failure;
  return { res, created };
}

test('delivery checkout stores a text copy and saves to the profile only when asked', async (t) => {
  const { writes } = setUser();
  let result = await checkout(t, { deliveryMethod: 'delivery', shippingAddress: PH, saveShippingAddress: false });
  assert.equal(result.res.body.success, true, JSON.stringify(result.res.body));
  assert.equal(result.created[0].deliveryAddress, 'Ana Cruz\n0917 123 4567\n12 Mabini St\nSan Roque, Baguio\nBenguet 2600\nPhilippines');
  assert.equal(writes.length, 0);
  result = await checkout(t, { deliveryMethod: 'delivery', shippingAddress: PH, saveShippingAddress: true });
  assert.equal(result.res.body.success, true);
  assert.equal(writes.length, 1);
});

test('a failed profile save still reports the placed order', async (t) => {
  setUser();
  User.updateOne = async () => { throw new Error('db down'); };
  const { res, created } = await checkout(t, { deliveryMethod: 'delivery', shippingAddress: PH, saveShippingAddress: true });
  assert.equal(created.length, 1);
  assert.equal(res.body.orderNumber, 'HR-1');
});

test('pickup ignores the address and incomplete delivery is refused', async (t) => {
  const { writes } = setUser();
  const pickup = await checkout(t, { deliveryMethod: 'pickup', shippingAddress: PH, saveShippingAddress: true });
  assert.equal(pickup.created[0].deliveryAddress, '');
  assert.equal(writes.length, 0);
  const refused = await checkout(t, { deliveryMethod: 'delivery', shippingAddress: { ...PH, city: '' } });
  assert.equal(refused.res.statusCode, 400);
  assert.equal(refused.created.length, 0);
  assert.deepEqual(getMutationErrors('checkout', { deliveryMethod: 'pickup' }), []);
  assert.deepEqual(getMutationErrors('checkout', { deliveryMethod: 'delivery', shippingAddress: PH }), []);
  assert.ok(getMutationErrors('checkout', { deliveryMethod: 'delivery', deliveryAddress: 'old text' }).length > 0);
});

test('checkout page prefills the saved address and disables it while pickup is selected', async () => {
  const source = require('node:fs').readFileSync(path.join(__dirname, '../src/views/pages/shop-checkout.ejs'), 'utf8');
  const start = source.indexOf('<fieldset');
  const block = source.slice(start, source.indexOf('</fieldset>') + 11);
  const render = (summary, saved) => ejs.render(block, {
    summary, shippingAddress: PH, hasSavedShippingAddress: saved, countries: [{ code: 'PH', name: 'Philippines' }]
  }, { filename: path.join(__dirname, '../src/views/pages/shop-checkout.ejs') });
  assert.match(render({ allowPickup: true, allowDelivery: true }, false), /<fieldset[^>]*hidden disabled>/);
  const delivery = render({ allowPickup: false, allowDelivery: true }, true);
  assert.doesNotMatch(delivery, /<fieldset[^>]*disabled/);
  assert.match(delivery, /value="12 Mabini St"/);
  assert.match(delivery, /Update the shipping address on my profile/);
  assert.doesNotMatch(delivery, /type="checkbox"[^>]*checked/);
  ejs.compile(source, { filename: path.join(__dirname, '../src/views/pages/shop-checkout.ejs') });
});
