'use strict';

const User = require('../models/User');
const { normalizeShippingAddress, validateShippingAddress } = require('../utils/shipping-address');

// The only write path for a saved shipping address. Targeted updates, so an unrelated
// legacy value elsewhere on the user record cannot block the save.
async function saveShippingAddress(userId, input) {
  const address = normalizeShippingAddress(input);
  const errors = validateShippingAddress(address);
  if (Object.keys(errors).length) return { saved: false, address, errors };

  const result = await User.updateOne(
    { _id: userId },
    { $set: { shippingAddress: { ...address, updatedAt: new Date() } } },
    { runValidators: true }
  );
  if (!result.matchedCount) throw new Error('User not found while saving shipping address.');
  return { saved: true, address, errors: {} };
}

async function removeShippingAddress(userId) {
  await User.updateOne({ _id: userId }, { $set: { shippingAddress: null } });
}

module.exports = { saveShippingAddress, removeShippingAddress };
