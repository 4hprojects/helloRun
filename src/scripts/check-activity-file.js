'use strict';

/**
 * Prints what HelloRun reads from a .FIT or .TCX file, to compare with the app it came from.
 * Runs offline: it opens no database or network connection, and prints no route or location.
 *
 *   npm run activity-file:check -- ~/Downloads/run.fit [more files] [--timezone=Asia/Manila]
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const { parseActivityFile } = require('../services/activity-file.service');

const MAX_BYTES = 5 * 1024 * 1024; // Same limit as the upload form.

function formatDuration(ms) {
  const total = Math.round(Number(ms || 0) / 1000);
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function describe(activity) {
  const shown = (value, unit = '') => (value === null || value === undefined || value === '' ? 'not stated' : `${value}${unit}`);
  return [
    ['Date', activity.runDate],
    ['Distance', `${Number(activity.distanceKm).toFixed(2)} km`],
    ['Total time', formatDuration(activity.elapsedMs)],
    ['Without pauses', formatDuration(activity.activeMs)],
    ['Type', shown(activity.runType)],
    ['Elevation gain', shown(activity.elevationGain, ' m')],
    ['Steps', shown(activity.steps)],
    ['Device', shown(activity.device)]
  ].map(([label, value]) => `  ${label.padEnd(15)} ${value}`).join('\n');
}

async function checkFile(file, { timeZone = '' } = {}) {
  const { size } = await fs.stat(file);
  if (size > MAX_BYTES) throw new Error('This file is over the 5MB upload limit.');
  return describe(await parseActivityFile(await fs.readFile(file), { timeZone }));
}

async function main(args) {
  const timeZone = (args.find((arg) => arg.startsWith('--timezone=')) || '').slice('--timezone='.length);
  const files = args.filter((arg) => !arg.startsWith('--'));
  if (!files.length) {
    console.error('Usage: npm run activity-file:check -- <file.fit|file.tcx> [more files] [--timezone=Asia/Manila]');
    return 1;
  }
  let failed = 0;
  for (const file of files) {
    console.log(path.basename(file));
    try {
      console.log(await checkFile(file, { timeZone }));
    } catch (error) {
      failed += 1;
      console.log(`  Not accepted: ${error.message}`);
    }
  }
  return failed ? 1 : 0;
}

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}

module.exports = { checkFile };
