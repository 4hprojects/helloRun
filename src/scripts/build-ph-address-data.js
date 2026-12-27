'use strict';

/*
 * Builds the postal code, province, city, and barangay lists the shipping form uses.
 * It only reads JSON files and writes src/public/data/ph-address/. Sources, licences, and
 * the steps to update them are in docs/reference/philippine-address-data.md.
 *
 *   node src/scripts/build-ph-address-data.js <postal-codes.json> <psgc-data-folder>
 */

const fs = require('fs');
const path = require('path');

const OUTPUT = path.resolve(__dirname, '../public/data/ph-address');
const NCR = '1300000000';

// The postal source files most Metro Manila districts under the City of Manila.
// A code can belong to more than one city, such as the barangays moved from Makati to Taguig.
const METRO_MANILA_RANGES = [
  [1000, 1099, ['City of Manila']],
  [1100, 1199, ['Quezon City']],
  [1201, 1202, ['City of Makati', 'City of Taguig']],
  [1214, 1218, ['City of Taguig', 'City of Makati']],
  [1200, 1299, ['City of Makati']],
  [1300, 1399, ['Pasay City']],
  [1409, 1409, ['City of Caloocan', 'City of Navotas']],
  [1411, 1413, ['City of Navotas', 'City of Caloocan']],
  [1400, 1439, ['City of Caloocan']],
  [1440, 1469, ['City of Valenzuela']],
  [1470, 1484, ['City of Malabon']],
  [1485, 1499, ['City of Navotas']],
  [1500, 1549, ['City of San Juan']],
  [1550, 1599, ['City of Mandaluyong']],
  [1600, 1619, ['City of Pasig']],
  [1620, 1629, ['Pateros']],
  [1630, 1699, ['City of Taguig']],
  [1700, 1739, ['City of Parañaque']],
  [1740, 1769, ['City of Las Piñas']],
  [1770, 1799, ['City of Muntinlupa']],
  [1800, 1819, ['City of Marikina']]
];

// Postal codes the source could not match, or matched to a town with the same name elsewhere.
const CITY_PROVINCES = { 'City of Isabela': 'Basilan', 'City of Cotabato': 'Maguindanao del Norte' };
const CORRECTIONS = require('./data/ph-postal-corrections.json');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Couriers and runners write "Baguio City", not the official "City of Baguio". */
function formatPlaceName(name) {
  const clean = String(name || '').replace(/\s+/g, ' ').trim();
  if (clean === 'City of Manila') return 'Manila';
  return clean
    .replace(/^City of (.+)$/, '$1 City')
    .replace(/ (De|Del|La|Las|Los)(?= )/g, (word) => word.toLowerCase())
    .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix)\b/g, (numeral) => numeral.toUpperCase());
}

function build(postalFile, psgcFolder) {
  const read = (name) => readJson(path.join(psgcFolder, `${name}.json`));
  const postalCodes = readJson(postalFile).postal_codes;
  const places = [...read('cities'), ...read('municipalities')];
  const byOfficialName = new Map(places.filter((item) => item.region === NCR).map((item) => [item.name, item]));
  const byLegacyCode = new Map(places.filter((item) => item.legacyCode).map((item) => [item.legacyCode.slice(0, 6), item]));

  const provinceRows = read('provinces');
  const provinceByLegacyCode = new Map(provinceRows.filter((item) => item.legacyCode).map((item) => [item.legacyCode.slice(0, 4), item.code]));
  // The source files independent cities under the province listed just before them, such as
  // Baguio under Apayao. The older code still starts with the right province.
  const provinceOf = (place) => {
    if (place.region === NCR) return NCR;
    if (CITY_PROVINCES[place.name]) return provinceRows.find((item) => item.name === CITY_PROVINCES[place.name]).code;
    return (place.cityClass && provinceByLegacyCode.get(String(place.legacyCode || '').slice(0, 4))) || place.province || '';
  };
  const usedProvinces = new Set(places.map(provinceOf));
  const provinces = [{ code: NCR, name: 'Metro Manila' }, ...provinceRows.map(({ code, name }) => ({ code, name: formatPlaceName(name) }))]
    .filter((item) => usedProvinces.has(item.code))
    .sort((a, b) => a.name.localeCompare(b.name));
  const cities = places
    .map((place) => ({ code: place.code, name: formatPlaceName(place.name), province: provinceOf(place) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const withoutProvince = cities.filter((city) => !provinces.some((item) => item.code === city.province));
  if (withoutProvince.length) throw new Error(`No province for: ${withoutProvince.map((city) => city.name).join(', ')}`);

  const zips = {};
  const unmatched = [];
  const add = (zip, place) => {
    zips[zip] = Array.from(new Set([...(zips[zip] || []), place.code]));
  };
  postalCodes.forEach((entry) => {
    const zip = Number(entry.zip);
    if (entry.region === '13') {
      const range = METRO_MANILA_RANGES.find(([from, to]) => zip >= from && zip <= to);
      if (!range) return unmatched.push(entry);
      return range[2].forEach((name) => add(entry.zip, byOfficialName.get(name)));
    }
    if (Object.hasOwn(CORRECTIONS, entry.zip)) return undefined;
    const place = byLegacyCode.get(entry.cityMunCode);
    return place ? add(entry.zip, place) : unmatched.push(entry);
  });
  const provinceNames = new Map(provinces.map((item) => [item.code, item.name]));
  const cityByFullName = new Map(cities.map((city) => [`${city.name}, ${provinceNames.get(city.province)}`.toLowerCase(), city]));
  Object.entries(CORRECTIONS).forEach(([zip, names]) => names.forEach((name) => {
    const city = cityByFullName.get(name.toLowerCase());
    if (!city) throw new Error(`Unknown place "${name}" in the correction for ${zip}.`);
    add(zip, city);
  }));

  const barangays = {};
  const cityByCode = new Map(cities.map((city) => [city.code, city]));
  read('barangays').forEach((item) => {
    const cityCode = item.city || item.municipality;
    const province = cityByCode.get(cityCode).province;
    ((barangays[province] ||= {})[cityCode] ||= []).push(formatPlaceName(item.name));
  });
  const collator = new Intl.Collator('en', { numeric: true });
  Object.values(barangays).forEach((byCity) => Object.keys(byCity).forEach((code) => {
    byCity[code] = Array.from(new Set(byCity[code])).sort(collator.compare);
  }));
  return { provinces, cities, zips, barangays, unmatched };
}

function write(result) {
  fs.rmSync(OUTPUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUTPUT, 'barangays'), { recursive: true });
  const { provinces, cities, zips, barangays } = result;
  fs.writeFileSync(path.join(OUTPUT, 'places.json'), `${JSON.stringify({
    source: 'Postal codes © GeoNames (https://www.geonames.org), CC BY 4.0, with corrections. Places: PSA Philippine Standard Geographic Code.',
    provinces: provinces.map((item) => [item.code, item.name]),
    cities: cities.map((item) => [item.code, item.name, item.province]),
    zips
  }, null, 2)}\n`);
  Object.entries(barangays).forEach(([code, byCity]) => {
    fs.writeFileSync(path.join(OUTPUT, 'barangays', `${code}.json`), `${JSON.stringify(byCity, null, 2)}\n`);
  });
}

if (require.main === module) {
  const [postalFile, psgcFolder] = process.argv.slice(2);
  if (!postalFile || !psgcFolder) {
    console.error('Usage: node src/scripts/build-ph-address-data.js <postal-codes.json> <psgc-data-folder>');
    process.exit(1);
  }
  const result = build(postalFile, psgcFolder);
  write(result);
  console.log(`${Object.keys(result.zips).length} postal codes, ${result.cities.length} cities, ${result.unmatched.length} unmatched entries`);
  result.unmatched.forEach((entry) => console.log(`  ${entry.zip} ${entry.cityMun}`));
}

module.exports = { build, formatPlaceName };
