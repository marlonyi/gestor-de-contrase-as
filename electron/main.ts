import path from 'node:path';
import { app, BrowserWindow, powerMonitor, session } from 'electron';
import { lockActiveVault, registerIpcHandlers } from './ipcHandlers';

const isDev = process.argv.includes('--dev');
const DEV_SERVER_URL = 'http://localhost:5173';

function enforceOfflineNetworkPolicy(): void {
  session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
    const url = details.url;
    const allowedInProd = url.startsWith('file://') || url.startsWith('data:') || url.startsWith('devtools://');
    const allowedInDev =
      isDev && (url.startsWith('http://localhost:5173') || url.startsWith('ws://localhost:5173'));

    if (allowedInProd || allowedInDev) {
      callback({ cancel: false });
    } else {
      // 100% Offline Guarantee: block all external network traffic
      callback({ cancel: true });
    }
  });
}

function createMainWindow(): void {
  const win = new BrowserWindow({
    width: 1220,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#090c12',
    title: 'AegisVault',
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#090c12',
      symbolColor: '#e2ddd3',
      height: 36,
    },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  // Prevent navigation or popups to external origins
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const isAllowedDev = isDev && targetUrl.startsWith(DEV_SERVER_URL);
    if (!isAllowedDev) {
      event.preventDefault();
    }
  });

  if (isDev) {
    win.loadURL(DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

app.whenReady().then(() => {
  enforceOfflineNetworkPolicy();
  registerIpcHandlers();
  createMainWindow();

  powerMonitor.on('lock-screen', () => lockActiveVault('system'));
  powerMonitor.on('suspend', () => lockActiveVault('system'));

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('before-quit', () => {
  lockActiveVault('system');
});

app.on('window-all-closed', () => {
  lockActiveVault('system');
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
