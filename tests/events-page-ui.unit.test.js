const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ejs = require('ejs');

const ROOT = path.resolve(__dirname, '..');
const viewSource = fs.readFileSync(path.join(ROOT, 'src/views/pages/events.ejs'), 'utf8');
const cssSource = fs.readFileSync(path.join(ROOT, 'src/public/css/events.css'), 'utf8');
const mainSource = fs.readFileSync(path.join(ROOT, 'src/public/js/main.js'), 'utf8');
const saveSource = fs.readFileSync(path.join(ROOT, 'src/public/js/event-save.js'), 'utf8');

test('events discovery template compiles and keeps search and results ahead of disclosed filters', () => {
  assert.doesNotThrow(() => ejs.compile(viewSource, { filename: path.join(ROOT, 'src/views/pages/events.ejs') }));
  assert.match(viewSource, /class="events-discovery-header"/);
  assert.match(viewSource, /Search events, organizer, or location/);
  assert.match(viewSource, /<details class="events-filter-panel"/);
  assert.match(viewSource, /filterMeta\?\.hasActiveFilters \|\| filterMeta\?\.validationError \? 'open' : ''/);
  assert.ok(viewSource.indexOf('events-results-section') < viewSource.indexOf('events-card-grid'));
  assert.doesNotMatch(viewSource, /events-hero-summary/);
});

function renderSearchPanel({ filters = {}, filterMeta = {} } = {}) {
  const start = viewSource.lastIndexOf('<%', viewSource.indexOf('const activeSortLabel'));
  const end = viewSource.indexOf('</form>', start);
  const close = viewSource.indexOf('</details>', end) + '</details>'.length;
  assert.ok(start >= 0 && end > start && close > end);
  return ejs.render(viewSource.slice(start, close), { filters, filterMeta });
}

test('search card starts collapsed behind a toggle and precedes the results', () => {
  const html = renderSearchPanel();
  assert.match(html, /<details class="events-search-panel"\s*>/);
  assert.match(html, /<summary class="events-search-toggle">[\s\S]*Search &amp; filter events[\s\S]*<\/summary>\s*<form[^>]*class="events-discovery-form"/);
  assert.doesNotMatch(html, /filter-count|Sorted:/);
  assert.ok(viewSource.indexOf('events-search-panel') < viewSource.indexOf('events-results-section'));
});

test('collapsed search toggle reports active filters and sorting', () => {
  const html = renderSearchPanel({
    filters: { q: 'trail', sort: 'newest' },
    filterMeta: { hasActiveFilters: true, activeFilterCount: 1 }
  });
  const toggle = html.slice(0, html.indexOf('</summary>'));
  assert.match(toggle, /<details class="events-search-panel"\s*>/);
  assert.match(toggle, /aria-label="1 active filter">1</);
  assert.match(toggle, /Sorted: Newest listed/);
});

test('search card opens when a date validation error needs attention', () => {
  const html = renderSearchPanel({
    filterMeta: { hasActiveFilters: true, activeFilterCount: 2, validationError: 'From date must be on or before To date.' }
  });
  assert.match(html, /<details class="events-search-panel" open>/);
  assert.match(html, /role="alert">From date must be on or before To date\./);
});

test('search toggle sits under the header actions on wide screens with versioned styles', () => {
  assert.match(viewSource, /href="\/css\/events\.css\?v=<%= encodeURIComponent\(locals\.assetVersion/);
  assert.match(cssSource, /@media \(min-width: 761px\) \{[\s\S]*?\.events-search-panel > summary \{[^}]*margin-top:\s*calc\(-44px - 1\.25rem\)[^}]*margin-left:\s*auto/);
});

test('phone layout uses one gutter, paired filters and a left-aligned result count', () => {
  const phone = cssSource.slice(cssSource.indexOf('@media (max-width: 760px)'), cssSource.indexOf('@media (max-width: 360px)'));
  assert.match(phone, /\.events-page \.container \{[^}]*width:\s*min\(100%, 652px\);\s*padding:\s*0 1rem/);
  assert.match(phone, /\.events-filter-grid \{[^}]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(phone, /\.events-results-header h2 \{[^}]*text-align:\s*left/);
});

test('search toggle keeps a touch-sized target and visible focus', () => {
  assert.match(cssSource, /\.events-search-panel > summary \{[^}]*min-height:\s*44px/);
  assert.match(cssSource, /\.events-search-panel > summary:focus-visible/);
});

test('events filters and sorting are explicitly labelled and progressively functional', () => {
  assert.match(viewSource, /<label for="eventsMode">Mode<\/label>/);
  assert.match(viewSource, /<label for="eventsDistance">Distance<\/label>/);
  assert.match(viewSource, /<label for="eventsStatus">Registration availability<\/label>/);
  assert.match(viewSource, />Open now<\/option>/);
  assert.match(viewSource, />Opens later<\/option>/);
  assert.match(viewSource, /<label for="eventsSort">Sort by<\/label>/);
  assert.match(viewSource, /value="closing-soon"/);
  assert.match(viewSource, /value="start-date"/);
  assert.match(viewSource, /name="dateFrom"/);
  assert.match(viewSource, /name="dateTo"/);
  assert.match(viewSource, /aria-describedby="eventsDateError"/);
  assert.match(viewSource, />Apply filters<\/button>/);
  assert.match(viewSource, />Apply sort<\/button>/);
});

test('compact event cards expose the runner decision facts without list-page descriptions', () => {
  for (const label of ['Date', 'Location', 'Distance', 'Price']) {
    assert.match(viewSource, new RegExp(`<span>${label}<\\/span>`));
  }
  assert.match(viewSource, /event\.distanceFullLabel/);
  assert.match(viewSource, /class="sr-only"><%= event\.distanceFullLabel/);
  assert.match(viewSource, /event\.cardCtaLabel/);
  assert.match(viewSource, /Hosted by/);
  assert.doesNotMatch(viewSource, /event\.descriptionText/);
  assert.match(viewSource, /class="event-card-image-link" tabindex="-1" aria-hidden="true"/);
  assert.match(viewSource, /loading="lazy"/);
});

test('event card facts prioritize date and price before full-width distance and location rows', () => {
  const dateIndex = viewSource.indexOf('event-card-fact-date');
  const priceIndex = viewSource.indexOf('event-card-fact-price');
  const distanceIndex = viewSource.indexOf('event-card-fact-distance');
  const locationIndex = viewSource.indexOf('event-card-fact-location');

  assert.ok(dateIndex < priceIndex);
  assert.ok(priceIndex < distanceIndex);
  assert.ok(distanceIndex < locationIndex);
  assert.match(viewSource, /event-card-fact-wide event-card-fact-distance/);
  assert.match(viewSource, /event-card-fact-wide event-card-fact-location/);
  assert.match(cssSource, /\.event-card-facts > \.event-card-fact-wide\s*\{[\s\S]*grid-column:\s*1 \/ -1/);
});

test('responsive event discovery uses three, two, and one-column grids with accessible controls', () => {
  assert.match(cssSource, /\.events-card-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(3,/);
  assert.match(cssSource, /@media \(max-width: 1024px\)[\s\S]*\.events-card-grid\s*\{[\s\S]*repeat\(2,/);
  assert.match(cssSource, /@media \(max-width: 760px\)[\s\S]*\.events-card-grid\s*\{[\s\S]*grid-template-columns:\s*1fr/);
  assert.match(cssSource, /\.btn-save-event\s*\{[\s\S]*width:\s*44px/);
  assert.match(cssSource, /min-height:\s*44px/);
  assert.match(cssSource, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(cssSource, /:focus-visible/);
});

test('expanded filters use balanced full-width rows and aligned field baselines', () => {
  assert.match(cssSource, /\.events-control-row:has\(\.events-filter-panel\[open\]\)\s*\{[\s\S]*flex-direction:\s*column/);
  assert.match(cssSource, /\.filter-group label\s*\{[\s\S]*min-height:\s*2\.25em/);
  assert.match(cssSource, /@media \(max-width: 1024px\)[\s\S]*\.events-control-row\s*\{[\s\S]*flex-direction:\s*column/);
  assert.match(cssSource, /\.events-filter-actions\s*\{[\s\S]*border-top:\s*1px solid/);
  assert.match(cssSource, /\.events-sort-control\s*\{[\s\S]*grid-template-columns:\s*auto minmax\(150px, 1fr\) auto/);
  assert.match(cssSource, /\.events-sort-control label\s*\{[\s\S]*white-space:\s*nowrap/);
});

test('operational saved-view tools are limited to admin and organizer paths', () => {
  assert.match(mainSource, /if \(!\/\^\\\/\(admin\|organizer\)/);
  assert.doesNotMatch(mainSource, /filter-bar\[action="\/events"\]/);
  assert.doesNotMatch(viewSource, /Save This View|No filters applied/);
});

test('saved-event enhancement announces success and retryable failure', () => {
  assert.match(saveSource, /aria-live/);
  assert.match(saveSource, /Event saved\./);
  assert.match(saveSource, /Could not update this saved event\. Please try again\./);
  assert.match(saveSource, /aria-busy/);
  assert.match(saveSource, /if \(!r\.ok \|\| !data\.success\)/);
});
