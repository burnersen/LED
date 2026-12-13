# Instructions for AI in this project

Applies to every AI working here (`AGENTS.md` points here). This file is public: only write what anyone may read. Private notes go to `_notes/` (not committed).

## Basis

- This project follows the **dev-starterkit** (`burnersen/dev-starterkit`, private). Kit version when created: **3.3**. Before larger work, fetch the kit, read `00-INDEX.md` and only the guides the task needs.
- **Language**: everything written into this repo is English (code, comments, commits, `README.md`, docs, release notes). `README.de.md` is the German README (`09`, D13). The chat with the user is German, casual, without dashes. New UI texts go into both tables of `src/js/i18n.js` (the tests compare them).
- First say how you understood the task, wait for an okay on anything larger.
- During longer work the owner wants a short status in the chat about every 5 minutes.

## Profile

| | |
|---|---|
| Purpose | LED running text and night clock as a PWA, full screen on phones |
| Visibility | public |
| Language of code, comments, commits, docs | English |
| Language of the user interface | German and English (switch, default from the phone) |
| Platforms | iPhone/iPad home screen app, Android, desktop browsers; server: web space with PHP 7.4 or newer |
| License | AGPL-3.0-only |

## Decisions that differ from the kit (owner's choice)

- **One file** (`index.php`) instead of the `php-web` template: the app has no accounts and no data on the server. The sources stay apart in `src/`; `tools/build.php` packs them. Routes `?a=js`, `?a=css`, `?a=sw` keep the strict CSP without inline script or style (S14, G8).
- **Automatic self update** (exception to S13, decided 13.12.2026): on page calls, at most every 10 minutes, checked with SHA256SUMS.txt (S5), no downgrade, `.bak` kept, switch off with `.lauftext-noupdate`.
- **Look**: dark only, own design (a light show on black), not the navy and amber house style.

## Commands

```
php tools/build.php 1.2.3     # dist/index.php + SHA256SUMS.txt (the release workflow does this)
php tests/run.php             # server, routes, headers, self update
node --test tests/*.test.js            # logic
node tests/browser.js         # Chromium: screens, styles, taps, night black, offline (needs playwright)
node tests/combos.js          # Chromium: every style x direction x effect, every clock: errors, light, frame time, night black (LT_PERF=1 prints times)
```

Release: write `.github/release-notes/1.2.3.md`, then push the tag `v1.2.3`.

## Structure

- `src/server.php`: router, headers, manifest, self update; the built file embeds the others as nowdoc strings.
- `src/js/core.js` (no DOM: pixel font, wrap, clock texts, word clock, night window, pixel shift), `styles.js` and `styles2.js` (text styles, static backgrounds), `render.js` (renderer, matrix, backgrounds, rotation, shift), `clock.js` and `clock2.js` (clock styles; `LT.addClock` registers one), `i18n.js`, `ui.js` (editor, player, service worker registration).
- `src/sw.js`: page network first with a 4 s timeout, versioned files cache first. Offline must never show an error.

## Rules that hold it together

- Night mode: the background is painted `#000000` and nothing else; styles check `e.night` and leave out tiles, textures and unlit parts. `LT.blackTest()` and `tests/browser.js` check it.
- Every movement is computed from time (`LT.scrollPos`, `LT.pixelShift`), never per frame, so 60 and 120 Hz look the same.
- Smooth means cheap frames: text styles draw their look once (`cache`, or `base` plus a small `live` part) and then only move pictures; positions are snapped to whole device pixels; clocks are drawn into a layer when the time changes (`LT.CLOCK_LIVE` for those with motion). A new style or clock must pass `tests/combos.js`.
- The picture follows how the device is held (`rotate: 'off'` is the default); "start with a tap" is on by default.
- The player never has a visible control; stopping must always work (double tap, Escape, back gesture).
