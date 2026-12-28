'use strict';

/**
 * Removes binary floating-point noise from a summed distance before it is compared with a
 * goal: 5.1 + 5.1 + 10.06 is 20.259999999999998, which must still reach a 20.26 km goal.
 */
function roundKm(value) {
  return Math.round(Number(value || 0) * 1000) / 1000;
}

module.exports = { roundKm };
