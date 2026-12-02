'use strict';

/**
 * Guards the packaged app: fails the build if electron-builder produced an
 * archive that is missing the entry points or renderer assets.
 */

const fs = require('node:fs');
const path = require('node:path');
const asar = require('@electron/asar');

const target = path.resolve(process.argv[2] || 'dist/win-unpacked/resources/app.asar');
const required = [
  '/package.json',
  '/src/main.js',
  '/src/preload.js',
  '/src/store.js',
  '/src/settings.js',
  '/src/webdav.js',
  '/src/shared/schema.js',
  '/src/renderer/index.html',
  '/src/renderer/app.js',
  '/src/renderer/styles.css',
];

if (!fs.existsSync(target)) {
  console.error(`app.asar not found at ${target}`);
  process.exit(1);
}

const entries = asar.listPackage(target).map((entry) => entry.replace(/\\/g, '/'));
const missing = required.filter((entry) => !entries.includes(entry));

console.log(`app.asar: ${entries.length} entries`);
if (missing.length > 0) {
  console.error(`missing from package: ${missing.join(', ')}`);
  process.exit(1);
}

for (const entry of required) {
  const relative = entry.replace(/^\//, '').split('/').join(path.sep);
  const size = asar.statFile(target, relative).size;
  if (!size) {
    console.error(`empty file in package: ${entry}`);
    process.exit(1);
  }
}

console.log(`verified ${required.length} required files`);

const unpacked = path.resolve(path.dirname(target), '..', 'CountAway.exe');
if (fs.existsSync(unpacked)) {
  const { size } = fs.statSync(unpacked);
  console.log(`launcher: CountAway.exe ${size} bytes`);
  if (size < 100 * 1024) {
    console.error('launcher looks too small to be an Electron build');
    process.exit(1);
  }
}
