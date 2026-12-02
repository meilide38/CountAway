'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SETTINGS_FILE = 'settings.json';

/**
 * Persisted app settings (WebDAV config + auto-launch intent).
 * The WebDAV password is encrypted with Electron's safeStorage when available.
 */
function createSettings(dir, safeStorage) {
  const file = path.join(dir, SETTINGS_FILE);

  function load() {
    try {
      const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
      return raw && typeof raw === 'object' ? raw : {};
    } catch (error) {
      return {};
    }
  }

  function persist(raw) {
    fs.mkdirSync(dir, { recursive: true });
    const temp = `${file}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(raw, null, 2), 'utf8');
    fs.renameSync(temp, file);
  }

  function encrypt(text) {
    if (text == null || text === '') return '';
    if (safeStorage.isEncryptionAvailable()) {
      return `enc:${safeStorage.encryptString(text).toString('base64')}`;
    }
    return `plain:${Buffer.from(text, 'utf8').toString('base64')}`;
  }

  function decrypt(stored) {
    if (!stored) return '';
    if (typeof stored === 'string' && stored.startsWith('enc:')) {
      return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64'));
    }
    if (typeof stored === 'string' && stored.startsWith('plain:')) {
      return Buffer.from(stored.slice(6), 'base64').toString('utf8');
    }
    return String(stored);
  }

  return {
    /** Full decrypted config, or null when not configured. */
    getWebdav() {
      const raw = load();
      const webdav = raw.webdav;
      if (!webdav || !webdav.url) return null;
      return {
        url: webdav.url,
        username: webdav.username || '',
        password: decrypt(webdav.password),
      };
    },

    /** Public config for the UI (password hidden). */
    getPublic() {
      const webdav = this.getWebdav();
      return {
        webdav: webdav
          ? { url: webdav.url, username: webdav.username, hasPassword: !!webdav.password }
          : null,
      };
    },

    /** Save config; an empty password keeps the previously stored one. */
    setWebdav(config) {
      const raw = load();
      const existing = raw.webdav;
      const keepPassword =
        existing && (config.password == null || config.password === '')
          ? existing.password
          : encrypt(config.password || '');
      raw.webdav = {
        url: String(config.url || '').trim(),
        username: String(config.username || ''),
        password: keepPassword,
      };
      persist(raw);
    },

    clearWebdav() {
      const raw = load();
      delete raw.webdav;
      persist(raw);
    },
  };
}

module.exports = { createSettings };
