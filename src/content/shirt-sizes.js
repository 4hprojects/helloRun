'use strict';

/*
 * HelloRun Merchandise Size Chart: unisex regular fit, XS to XL. Shared by any event or shop
 * item that sells shirts. A shirt with a different cut needs its own chart.
 *
 * Proposed standard, set by the owner on December 27, 2026. Check it against the supplier's
 * garments before printing. Chest width is laid flat, armpit to armpit. Centimeters are
 * calculated from inches when shown.
 */
const SHIRT_SIZE_CHART = Object.freeze([
  { size: 'XS', chestInches: 18, lengthInches: 25 },
  { size: 'S', chestInches: 19, lengthInches: 26 },
  { size: 'M', chestInches: 20, lengthInches: 27 },
  { size: 'L', chestInches: 21, lengthInches: 28 },
  { size: 'XL', chestInches: 22, lengthInches: 29 }
]);
const SHIRT_SIZES = Object.freeze(SHIRT_SIZE_CHART.map((row) => row.size));

module.exports = { SHIRT_SIZES, SHIRT_SIZE_CHART };
