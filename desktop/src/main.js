'use strict';

const { app, BrowserWindow, dialog, ipcMain, Menu, safeStorage, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { createStore } = require('./store');
const { createSettings } = require('./settings');
const webdav = require('./webdav');
const { parsePayload, serialize } = require('./shared/schema');

const isDev = !app.isPackaged;
let mainWindow = null;
let store = null;
let settings = null;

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
    return store.save(events);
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

  ipcMain.handle('settings:get', () => settings.getPublic());

  ipcMain.handle('webdav:save', (event, config) => {
    settings.setWebdav(config || {});
    return settings.getPublic().webdav;
  });

  ipcMain.handle('webdav:clear', () => {
    settings.clearWebdav();
    return null;
  });

  ipcMain.handle('webdav:test', async (event, config) => {
    const existing = settings.getWebdav() || {};
    const effective = {
      url: String((config && config.url) || ''),
      username: String((config && config.username) || ''),
      password: (config && config.password) ? String(config.password) : existing.password,
    };
    return webdav.test(effective);
  });

  ipcMain.handle('webdav:backup', async () => {
    const config = settings.getWebdav();
    if (!config) throw new Error('尚未配置 WebDAV');
    const payload = serialize(store.load().events);
    return webdav.upload(config, payload);
  });

  ipcMain.handle('webdav:restore', async () => {
    const config = settings.getWebdav();
    if (!config) throw new Error('尚未配置 WebDAV');
    const text = await webdav.download(config);
    const events = parsePayload(text); // throws on invalid payload
    return { text, count: events.length };
  });

  ipcMain.handle('autostart:get', () => app.getLoginItemSettings().openAtLogin);

  ipcMain.handle('autostart:set', (event, enabled) => {
    app.setLoginItemSettings({ openAtLogin: !!enabled });
    return app.getLoginItemSettings().openAtLogin;
  });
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
    settings = createSettings(app.getPath('userData'), safeStorage);
    registerIpc();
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
