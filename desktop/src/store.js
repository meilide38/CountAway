'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parsePayload, serialize } = require('./shared/schema');

const DATA_FILE = 'countdowns.json';
const BACKUP_FILE = 'countdowns.backup.json';

/** File-backed storage next to the app data, written atomically. */
function createStore(dir) {
  const dataPath = path.join(dir, DATA_FILE);
  const backupPath = path.join(dir, BACKUP_FILE);

  function loadFile(file) {
    const text = fs.readFileSync(file, 'utf8');
    return parsePayload(text);
  }

  function load() {
    if (!fs.existsSync(dataPath)) return { events: [], recovered: false };
    try {
      return { events: loadFile(dataPath), recovered: false };
    } catch (error) {
      if (fs.existsSync(backupPath)) {
        try {
          return { events: loadFile(backupPath), recovered: true };
        } catch (backupError) {
          // fall through to the original error
        }
      }
      throw error;
    }
  }

  function save(events) {
    const payload = serialize(events);
    fs.mkdirSync(dir, { recursive: true });

    if (fs.existsSync(dataPath)) {
      try {
        fs.copyFileSync(dataPath, backupPath);
      } catch (error) {
        // a missing backup must never block a save
      }
    }

    const tempPath = `${dataPath}.tmp`;
    fs.writeFileSync(tempPath, payload, 'utf8');
    fs.renameSync(tempPath, dataPath);
    return { bytes: Buffer.byteLength(payload, 'utf8'), path: dataPath };
  }

  return { dataPath, backupPath, load, save };
}

module.exports = { createStore };
