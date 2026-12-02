'use strict';

const { contextBridge, ipcRenderer } = require('electron');

const menuChannels = ['menu:new-event', 'menu:import', 'menu:export', 'menu:about'];

contextBridge.exposeInMainWorld('countaway', {
  load: () => ipcRenderer.invoke('data:load'),
  save: (events) => ipcRenderer.invoke('data:save', events),
  exportBackup: (events) => ipcRenderer.invoke('data:export', events),
  importBackup: () => ipcRenderer.invoke('data:import'),
  info: () => ipcRenderer.invoke('app:info'),
  loadSettings: () => ipcRenderer.invoke('settings:load'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  testWebDav: () => ipcRenderer.invoke('webdav:test'),
  uploadWebDav: (events) => ipcRenderer.invoke('webdav:upload', events),
  downloadWebDav: () => ipcRenderer.invoke('webdav:download'),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  revealData: () => ipcRenderer.invoke('shell:reveal-data'),
  onMenu: (handler) => {
    for (const channel of menuChannels) {
      ipcRenderer.on(channel, () => handler(channel));
    }
  },
});
