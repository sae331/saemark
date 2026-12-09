// saemark desktop: its own window, with the local saemark server running inside the app.
'use strict';
const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');
const PORT = 14550, ORIGIN = `http://127.0.0.1:${PORT}`;
process.env.SAEMARK_NO_OPEN = '1';
process.env.SAEMARK_ELECTRON = '1';
process.env.SAEMARK_APP = path.join(__dirname, 'app', 'index.html');

if (!app.requestSingleInstanceLock()) { app.quit() } else {
  let win = null;
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });
  const { server } = require('./server.js');
  const isHttps = u => { try { return new URL(u).protocol === 'https:' } catch { return false } };
  // Pages that may load inside the app window: saemark itself and OpenRouter's sign-in (which returns to saemark).
  const inApp = u => { try { const x = new URL(u); return x.origin === ORIGIN || x.hostname === 'openrouter.ai' } catch { return false } };
  ipcMain.handle('open-external', (_e, url) => { if (isHttps(url)) return shell.openExternal(url) });
  function create() {
    win = new BrowserWindow({ width: 1280, height: 900, minWidth: 380, minHeight: 600, title: 'saemark', backgroundColor: '#ffffff', autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    win.webContents.setWindowOpenHandler(({ url }) => { if (isHttps(url)) shell.openExternal(url); return { action: 'deny' } });
    const guard = (e, url) => { if (!inApp(url)) { e.preventDefault(); if (isHttps(url)) shell.openExternal(url) } };
    win.webContents.on('will-navigate', guard);
    win.webContents.on('will-redirect', guard);
    const load = () => win.loadURL(ORIGIN + '/').catch(() => setTimeout(load, 300));
    if (server.listening) load(); else server.once('listening', load);
    win.on('closed', () => { win = null });
  }
  app.whenReady().then(create);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) create() });
  app.on('window-all-closed', () => { app.quit() });
}
