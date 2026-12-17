'use strict';

/*
  Teleprompter desktop overlay for Windows.

  What this adds over the browser version:
  - a frameless, always-on-top window that can be genuinely transparent
  - setContentProtection(true): the window is excluded from screen capture
    (WDA_EXCLUDEFROMCAPTURE on Windows 10 2004+), so it does not appear in a
    screen share even when he shares the whole screen
  - global shortcuts that fire while Zoom or Meet has focus
  - system audio capture through Chromium loopback with no picker at all

  The UI itself is the live web app, so there is one copy of the code.
*/

const { app, BrowserWindow, globalShortcut, session, screen, desktopCapturer } = require('electron');

const APP_URL = process.env.TP_URL || 'https://teleprompter-theta-plum.vercel.app/';

let win = null;

/* The web app paints an opaque dark background. In the overlay window that
   becomes real see-through, so the reader view sits on top of the call with
   only the words and a shadow behind them. The editor keeps a translucent
   panel so it stays readable while he sets it up. */
const OVERLAY_CSS = `
  html, body { background: transparent !important; }
  #editorView { background: rgba(8,12,20,0.86) !important; }
  #readerView, #stage, #maskWrap, #mirrorBox, #textBody { background: transparent !important; }
  #textCol p, #textCol .w { text-shadow: 0 2px 12px rgba(0,0,0,0.95), 0 0 3px rgba(0,0,0,0.9); }
  #hud { -webkit-app-region: drag; }
  #hud .chip { opacity: 0.9; }
  button, input, textarea, select, a, #controls { -webkit-app-region: no-drag; }
  ::-webkit-scrollbar { width: 8px; }
`;

function sendShortcut(keyCode) {
  if (!win || win.isDestroyed()) return;
  if (!win.isVisible()) win.show();
  win.focus();
  win.webContents.focus();
  const modifiers = ['control', 'shift'];
  win.webContents.sendInputEvent({ type: 'keyDown', keyCode, modifiers });
  win.webContents.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const area = display.workAreaSize;

  win = new BrowserWindow({
    width: Math.min(1000, Math.round(area.width * 0.56)),
    height: Math.min(600, Math.round(area.height * 0.52)),
    x: Math.round(area.width * 0.03),
    y: Math.round(area.height * 0.04),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    alwaysOnTop: true,
    resizable: true,
    fullscreenable: false,
    title: 'Teleprompter',
    icon: require('path').join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      spellcheck: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setContentProtection(true);
  win.loadURL(APP_URL);

  win.webContents.on('did-finish-load', () => {
    win.webContents.insertCSS(OVERLAY_CSS).catch(() => {});
  });

  win.on('closed', () => { win = null; });
}

app.setAppUserModelId('com.teleprompter.overlay');

app.whenReady().then(() => {
  /* Call audio with no picker: Chromium loopback on Windows. The web app asks
     for getDisplayMedia({audio:true}); this answers it with the system audio
     track plus the primary screen as the video source (the page stops the
     video track immediately and only keeps the audio). */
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

  /* These fire while Zoom has focus, because they are registered with the OS. */
  bind('CommandOrControl+Shift+L', () => sendShortcut('L')); // listen on / off
  bind('CommandOrControl+Shift+N', () => sendShortcut('N')); // next question
  bind('CommandOrControl+Shift+H', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isVisible()) win.hide(); else win.show();
  });
  bind('CommandOrControl+Shift+X', () => {
    if (win && !win.isDestroyed()) win.hide(); // panic: gone from the screen
  });
  bind('CommandOrControl+Shift+Q', () => app.quit()); // no title bar, so this is the clean way out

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
