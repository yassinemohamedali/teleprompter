# Teleprompter 1.0.2 for Windows

Design pass on the desktop window, and a way to switch the stealth feature off when he needs to.

- **The window edge is the panel edge.** The glass cards had their own shadow drawn inside the window,
  which made the window look broken. The shadow is gone, the cards sit on the window's own background,
  and the window carries a single hairline border. Nothing is inset any more.
- **A real desktop header.** The bar across the top is the app's own: brand on the left, then the
  language button, help, and window controls on the right (hide from screen share, minimise, close).
  Drag the window by that bar. It matches the web app's colours, type and spacing.
- **Stealth switch.** The ◐ button hides the window from screen capture, which is the whole stealth
  idea, and it also means a normal screenshot of his screen will not show it. Press it (or
  Ctrl+Shift+P) to turn protection off for a moment if he wants to show someone, and press again to
  put it back. The choice is remembered.

Installs over 1.0.0 and 1.0.1 in the same folder, with the same uninstall entry, as long as the
default install folder is kept.

## Install

1. Download `Teleprompter-Setup-1.0.2.exe` below and run it.
2. Windows will say **"Windows protected your PC"**. That is SmartScreen: this build is not code
   signed. Click **More info**, then **Run anyway**. Nobody is asking you to turn SmartScreen off.
3. It works with no internet. Only the AI answer needs a connection.

## Keys

| Key | What it does |
| --- | --- |
| Ctrl+Shift+L | start / stop listening |
| Ctrl+Shift+N | next question (listens once, drafts an answer) |
| Ctrl+Shift+H | show / hide the window |
| Ctrl+Shift+X | panic: the window disappears immediately |
| Ctrl+Shift+P | hidden from screen share on / off |
| Ctrl+Shift+T | see-through overlay on / off (remembered) |
| Ctrl+Shift+Q | quit the app |

## Setup, in this order

1. **Share one window or one tab in Zoom or Meet, never the whole screen.** Windows hides this window
   from a share anyway, but sharing one window is still the cleaner habit.
2. Open Teleprompter, click **Let it hear you** so the microphone is allowed, then **Start teleprompter**.
3. Click **Call audio** in the reader bar. Windows hands it the call audio with no picker.
4. Paste your Cerebras key once into the **Interview mode** panel. It stays on this PC only.

## Honest limits

- Unsigned, so SmartScreen warns on first run. Expected, not a virus.
- While screen-share protection is on, his own screenshots and screen recordings will not show the
  window either. That is the feature working, not a fault. Press ◐ or Ctrl+Shift+P to show it.
- See-through mode depends on the graphics driver. If the window ever looks wrong, press Ctrl+Shift+T.
- Words are read through speech recognition. English and Arabic work; a very noisy room will make it
  stutter.
