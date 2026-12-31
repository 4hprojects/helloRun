'use strict';

// DB-free check that links written in views and source code point at a declared route or a
// public file. It reads source text only, so it never loads the app or opens a connection.

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const DYNAMIC = '\u0001';

// Registration order mirrors src/server.js and src/routes/organizer.routes.js: Express uses
// the first match, so shadowed-route detection depends on it.
const ROUTE_SOURCES = Object.freeze([
  ['src/server.js', ''],
  ['src/routes/authRoutes.js', ''],
  ['src/routes/shop.routes.js', ''],
  ['src/routes/guest.routes.js', ''],
  ['src/routes/waitlist.routes.js', ''],
  ['src/routes/transfer.routes.js', ''],
  ['src/routes/pageRoutes.js', ''],
  ['src/routes/runner.routes.js', ''],
  ['src/routes/year-in-motion.routes.js', ''],
  ['src/routes/year-in-motion-public.routes.js', ''],
  ['src/routes/year-in-motion-admin.routes.js', ''],
  ['src/routes/strava.routes.js', ''],
  ['src/routes/blog.routes.js', ''],
  ['src/routes/certificateVerification.routes.js', ''],
  ['src/routes/certificateTemplate.routes.js', '/organizer'],
  ['src/routes/certificate.routes.js', '/organizer'],
  ['src/routes/organizer.routes.js', '/organizer'],
  ['src/routes/organiser', '/organizer'],
  ['src/routes/race-bib.routes.js', '/organizer'],
  ['src/routes/organizer-shop.routes.js', '/organizer'],
  ['src/routes/annotator.routes.js', '/annotator'],
  ['src/routes/organiser/annotators.js', '/organizer'],
  ['src/routes/admin-ocr-training.routes.js', '/admin/ocr-training'],
  ['src/routes/admin.routes.js', '/admin'],
  ['src/routes/admin-shop.routes.js', '/admin'],
  ['src/routes/webhooks', '/webhooks/timing-system']
]);

const LINK_DIRECTORIES = Object.freeze([
  'src/views', 'src/public/js', 'src/controllers', 'src/services', 'src/utils', 'src/content', 'src/config'
]);

function listFiles(target) {
  if (!fs.existsSync(target)) return [];
  if (fs.statSync(target).isFile()) return [target];
  return fs.readdirSync(target, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) => listFiles(path.join(target, entry.name)));
}

function lineAt(source, index) {
  return source.slice(0, index).split('\n').length;
}

function segments(pathname) {
  return pathname.split('/').filter(Boolean);
}

function extractRoutes(source, prefix = '') {
  const routes = [];
  const pattern = /\b(?:\w*[rR]outer|app)\s*\.\s*(get|post|put|patch|delete|all)\(\s*(\[[^\]]*\]|(['"`])[^'"`]*\3)/g;
  for (const match of source.matchAll(pattern)) {
    for (const quoted of match[2].matchAll(/['"`]([^'"`]*)['"`]/g)) {
      const pathname = `${prefix}${quoted[1]}`.replace(/(.)\/$/, '$1') || '/';
      routes.push({ method: match[1], path: pathname, line: lineAt(source, match.index) });
    }
  }
  return routes;
}

// Dynamic text can fill any one segment. Literal links must equal literal route segments.
function matchesRoute(routePath, href) {
  const expected = segments(routePath);
  const actual = segments(href);
  return expected.length === actual.length && expected.every((part, index) => (
    actual[index].includes(DYNAMIC) || part.includes(':') || part.includes('*') || part === actual[index]
  ));
}

function findShadowedRoutes(routes) {
  const shadowed = [];
  routes.forEach((route, index) => {
    if (route.path.includes(':')) return;
    const earlier = routes.slice(0, index).find((candidate) => (
      candidate.method === route.method && candidate.path.includes(':') &&
      !/[(*?]/.test(candidate.path) && matchesRoute(candidate.path, route.path)
    ));
    // An identical literal registered even earlier already answers the request.
    const answered = routes.slice(0, index).some((candidate) => (
      candidate.method === route.method && candidate.path === route.path
    ));
    if (earlier && !answered) shadowed.push({ route, by: earlier });
  });
  return shadowed;
}

function extractLinks(source) {
  const text = source
    .replace(/<%(?![=-])[\s\S]*?%>/g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/<%[=-][\s\S]*?%>/g, (block) => DYNAMIC + block.replace(/[^\n]/g, ''));
  const links = [];
  const add = (method, raw, index) => {
    const href = raw.replace(/\$\{[^}]*\}/g, DYNAMIC).split(/[?#]/)[0].replace(/(.)\/$/, '$1');
    const first = segments(href)[0] || '';
    // A dynamic first segment cannot be checked. A trailing "$" or "{" is a cut-off template.
    if (!href || first.includes(DYNAMIC) || /[${]/.test(href)) return;
    links.push({ method, href, line: lineAt(text, index) });
  };

  for (const match of text.matchAll(/(?<![\w-])(?:href|src|poster)\s*=\s*\\?(["'])(\/(?!\/)[^"']*)\1/g)) {
    add('get', match[2], match.index);
  }
  for (const match of text.matchAll(/<form\b[^>]*>/gi)) {
    const action = match[0].match(/\baction\s*=\s*(["'])(\/(?!\/)[^"']*)\1/i);
    const method = match[0].match(/\bmethod\s*=\s*["'](\w+)/i);
    // A form with a data hook may have its action set by script before it can be submitted.
    if (action && !/data-notification-dialog-state-form/.test(match[0])) {
      add((method?.[1] || 'get').toLowerCase(), action[2], match.index);
    }
  }
  for (const match of text.matchAll(/\bredirect\(\s*(?:30\d,\s*)?(['"`])(\/(?!\/)[^'"`]*)\1/g)) {
    add('get', match[2], match.index);
  }
  for (const match of text.matchAll(/\b\w*[hH]ref\s*:\s*(['"`])(\/(?!\/)[^'"`\n]*)\1([^}\n]*)/g)) {
    // Presentation services describe form actions as { href, method: 'post' }.
    const method = match[3].match(/\bmethod:\s*'(\w+)'/);
    add((method?.[1] || 'get').toLowerCase(), match[2], match.index);
  }
  return links;
}

function findSkipLinkFailure(source, readInclude) {
  if (!/include\([^)]*layouts\/nav['"]/.test(source)) return '';
  const included = [...source.matchAll(/include\(\s*['"]([^'"]+)['"]/g)]
    .map((match) => readInclude(match[1])).join('\n');
  const count = `${source}\n${included}`.split('id="main-content"').length - 1;
  if (count === 0) return 'has no id="main-content" target for the skip link';
  // Alternative branches may each render the target, so only repeats in one file are flagged.
  return source.split('id="main-content"').length - 1 > 1 ? 'repeats id="main-content"' : '';
}

function loadRoutes(root = ROOT) {
  const routes = ROUTE_SOURCES.flatMap(([target, prefix]) => (
    listFiles(path.join(root, target)).filter((file) => file.endsWith('.js')).flatMap((file) => (
      extractRoutes(fs.readFileSync(file, 'utf8'), prefix)
        .map((route) => ({ ...route, file: path.relative(root, file) }))
    ))
  ));
  // Policy pages are registered in a loop over this registry rather than as literals.
  const registry = fs.readFileSync(path.join(root, 'src/services/policy-registry.service.js'), 'utf8');
  for (const match of registry.matchAll(/(?:publicPath|adminPath):\s*'([^']+)'/g)) {
    routes.push({ method: 'get', path: match[1], file: 'src/services/policy-registry.service.js', line: 0 });
  }
  return routes;
}

function auditInternalLinks(root = ROOT) {
  const routes = loadRoutes(root);
  const failures = [];
  let linkCount = 0;

  for (const { route, by } of findShadowedRoutes(routes)) {
    failures.push(`${route.file}:${route.line} ${route.path} is unreachable behind ${by.path} (${by.file}:${by.line})`);
  }

  const files = LINK_DIRECTORIES.flatMap((directory) => listFiles(path.join(root, directory)))
    .filter((file) => /\.(?:ejs|js)$/.test(file) && !file.includes(`${path.sep}vendor${path.sep}`));
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const name = path.relative(root, file);
    for (const link of extractLinks(source)) {
      linkCount += 1;
      const isPublicFile = !link.href.includes(DYNAMIC) && fs.existsSync(path.join(root, 'src/public', link.href));
      const known = routes.some((route) => (
        (route.method === link.method || route.method === 'all') && matchesRoute(route.path, link.href)
      ));
      if (!known && !(link.method === 'get' && isPublicFile)) {
        failures.push(`${name}:${link.line} no ${link.method.toUpperCase()} route for ${link.href.replaceAll(DYNAMIC, '{}')}`);
      }
    }
    if (file.endsWith('.ejs')) {
      const problem = findSkipLinkFailure(source, (include) => {
        const target = path.resolve(path.dirname(file), include.endsWith('.ejs') ? include : `${include}.ejs`);
        return fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
      });
      if (problem) failures.push(`${name} ${problem}`);
    }
  }
  return { routeCount: routes.length, linkCount, failures };
}

function main() {
  const result = auditInternalLinks();
  console.log(`Checked ${result.linkCount} internal links against ${result.routeCount} routes.`);
  if (result.failures.length) {
    console.error(result.failures.join('\n'));
    process.exitCode = 1;
  }
}

if (require.main === module) main();

module.exports = {
  ROUTE_SOURCES,
  auditInternalLinks,
  extractLinks,
  extractRoutes,
  findShadowedRoutes,
  findSkipLinkFailure,
  matchesRoute
};
