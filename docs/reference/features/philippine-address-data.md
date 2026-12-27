# Philippine Address Data

The shipping form for merch looks up the province, city, and barangay from the postal code.
The lists are static files in `src/public/data/ph-address/`. No outside service is called, so
no address leaves HelloRun while a runner types.

## Behaviour

- One match fills the province and city. Several matches ask the runner to choose.
- An unknown postal code never blocks the form. The runner picks the province and city.
- A city or barangay that is not listed can be typed.
- A postal code that does not fit the chosen city shows a note. It does not stop the order.
- Without JavaScript, or if a list cannot load, all fields are plain text.
- `src/utils/package-shipping.js` still decides what is accepted.

## Sources

| Data | Source | Licence |
|---|---|---|
| Postal codes | `@ph-dev-utils/postal` 0.2.0, from [GeoNames](https://www.geonames.org) | CC BY 4.0; credit is kept in `places.json` |
| Provinces, cities, barangays | `psgc-areas` 1.0.0, from the PSA Philippine Standard Geographic Code | MIT |

Neither package is installed. Only their JSON files were read. The postal codes are not an
official PHLPost list.

## Corrections

`src/scripts/build-ph-address-data.js` fixes known errors in the sources:

- Metro Manila postal codes were filed under Manila. They are assigned by number range.
- Independent cities were filed under a neighbouring province, such as Baguio under Apayao.
- `src/scripts/data/ph-postal-corrections.json` lists postal codes with other spellings or
  the wrong town.

Three codes have no confirmed place and are left out: 5421, 8319, and 9308.

## Updating

1. Download newer copies of both packages with `npm pack` and extract them outside the repository.
2. Run `node src/scripts/build-ph-address-data.js <postal-codes.json> <psgc-data-folder>`.
3. Review the unmatched entries it prints, and add corrections.
4. Run `node --test tests/ph-address-fields.unit.test.js`.
