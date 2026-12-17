'use strict';

/*
  Teleprompter desktop overlay for Windows.

  The app is bundled: index.html, the service worker, the manifest and the icons
  ship inside the package and load from app://local, so it opens and runs with no
  connection at all. Only /api/interview touches the network, and when that fails
  the page says so instead of going blank.

  Window rules learned the hard way (1.0.1):
  - it opens opaque by default: transparent + frameless + always-on-top on Windows
    is what produced the black screen and the window that dropped out of sight
  - show:false with a ready-to-show handler, then show + focus once
  - always-on-top level 'floating', never 'screen-saver'
  - see-through mode is opt-in with Ctrl+Shift+T, and it is remembered
*/

const { app, BrowserWindow, globalShortcut, session, screen, desktopCapturer, protocol, net, ipcMain } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');

const LIVE = process.env.TP_URL || 'https://teleprompter-theta-plum.vercel.app';
const BUNDLE = path.join(__dirname, 'app');
const PREFS = path.join(app.getPath('userData'), 'prefs.json');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);


/* The preload is written from this file at startup, so the package stays one
   main file plus the bundled app. It only exposes minimise, close and the
   screen-share protection switch. */
const PRELOAD_SOURCE = "'use strict';\n\n/* Only these three things cross from the page into the window. Nothing else. */\nconst { contextBridge, ipcRenderer } = require('electron');\n\ncontextBridge.exposeInMainWorld('tpDesktop', {\n  minimize: () => ipcRenderer.send('tp:minimize'),\n  close: () => ipcRenderer.send('tp:close'),\n  setProtection: (on) => ipcRenderer.invoke('tp:protection', !!on),\n  getProtection: () => ipcRenderer.invoke('tp:protection', null),\n  onProtection: (cb) => ipcRenderer.on('tp:protection-changed', (event, value) => cb(value))\n});\n";

let cachedPreload = '';
function preloadPath() {
  if (cachedPreload) return cachedPreload;
  const dir = app.getPath('userData');
  const file = path.join(dir, 'preload.js');
  try {
    require('node:fs').mkdirSync(dir, { recursive: true });
    require('node:fs').writeFileSync(file, PRELOAD_SOURCE, 'utf8');
    cachedPreload = file;
  } catch (e) {
    cachedPreload = '';
  }
  return cachedPreload;
}

let win = null;
let transparentMode = false;
let protectOn = true;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8'
};

async function serveBundle(request) {
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.join(BUNDLE, path.normalize(rel));
  if (!file.startsWith(BUNDLE)) return new Response('Not found', { status: 404 });
  try {
    const body = await fs.readFile(file);
    return new Response(body, { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' } });
  } catch (e) {
    return new Response('Not found', { status: 404 });
  }
}

async function proxyInterview(request) {
  const url = new URL(request.url);
  try {
    const init = { method: request.method, headers: request.headers };
    if (request.method !== 'GET' && request.method !== 'HEAD' && request.body) {
      init.body = request.body;
      init.duplex = 'half';
    }
    return await net.fetch(LIVE + url.pathname + url.search, init);
  } catch (e) {
    return new Response(JSON.stringify({
      error: 'offline',
      message: 'No connection. The AI answer needs internet; the teleprompter itself works offline.'
    }), { status: 503, headers: { 'content-type': 'application/json' } });
  }
}

const OVERLAY_CSS = `
  html, body { background: transparent !important; }
  #editorView { background: rgba(8,12,20,0.88) !important; }
  #readerView, #stage, #maskWrap, #mirrorBox, #textBody { background: transparent !important; }
  #textCol p, #textCol .w { text-shadow: 0 2px 12px rgba(0,0,0,0.95), 0 0 3px rgba(0,0,0,0.9); }
`;

const GLASS_CSS = `
  html, body { background: #0b0d10 !important; }
  #textCol p, #textCol .w { text-shadow: 0 2px 10px rgba(0,0,0,0.85); }
`;

const CHROME_CSS = `
  #hud { -webkit-app-region: drag; }
  #hud .chip { opacity: 0.9; }
  button, input, textarea, select, a, #controls { -webkit-app-region: no-drag; }
  ::-webkit-scrollbar { width: 8px; }
`;

async function loadPrefs() {
  try {
    const raw = JSON.parse(await fs.readFile(PREFS, 'utf8'));
    transparentMode = !!raw.transparent;
    protectOn = raw.protect !== false;
  } catch (e) {
    transparentMode = false;
  }
}

async function savePrefs() {
  try { await fs.writeFile(PREFS, JSON.stringify({ transparent: transparentMode, protect: protectOn })); } catch (e) {}
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workAreaSize;

  win = new BrowserWindow({
    width: Math.min(1000, Math.round(area.width * 0.56)),
    height: Math.min(600, Math.round(area.height * 0.52)),
    x: Math.round(area.width * 0.03),
    y: Math.round(area.height * 0.04),
    show: false,
    frame: false,
    transparent: transparentMode,
    backgroundColor: transparentMode ? '#00000000' : '#0b0d10',
    hasShadow: false,
    alwaysOnTop: true,
    resizable: true,
    minimizable: true,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: false,
    focusable: true,
    title: 'Teleprompter',
    webPreferences: {
      preload: preloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });

  /* Show once, visibly, in the taskbar, and leave it where he puts it. */
  win.once('ready-to-show', () => {
    win.setAlwaysOnTop(true, 'floating');
    win.show();
    win.focus();
    win.setAlwaysOnTop(true, 'floating');
  });

  win.on('minimize', (e) => { e.preventDefault(); win.restore(); win.show(); });

  win.loadURL('app://local/index.html');

  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS(CHROME_CSS).catch(() => {});
    win.webContents.insertCSS(transparentMode ? OVERLAY_CSS : GLASS_CSS).catch(() => {});
    if (process.env.TP_SHOT) runSelfCheck();
  });

  win.on('closed', () => { win = null; });
}

/* Used only for the offline proof run: capture the window and write the facts
   the screenshot alone cannot show. */
async function runSelfCheck() {
  if (process.env.TP_SHOT_JS) {
    try { await win.webContents.executeJavaScript(String(process.env.TP_SHOT_JS)); } catch (e) {}
  }
  const delay = Number(process.env.TP_SHOT_DELAY || 3000);
  await new Promise((r) => setTimeout(r, delay));
  const out = String(process.env.TP_SHOT);
  try {
    const facts = await win.webContents.executeJavaScript(`(async () => {
      const api = await fetch('/api/interview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
        .then((r) => r.status + ' ' + r.statusText).catch((e) => 'ERR ' + e.message);
      return JSON.stringify({
        title: document.title,
        url: location.href,
        micButtons: document.querySelectorAll('[data-mic]').length,
        build: (document.getElementById('buildStamp') || {}).textContent || '',
        words: document.querySelectorAll('#textCol .w').length,
        online: navigator.onLine,
        api
      });
    })()`);
    await fs.writeFile(out + '.json', facts);
    const img = await win.webContents.capturePage();
    await fs.writeFile(out, img.toPNG());
  } catch (e) {
    try { await fs.writeFile(out + '.err', String(e && e.stack || e)); } catch (e2) {}
  }
}

function sendShortcut(keyCode) {
  if (!win || win.isDestroyed()) return;
  if (!win.isVisible()) win.show();
  win.focus();
  win.webContents.focus();
  const modifiers = ['control', 'shift'];
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
}

async function toggleTransparent() {
  transparentMode = !transparentMode;
  await savePrefs();
  const old = win;
  win = null;
  if (old && !old.isDestroyed()) old.destroy();
  createWindow();
}

app.setAppUserModelId('com.teleprompter.overlay');

app.whenReady().then(async () => {
  await loadPrefs();

  ipcMain.on('tp:minimize', () => { if (win && !win.isDestroyed()) win.minimize(); });
  ipcMain.on('tp:close', () => { if (win && !win.isDestroyed()) win.close(); });
  ipcMain.handle('tp:protection', async (event, on) => {
    if (on === null || on === undefined) return protectOn;
    protectOn = !!on;
    if (win && !win.isDestroyed()) win.setContentProtection(protectOn);
    await savePrefs();
    return protectOn;
  });

  protocol.handle('app', (request) => {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return proxyInterview(request);
    return serveBundle(request);
  });

  /* Call audio with no picker: Chromium loopback on Windows. */
  try {
    session.defaultSession.setDisplayMediaRequestHandler(async (request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['screen'] });
        const primary = screen.getPrimaryDisplay();
        const match = sources.find((s) => String(s.display_id) === String(primary.id)) || sources[0];
        callback({ video: match, audio: 'loopback' });
      } catch (e) {
        callback({});
      }
    }, { useSystemPicker: false });
  } catch (e) {
    /* Older Electron: the page falls back to the normal share picker. */
  }

  createWindow();

  const bind = (accelerator, fn) => {
    try { globalShortcut.register(accelerator, fn); } catch (e) {}
  };

  bind('CommandOrControl+Shift+L', () => sendShortcut('L'));
  bind('CommandOrControl+Shift+N', () => sendShortcut('N'));
  bind('CommandOrControl+Shift+H', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isVisible()) win.hide(); else { win.show(); win.focus(); }
  });
  bind('CommandOrControl+Shift+X', () => {
    if (win && !win.isDestroyed()) win.hide();
  });
  bind('CommandOrControl+Shift+T', () => { toggleTransparent(); });
  bind('CommandOrControl+Shift+P', async () => {
    protectOn = !protectOn;
    if (win && !win.isDestroyed()) win.setContentProtection(protectOn);
    await savePrefs();
    if (win && !win.isDestroyed()) win.webContents.send('tp:protection-changed', protectOn);
  });
  bind('CommandOrControl+Shift+Q', () => app.quit());

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  app.quit();
});
