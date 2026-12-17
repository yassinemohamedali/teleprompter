# Teleprompter 1.0.0 for Windows

The overlay build. Same app as https://teleprompter-theta-plum.vercel.app, in a Windows window that is
genuinely see-through, always on top, and hidden from screen capture.

## Install

1. Download `Teleprompter-Setup-1.0.0.exe` below and run it.
2. Windows will say **"Windows protected your PC"**. That is SmartScreen: this build is not code
   signed. Click **More info**, then **Run anyway**. Nobody is asking you to turn SmartScreen off.
3. The installer asks where to put it. The default is fine. It adds a Start menu entry and a desktop
   shortcut, and it uninstalls from Windows Settings like any other app.

## What this build does that the browser does not

- The window is see-through and always on top, so it can sit under the camera and be read over the call.
- Windows excludes this window from screen capture. Even if you share your whole screen, the other side
  does not see it. Test it once with a friend before an interview that matters.
- These keys work while Zoom or Meet has focus, because Windows registers them:

  | Key | What it does |
  | --- | --- |
  | Ctrl+Shift+L | start / stop listening |
  | Ctrl+Shift+N | next question (listens once, drafts an answer) |
  | Ctrl+Shift+H | show / hide the window (also brings it back after a panic) |
  | Ctrl+Shift+X | panic: the window disappears immediately |
  | Ctrl+Shift+Q | quit the app |

- Call audio is captured straight from the system, with no screen-share prompt.

## Setup, in this order

1. **Share one window or one tab in Zoom or Meet, never the whole screen.** This build hides itself from
   a share anyway, but sharing one window is still the cleaner habit.
2. Open Teleprompter, click **Start teleprompter**, then **Call audio** in the reader bar. On this build
   Windows hands it the call audio directly, with no picker.
3. Paste your Cerebras key once into the **Interview mode** panel on the editor screen. It stays on this
   PC only, in the app's local storage, and is sent only to ask the question. Nothing is stored on the
   server.
4. Drag the window by the small bar at the top of the reader.

## Honest limits

- Unsigned, so SmartScreen warns on first run. Expected, not a virus.
- It needs an internet connection: the window loads the live web app, so there is one copy of the code
  and any fix reaches this build too.
- Words are read through speech recognition. English and Arabic work; a very noisy room will make it
  stutter.
- Drafted answers are drafts. Your own words always replace them.
- It is the same engine as the web version: https://teleprompter-theta-plum.vercel.app
