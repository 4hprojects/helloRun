'use strict';

// On-demand check of external links in views and articles. Not part of CI: outside sites
// block automated requests and fail for reasons unrelated to this repository.

const fs = require('node:fs');
const path = require('node:path');
const { decodeHtmlAttribute, fetchWithRetry } = require('./audit-public-links');

const ROOT = path.resolve(__dirname, '../..');
const DIRECTORIES = ['src/views', 'src/content'];
const CONCURRENCY = 12;
const TIMEOUT_MS = 12000;
const BLOCKED_STATUSES = new Set([401, 403, 405, 429]);

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(target) : [target];
  });
}

// Only visitor links matter here; scripts, fonts, and share-URL templates are excluded.
function extractExternalLinks(source) {
  const links = new Set();
  for (const match of source.matchAll(/<a\b[^>]*?\bhref\s*=\s*(["'])(https?:\/\/[^"']+)\1/gi)) {
    const href = decodeHtmlAttribute(match[2]).split('#')[0];
    if (/<%|\$\{/.test(href) || /^https?:\/\/(?:www\.)?hellorun\./i.test(href)) continue;
    links.add(href);
  }
  return [...links];
}

function classify(url, status, finalUrl) {
  if (BLOCKED_STATUSES.has(status)) return 'blocked';
  if (status >= 500) return 'unreachable';
  if (status < 200 || status >= 300) return 'dead';
  const normalize = (value) => value.replace(/\/$/, '');
  return finalUrl && normalize(finalUrl) !== normalize(url) ? 'moved' : 'ok';
}

async function auditExternalLinks({ root = ROOT, fetchImpl = fetch, timeoutMs = TIMEOUT_MS } = {}) {
  const sources = new Map();
  for (const file of DIRECTORIES.flatMap((directory) => listFiles(path.join(root, directory)))) {
    for (const url of extractExternalLinks(fs.readFileSync(file, 'utf8'))) {
      if (!sources.has(url)) sources.set(url, []);
      sources.get(url).push(path.relative(root, file));
    }
  }

  const queue = [...sources.keys()].sort();
  const results = [];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) {
      const url = queue.shift();
      const entry = { url, sources: sources.get(url) };
      try {
        const response = await fetchWithRetry(url, { fetchImpl, timeoutMs });
        entry.detail = response.url && response.url !== url ? `HTTP ${response.status}, now ${response.url}` : `HTTP ${response.status}`;
        entry.state = classify(url, response.status, response.url);
        await response.body?.cancel?.();
      } catch (error) {
        entry.state = 'unreachable';
        entry.detail = error.cause?.code || error.name;
      }
      results.push(entry);
    }
  }));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

async function main() {
  const results = await auditExternalLinks();
  for (const state of ['dead', 'unreachable', 'blocked', 'moved']) {
    const matches = results.filter((entry) => entry.state === state);
    console.log(`\n${state}: ${matches.length}`);
    matches.forEach((entry) => console.log(`  ${entry.url} (${entry.detail})\n    ${entry.sources.join(', ')}`));
  }
  console.log(`\nChecked ${results.length} external links; ok: ${results.filter((entry) => entry.state === 'ok').length}.`);
  // Blocked, moved, and unreachable links need a person to look, so only dead links fail.
  if (results.some((entry) => entry.state === 'dead')) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`${error.name}: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { auditExternalLinks, classify, extractExternalLinks };
