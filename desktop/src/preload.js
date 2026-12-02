'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const menuChannels = ['menu:new-event', 'menu:import', 'menu:export', 'menu:about'];

contextBridge.exposeInMainWorld('countaway', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (events) => ipcRenderer.invoke('data:save', events),
  exportBackup: (events) => ipcRenderer.invoke('data:export', events),
  importBackup: () => ipcRenderer.invoke('data:import'),
  info: () => ipcRenderer.invoke('app:info'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  revealData: () => ipcRenderer.invoke('shell:reveal-data'),
  settingsGet: () => ipcRenderer.invoke('settings:get'),
  webdavSave: (config) => ipcRenderer.invoke('webdav:save', config),
  webdavClear: () => ipcRenderer.invoke('webdav:clear'),
  webdavTest: (config) => ipcRenderer.invoke('webdav:test', config),
  webdavBackup: () => ipcRenderer.invoke('webdav:backup'),
  webdavRestore: () => ipcRenderer.invoke('webdav:restore'),
  autostartGet: () => ipcRenderer.invoke('autostart:get'),
  autostartSet: (enabled) => ipcRenderer.invoke('autostart:set', enabled),
  onMenu: (handler) => {
    for (const channel of menuChannels) {
      ipcRenderer.on(channel, () => handler(channel));
    }
  },
});
