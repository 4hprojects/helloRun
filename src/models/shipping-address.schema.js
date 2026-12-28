const mongoose = require('mongoose');
const { SHIPPING_ADDRESS_LIMITS } = require('../utils/shipping-address');

const fields = Object.fromEntries(
  Object.entries(SHIPPING_ADDRESS_LIMITS).map(([name, maxlength]) => [
    name,
    { type: String, trim: true, maxlength, default: '' }
  ])
);

// Delivery address for merchandise and orders. Orders keep their own text copy, so
// editing this never changes an order that was already placed.
const shippingAddressSchema = new mongoose.Schema(
  { ...fields, updatedAt: { type: Date, default: null } },
  { _id: false }
);

module.exports = { shippingAddressSchema };
