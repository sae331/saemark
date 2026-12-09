'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('saemarkDesktop', { isDesktop: true, openExternal: url => ipcRenderer.invoke('open-external', String(url)) });
