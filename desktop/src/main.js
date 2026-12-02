'use strict';

const { app, BrowserWindow, dialog, ipcMain, Menu, shell, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { createStore } = require('./store');
const { serialize } = require('./shared/schema');

const isDev = !app.isPackaged;
let mainWindow = null;
let store = null;

function settingsPath() { return path.join(app.getPath('userData'), 'settings.json'); }

function readSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
    const credentials = raw.credentials && safeStorage.isEncryptionAvailable()
      ? JSON.parse(safeStorage.decryptString(Buffer.from(raw.credentials, 'base64')))
      : {};
    return { autoStart: raw.autoStart === true, autoSync: raw.autoSync === true,
      url: typeof raw.url === 'string' ? raw.url : '', username: credentials.username || '', password: credentials.password || '' };
  } catch (error) { return { autoStart: false, autoSync: false, url: '', username: '', password: '' }; }
}

function validateWebDavUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('请输入有效的 WebDAV 文件地址'); }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('WebDAV 地址必须是无账号信息、无查询参数的 HTTP(S) 文件地址');
  }
  return url.toString();
}

function webDavAuth(settings) {
  return settings.username || settings.password
    ? `Basic ${Buffer.from(`${settings.username}:${settings.password}`).toString('base64')}` : '';
}

async function webDavRequest(method, body) {
  const settings = readSettings();
  if (!settings.url) throw new Error('请先配置 WebDAV 地址');
  const headers = {};
  const auth = webDavAuth(settings);
  if (auth) headers.Authorization = auth;
  if (method === 'PROPFIND') headers.Depth = '0';
  if (body !== undefined) headers['Content-Type'] = 'application/json; charset=utf-8';
  const response = await fetch(settings.url, { method, headers, body, signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`WebDAV ${method} 失败：HTTP ${response.status}`);
  return response;
}

function saveSettings(input) {
  if (!input || typeof input !== 'object') throw new Error('设置无效');
  const url = input.url ? validateWebDavUrl(String(input.url).trim()) : '';
  const previous = readSettings();
  const username = String(input.username === undefined ? previous.username : (input.username || '')).slice(0, 512);
  const password = String(input.password || previous.password || '').slice(0, 2048);
  const autoStart = input.autoStart === true;
  const autoSync = input.autoSync === true;
  if ((username || password) && !safeStorage.isEncryptionAvailable()) throw new Error('系统安全存储不可用，无法安全保存 WebDAV 密码');
  const credentials = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(JSON.stringify({ username, password })).toString('base64') : '';
  fs.mkdirSync(path.dirname(settingsPath()), { recursive: true });
  fs.writeFileSync(settingsPath(), JSON.stringify({ autoStart, autoSync, url, credentials }), { mode: 0o600 });
  if (process.platform === 'win32' && app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: autoStart, path: process.execPath });
  }
  return { autoStart, autoSync, url, username, hasPassword: Boolean(password) };
}

function windowStatePath() {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function readWindowState() {
  try {
    const raw = JSON.parse(fs.readFileSync(windowStatePath(), 'utf8'));
    if (
      Number.isInteger(raw.width) && Number.isInteger(raw.height) &&
      raw.width >= 820 && raw.height >= 520
    ) {
      return raw;
    }
  } catch (error) {
    // first launch or unreadable file
  }
  return { width: 1120, height: 780, maximized: false };
}

function saveWindowState() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getNormalBounds();
  const state = { ...bounds, maximized: mainWindow.isMaximized() };
  try {
    fs.writeFileSync(windowStatePath(), JSON.stringify(state), 'utf8');
  } catch (error) {
    // window geometry is a nicety, never an error
  }
}

function createWindow() {
  const state = readWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    minWidth: 820,
    minHeight: 520,
    x: state.x,
    y: state.y,
    show: false,
    backgroundColor: '#0e1116',
    title: 'CountAway',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  if (state.maximized) mainWindow.maximize();

  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('close', saveWindowState);
  mainWindow.on('closed', () => { mainWindow = null; });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  if (isDev && process.env.COUNTAWAY_DEVTOOLS === '1') {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload);
}

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        { label: '新建事件', accelerator: 'CmdOrCtrl+N', click: () => send('menu:new-event') },
        { type: 'separator' },
        { label: '导入备份…', accelerator: 'CmdOrCtrl+O', click: () => send('menu:import') },
        { label: '导出备份…', accelerator: 'CmdOrCtrl+S', click: () => send('menu:export') },
        { type: 'separator' },
        { label: '退出', role: 'quit' },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' },
        { label: '全选', role: 'selectAll' },
      ],
    },
    {
      label: '视图',
      submenu: [
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { label: '重置缩放', role: 'resetZoom' },
        { type: 'separator' },
        { label: '全屏', role: 'togglefullscreen' },
        ...(isDev ? [{ type: 'separator' }, { label: '开发者工具', role: 'toggleDevTools' }] : []),
      ],
    },
    {
      label: '帮助',
      submenu: [
        { label: '打开数据文件夹', click: () => shell.openPath(app.getPath('userData')) },
        {
          label: 'GitHub 项目主页',
          click: () => shell.openExternal('https://github.com/meilide38/CountAway'),
        },
        { type: 'separator' },
        { label: '关于 CountAway', click: () => send('menu:about') },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function registerIpc() {
  ipcMain.handle('data:load', () => {
    const result = store.load();
    return { ...result, path: store.dataPath };
  });

  ipcMain.handle('data:save', (event, events) => {
    if (!Array.isArray(events)) throw new Error('invalid payload');
    const result = store.save(events);
    const settings = readSettings();
    if (settings.autoSync && settings.url) {
      webDavRequest('PUT', serialize(events)).catch((error) => console.warn('WebDAV 自动备份失败:', error.message));
    }
    return result;
  });

  ipcMain.handle('data:export', async (event, events) => {
    if (!Array.isArray(events)) throw new Error('invalid payload');
    const stamp = new Date().toISOString().slice(0, 10);
    const result = await dialog.showSaveDialog(mainWindow, {
      title: '导出 CountAway 备份',
      defaultPath: path.join(app.getPath('documents'), `CountAway-${stamp}.json`),
      filters: [{ name: 'CountAway 备份', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    fs.writeFileSync(result.filePath, serialize(events), 'utf8');
    return { canceled: false, path: result.filePath, count: events.length };
  });

  ipcMain.handle('data:import', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: '导入 CountAway 备份',
      properties: ['openFile'],
      filters: [
        { name: 'CountAway 备份', extensions: ['json'] },
        { name: '全部文件', extensions: ['*'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return { canceled: true };
    const target = result.filePaths[0];
    if (fs.statSync(target).size > 8 * 1024 * 1024) throw new Error('备份文件超过 8 MB');
    return { canceled: false, path: target, text: fs.readFileSync(target, 'utf8') };
  });

  ipcMain.handle('settings:load', () => { const s = readSettings(); return { autoStart: s.autoStart, autoSync: s.autoSync, url: s.url, username: s.username, hasPassword: Boolean(s.password) }; });
  ipcMain.handle('settings:save', (event, input) => saveSettings(input));
  ipcMain.handle('webdav:test', async () => {
    const response = await webDavRequest('PROPFIND');
    return { ok: true, status: response.status };
  });
  ipcMain.handle('webdav:upload', async (event, events) => {
    if (!Array.isArray(events)) throw new Error('invalid payload');
    const payload = serialize(events);
    await webDavRequest('PUT', payload);
    return { count: events.length };
  });
  ipcMain.handle('webdav:download', async () => {
    const response = await webDavRequest('GET');
    const text = await response.text();
    if (Buffer.byteLength(text, 'utf8') > 8 * 1024 * 1024) throw new Error('WebDAV 备份超过 8 MB');
    return text;
  });

  ipcMain.handle('app:info', () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: process.platform,
    dataPath: store.dataPath,
  }));

  ipcMain.handle('shell:open-external', (event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) return shell.openExternal(url);
    return null;
  });

  ipcMain.handle('shell:reveal-data', () => shell.openPath(app.getPath('userData')));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    app.setAppUserModelId('com.santiagorodriguez.countaway.desktop');
    store = createStore(app.getPath('userData'));
    registerIpc();
    const startupSettings = readSettings();
    if (process.platform === 'win32' && app.isPackaged) {
      app.setLoginItemSettings({ openAtLogin: startupSettings.autoStart, path: process.execPath });
    }
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
