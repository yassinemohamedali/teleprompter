# Teleprompter

Self-contained web page for Yassine's dad: a teleprompter that follows his voice, and on top of it an
interview copilot that hears the question and drafts an answer into the script. `index.html` (no build
step, no dependencies) plus `api/interview.js` (Vercel serverless function, CommonJS) for the AI part.
A Windows overlay build lives in `/workspace/teleprompter-desktop`.

## Live

- https://teleprompter-theta-plum.vercel.app/ — the real one, has the AI function
- https://yassinemohamedali.github.io/teleprompter/ — GitHub Pages backup, no AI function; the panel
  hides itself there because it probes `POST /api/interview` first
- Repo: https://github.com/yassinemohamedali/teleprompter (public, Vercel auto-deploys `main`)

## Setup for the two real configurations

**First line of every setup: share one window or one tab in Zoom or Meet, never the whole screen.**
That is the habit that keeps his other windows private. The Windows build hides itself from a share
anyway; the browser build does not, so there it matters.

**Laptop, second window on the same screen (the primary path).**
1. Open the Vercel URL in Chrome or Edge, click Start teleprompter.
2. In the reader bar click **Call audio**.
   - Google Meet in a tab: choose that tab, tick **Share tab audio**.
   - Zoom desktop app: choose the screen, tick **Share system audio**.
   The app tells him which of the two it heard, and the chip in the corner shows the level.
3. Paste the Cerebras key once in the Interview mode panel on the editor screen (see below).
4. Put the window in a corner under the camera. Words highlight as he speaks; a question from the
   other side is detected and an answer streams into the script.

**Phone (manual fallback, and the interface says so).**
A phone browser cannot capture call audio, so the phone listens through its own microphone: he taps
**Ask AI** when a question starts and speaks it himself. Everything else (voice paced scrolling, Arabic,
mirror, cue points) works the same. Phone defaults are 27px type and 2% side margins.

**Honest limit in the browser build:** a browser window cannot be transparent over another
application. The frosted blur is the window's own backdrop. The Windows build does real transparency.

## The AI key

His own Cerebras key, pasted once per device into the Interview mode panel. It is kept in that
browser's `localStorage` (`tp.key.cerebras`) with Save and Clear, sent in the POST body per request,
and `api/interview.js` uses it only in the `Authorization` header for that one request. Nothing is
stored or logged server-side, there is no environment variable and no vault. Models tried in order:
`llama-3.3-70b`, `llama3.1-8b`, `qwen-3-32b`. Errors: 400 `no_key`, 401 `bad_key`, 502 `upstream`,
405 for non-POST. `/api/` is never cached by the service worker.

Server behaviour is unit tested offline with a stubbed `fetch`: `node /workspace/test_interview.js`.

## The app

- Editor with a script library in `localStorage`, autosaved draft, import `.txt`, export, word count, time.
- Word-level tracking: as he speaks, said words dim, the current word highlights, upcoming words stay
  bright; the text eases to the matched line and stops when he stops (`window.tpFeed(text)` is the test
  hook the screenshots use).
- Question detection on the call audio: question mark, or a sentence shape that opens like a question
  (English and Arabic openers), 900ms of quiet, 4s cooldown. The answer streams in as a
  `# Question` / `# Answer` block formatted for reading.
- Three scroll modes: auto speed, words per minute, voice paced.
- Mirror horizontal and vertical, text only so controls stay readable.
- Text size, line spacing, column width, side margin, four font stacks, six colour schemes, glass cards.
- Read line with drag handle, countdown, pause/resume, jump, restart, cue points (`#` line), fullscreen,
  auto-hiding bar, wake lock, progress and time left, compact overlay mode, picture-in-picture float.
- Keys: space/enter, arrows, page up/down, +/-, M, V, F, R, S, C, H, N, Esc, 1-9, `,` `.`, and
  Ctrl+Shift+L listen, Ctrl+Shift+X panic hide.
- Arabic: direction auto-detected per script, `dir=rtl`, Arabic font stacks, letter-spacing 0, and mirror
  is a pure CSS flip so the reflection reads correctly.
- PWA: `manifest.webmanifest`, `sw.js` cache-first shell with a versioned cache, `/api/` excluded.

## Windows overlay build

Source: `/workspace/teleprompter-desktop` (`main.js`, `package.json`, `assets/icon.png`).
Artifact: `/workspace/Teleprompter-1.0.0-win-x64.zip` (about 151 MB), which unzips to
`win-unpacked/Teleprompter.exe` plus `READ-ME-FIRST.txt`.

It is the same web page in an Electron shell with: frameless transparent always-on-top window,
`setContentProtection(true)` so it stays out of a screen share, global hotkeys that fire while Zoom has
focus (Ctrl+Shift+L / N / H / X), and call audio through Chromium loopback with no picker
(`setDisplayMediaRequestHandler` with `audio: 'loopback'`).

Not an `.exe` installer: electron-builder's NSIS target needs wine to generate the uninstaller and this
machine has no wine. Rebuild a portable folder with
`cd /workspace/teleprompter-desktop && npx electron-builder --win --x64 --dir`, then zip
`dist/win-unpacked`. On a Windows machine with wine or on Windows itself, `npx electron-builder --win`
produces the NSIS installer. The build is unsigned, so SmartScreen says "Windows protected your PC";
the read-me says More info then Run anyway, and never to disable SmartScreen.

## Deploying a change (GitHub web UI, no token in this environment)

1. `https://github.com/yassinemohamedali/teleprompter/edit/main/<file>`.
2. Wait for `.cm-content`; the commit button is disabled until the editor loads.
3. Fill the whole file with `form-input --value-file <path>` (verified byte-exact against the live file
   with `curl` afterwards).
4. **Bump `CACHE_VERSION` in `sw.js` on every deploy** (now `teleprompter-2026-12-17e`). Cache-first
   means an installed copy keeps serving the old page if the cache name does not change. Even with a
   bump, the new build lands on his second open.
5. `Commit changes...` then `Commit changes` in the dialog. Vercel deploys in well under a minute;
   GitHub Pages takes 30-60s.

New files: type the whole path with real keystrokes into the file-name box
(`--mode=keystrokes --value "api/interview.js"`). A bulk value write silently drops the folder, which
is what created the stray `api/interview.js/api` path on 17 Dec (deleted in commit c51dfcb).

## Loose ends

- Vercel emailed him on 16 Dec that the free team is at 90% of its Fluid Active CPU. The page is
  static; only the interview function uses CPU.
- The Vercel project has one free project slot left. Do not spend it on a duplicate project; this
  repo deploys itself.
- The Windows build has not been run on Windows yet. It packages and its JS is syntax checked, but the
  first real launch is on his machine; if it misbehaves, the likely knobs are `transparent`/`hasShadow`
  in `main.js` and the injected overlay CSS.
