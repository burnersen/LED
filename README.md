# LED Lauftext

**English** · [Deutsch](README.de.md)

A running text and night clock for the phone, full screen, as one file for your own web space. Type a message, pick a style, press play, hold the phone up and tap: only the text is on the screen. Tap twice to stop.

<p align="center"><img src="screenshots/editor-en.png" alt="The editor with live preview" width="720"></p>
<p align="center"><img src="screenshots/play-text-en.png" alt="Running text in full screen (style Neon)" width="360"> <img src="screenshots/play-clock-en.png" alt="Night clock (style Flip clock)" width="360"></p>

- **63 text styles** in nine groups: classic boards (LED dots, stadium, bus sign, flip dots, split-flap), pixel shapes (diamonds, hearts, stars, crosses, rings, mosaic, embers, LCD), light and show, retro (terminal, synthwave), modern (glitch, chrome, hologram, code rain, heartbeat), paper and signs (typewriter, rubber stamp, newspaper, label tape, stencil, blueprint, road sign, light box), 3D and metal (outline, 3D block, long shadow, gold, bubble gum), hand made (chalk, handwriting, graffiti, wood burning), elements (fire, ice, water reflection, rain, snow, lava, northern lights, candlelight) and party (disco, glitter, cinema sign, laser, light painting, fireworks, equalizer).
- **Upper and lower case**: the pixel font has its own lower case letters with descenders; a switch shows capitals only.
- **Movement**: left, right, up, down or still; stepless speed; smooth glide between the dots (or dot by dot like an old board); blink, wave, mirror.
- **Colours and backgrounds**: style colour, swatches, any colour, rainbow; black, colour, gradient, your own photo (stays on the device), stars, plasma.
- **Clock** with weekday and date, seconds optional, 24 or 12 hours, in 37 styles. Digital: LED, flip clock, 7 segment, Nixie tubes, neon, terminal, minimal, LCD, counter, pixel game, upright, bold and outline, scoreboard, Roman numerals, big seconds. Analogue: plain, classic Roman, modern, pilot, diver, neon ring, LED ring, radar, 24 hours, kids clock, dots only. Special: word clock, binary, rings, bars, dot field, world clock, tear-off calendar, sun arc, hourglass, day in per cent, colour clock. Optional text running under it.
- **Start with a tap**: after "Play" the screen stays black until you tap, so you can hold the phone up first (can be switched off). The picture follows how the phone is held: upright plays upright, sideways plays sideways.
- **The screen stays on** while playing (Wake Lock, asked for again whenever the system drops it; on the iPhone in the home screen app from iOS 18.4).
- **Night mode** (on, off, or by time): the background is exactly `#000000`, so on OLED screens those pixels are switched off. No grey parts, no textures. Dimming and red or amber night colours.
- **Burn-in protection** for everything shown: the content moves a few pixels on a slow, irregular path; standing content (clock, still text) jumps to a new place every 3 minutes. A built-in black test counts the pixels that are fully off.
- **Never locked out**: two taps anywhere stop it (one tap if you prefer), Escape and the back gesture too.
- **Offline**: once opened, the app starts without a network, without an error.
- **Updates itself**: see below.
- German and English, favourites, recent texts, "surprise me". No account, no tracking, nothing leaves the phone.

## Install

1. Download `index.php` from the [latest release](https://github.com/burnersen/LED/releases/latest).
2. Upload it into an empty folder or subdomain of your web space (PHP 7.4 or newer, HTTPS). Nothing else is needed: no database, no other files.
3. Open the address on the phone:
   - **iPhone/iPad**: Safari, Share, "Add to Home Screen". The app then opens without Safari bars.
   - **Android**: Chrome, "Install app".

## Full screen, honestly

| | iPhone (home screen app) | Android | iPad, desktop |
|---|---|---|---|
| Browser bars | gone | gone | gone (full screen API) |
| Status bar | hidden by iOS in landscape | hidden | hidden |
| Home indicator (thin line at the bottom) | stays: web apps cannot hide it | not there | not there |
| Screen stays on | yes (Wake Lock, iOS 18.4 or newer) | yes | yes |
| Turn to landscape | hold it sideways, or "show turned" (works with the rotation lock on) | locked to landscape while playing | as the screen is |

Mirroring an iPad or iPhone to a TV (AirPlay) shows the device's own picture: the app fills the device screen, the TV adds black bars where its shape differs. Opened on a computer or a TV browser, the app fills that screen.

## Updates

- **Server**: after a page has been sent, at most every 10 minutes, `index.php` asks GitHub for the newest release. A newer version is only taken if its SHA-256 matches `SHA256SUMS.txt` of the release; never an older one. The previous file stays as `index.php.bak`. The result of the last check is in `.lauftext-update.json`. To switch it off, create an empty file `.lauftext-noupdate` next to `index.php`. The folder must be writable by PHP for this to work.
- **Phone**: every start asks the server for the page first; a new version takes over at once. Without a network the stored copy starts.

Network use: the server talks to `api.github.com` and GitHub's download servers for the update check, nothing else. The page talks only to its own server.

## Development

```
php tools/build.php [version]   # src/ and assets/ -> dist/index.php + SHA256SUMS.txt
php tests/run.php               # build, routes, headers, self update against a fake GitHub
node --test tests/*.test.js              # logic: font, clock, word clock, night mode, pixel shift, texts
node tests/browser.js           # Chromium: screens from 320 px to 4K, all styles, taps, night black, offline
node tests/combos.js            # Chromium: every style x direction x effect and every clock: errors, light, frame time, night black
node tools/make-icons.js        # redraw the icons (committed PNGs)
```

Release: write `.github/release-notes/1.2.3.md`, push the tag `v1.2.3`.

## License

AGPL-3.0-only, see [LICENSE](LICENSE).
