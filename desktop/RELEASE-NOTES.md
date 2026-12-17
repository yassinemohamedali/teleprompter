# Teleprompter 1.0.1 for Windows

Fixes the two things 1.0.0 got wrong: a black window, and a window that dropped out of sight.

- **No internet needed.** The app is inside the installer now, not a link to a website. It opens and
  runs with the network off. Only the AI answer needs internet, and when there is none it says
  "No connection. The AI answer needs internet; the teleprompter itself works offline."
- **Opens once, visibly, in the taskbar.** The window is opaque by default. The transparent overlay
  was what broke it on his machine, so see-through mode is now opt-in: press **Ctrl+Shift+T** and it
  is remembered for next time.
- **Microphone control.** A button that reads **Let it hear you**, plus a status line that says
  Microphone off / Listening / blocked, with the browser's actual permission state next to it, and a
  Try again button. If the link was opened inside Telegram or another app, it says so and gives a
  Copy link button, because those in-app browsers cannot use the microphone at all.

## Install

1. Download `Teleprompter-Setup-1.0.1.exe` below and run it.
2. Windows will say **"Windows protected your PC"**. That is SmartScreen: this build is not code
   signed. Click **More info**, then **Run anyway**. Nobody is asking you to turn SmartScreen off.
3. It installs to your user folder, adds a Start menu entry, and uninstalls from Windows Settings.

## Keys

| Key | What it does |
| --- | --- |
| Ctrl+Shift+L | start / stop listening |
| Ctrl+Shift+N | next question (listens once, drafts an answer) |
| Ctrl+Shift+H | show / hide the window |
| Ctrl+Shift+X | panic: the window disappears immediately |
| Ctrl+Shift+T | see-through overlay on / off (remembered) |
| Ctrl+Shift+Q | quit the app |

## Setup, in this order

1. **Share one window or one tab in Zoom or Meet, never the whole screen.** Windows hides this window
   from a share anyway, but sharing one window is still the cleaner habit.
2. Open Teleprompter, click **Let it hear you** so the microphone is allowed, then **Start teleprompter**.
3. Click **Call audio** in the reader bar. On this build Windows hands it the call audio with no picker.
4. Paste your Cerebras key once into the **Interview mode** panel. It stays on this PC only.

## Honest limits

- Unsigned, so SmartScreen warns on first run. Expected, not a virus.
- See-through mode depends on the graphics driver. If the window ever looks wrong, press Ctrl+Shift+T
  to go back to the solid window.
- Words are read through speech recognition. English and Arabic work; a very noisy room will make it
  stutter.
- Drafted answers are drafts. Your own words always replace them.
