// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Every combination that can be switched on together, in a real browser:
//   node tests/combos.js            (builds dist/ first with php)
// Every text style x direction x effect (wave, mirror, blink, no smooth,
// capitals, fine pixel font) and every clock with and without seconds:
//   - draws without an error and puts light on the screen,
//   - wave and mirror keep about the same amount of light as without them
//     (catches things drawn too often, like a cursor after every letter),
//   - a frame stays fast enough (time limits are generous: headless
//     Chromium draws in software, a phone is much faster),
//   - at night everything around the content is exactly #000000.
// LT_PERF=1 prints the frame time of every combination.
'use strict';
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const net = require('net');

const root = path.join(__dirname, '..');
let fails = 0, checks = 0;
function check(ok, what) { checks++; if (!ok) { fails++; console.log('  FAIL ' + what); } }

function freePort() {
  return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
}

(async () => {
  execFileSync('php', [path.join(root, 'tools/build.php'), '1.0.0'], { stdio: 'ignore' });
  const dist = path.join(root, 'dist');
  require('fs').writeFileSync(path.join(dist, '.lauftext-noupdate'), '');
  const port = await freePort();
  const srv = spawn('php', ['-S', '127.0.0.1:' + port, '-t', dist, path.join(dist, 'index.php')], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 852, height: 393 }, deviceScaleFactor: 2 });
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto('http://127.0.0.1:' + port + '/');
    await page.waitForTimeout(600);
    const res = await page.evaluate(() => {
      const W = 852, H = 393, D = 2;
      const cv = LT.makeCanvas(W * D, H * D);
      const r = new LT.Renderer(cv, { preview: false });
      r.resize(W, H, D);
      const g = cv.getContext('2d');
      const base = LT.app.renderCfg(false);
      base.bgImage = '';
      base.text = 'Hallo Welt, ein langer Lauftext mit gyp, äöüß, ♥ und 12:34';
      const day = new Date(2026, 11, 13, 14, 25, 0);
      const time = (cfg, frames) => {
        r.setConfig(cfg); r.restart(0);
        r.frame(16, day); g.getImageData(0, 0, 1, 1);
        let tot = 0, max = 0;
        for (let i = 1; i <= frames; i++) {
          const t0 = performance.now();
          r.frame(16 + i * 16.7, new Date(day.getTime() + i * 16.7));
          g.getImageData(0, 0, 1, 1);
          const dt = performance.now() - t0;
          tot += dt; max = Math.max(max, dt);
        }
        return tot / frames;
      };
      const light = () => { const d = g.getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) if (d[i] + d[i + 1] + d[i + 2] > 90) n++; return n; };
      // Stray light at night: lit pixels far from every bright pixel. Glow
      // right around the letters belongs to them; a lit background,
      // texture or decoration elsewhere does not.
      const stray = () => {
        const w = cv.width, h = cv.height, d = g.getImageData(0, 0, w, h).data;
        const bs = Math.max(4, Math.round(h / 40)), bw = Math.ceil(w / bs), bh = Math.ceil(h / bs), R = 9;
        const bright = new Uint8Array(bw * bh), near = new Uint8Array(bw * bh);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          if (Math.max(d[i], d[i + 1], d[i + 2]) > 40) bright[Math.floor(y / bs) * bw + Math.floor(x / bs)] = 1;
        }
        for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
          if (!bright[by * bw + bx]) continue;
          for (let yy = Math.max(0, by - R); yy <= Math.min(bh - 1, by + R); yy++) for (let xx = Math.max(0, bx - R); xx <= Math.min(bw - 1, bx + R); xx++) near[yy * bw + xx] = 1;
        }
        let n = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (near[Math.floor(y / bs) * bw + Math.floor(x / bs)]) continue;
          const i = (y * w + x) * 4;
          if (d[i] || d[i + 1] || d[i + 2]) n++;
        }
        return n;
      };
      const out = [];
      const fxs = ['none', 'wave', 'mirror', 'blink', 'rough', 'caps', 'fine'];
      for (const s of LT.STYLES) for (const dir of ['left', 'up', 'static']) {
        const lit = {};
        for (const fx of fxs) {
          if (fx === 'fine' && s.kind !== 'matrix') continue;
          const c = JSON.parse(JSON.stringify(base));
          Object.assign(c, { mode: 'text', style: s.id, dir: dir, wave: fx === 'wave', mirror: fx === 'mirror', blink: fx === 'blink', smooth: fx !== 'rough', pixelFont: fx === 'fine' ? 'fine' : 'classic' });
          if (fx === 'caps') c.text = c.text.toUpperCase();
          let ms = -1, err = '';
          try { ms = time(c, 8); r.frame(s.id === 'morse' ? 100 : 2000, day); lit[fx] = light(); } catch (e) { err = e.message; }
          out.push({ kind: 'text', id: s.id, dir: dir, fx: fx, ms: ms, lit: lit[fx] || 0, err: err });
        }
        out.push({ kind: 'ratio', id: s.id, dir: dir, wave: lit.wave / lit.none, mirror: lit.mirror / lit.none });
        const c = JSON.parse(JSON.stringify(base));
        Object.assign(c, { mode: 'text', style: s.id, dir: dir, night: { mode: 'on', brightness: 0.6, color: 'red', from: '22:00', to: '07:00' } });
        r.setConfig(c); r.restart(0); r.frame(s.id === 'morse' ? 100 : 2000, day);
        out.push({ kind: 'night', id: s.id + ' ' + dir, stray: stray() });
      }
      for (const id of LT.CLOCK_STYLES) for (const sec of [false, true]) {
        const c = JSON.parse(JSON.stringify(base));
        c.mode = 'clock'; c.clock.style = id; c.clock.seconds = sec; c.clock.ticker = sec; c.clock.tickerText = 'Gute Nacht';
        let ms = -1, err = '';
        try { ms = time(c, 8); } catch (e) { err = e.message; }
        out.push({ kind: 'clock', id: id, fx: sec ? 'seconds' : '', ms: ms, lit: light(), err: err });
        c.night = { mode: 'on', brightness: 0.6, color: sec ? 'keep' : 'red', from: '22:00', to: '07:00' };
        c.clock.ticker = false;
        r.setConfig(c); r.restart(0); r.frame(2000, day);
        out.push({ kind: 'night', id: 'clock ' + id + (sec ? ' seconds' : ''), stray: stray(), lit: light() });
      }
      return out;
    });
    const perf = process.env.LT_PERF === '1';
    let slow = 0;
    for (const x of res) {
      const name = x.kind === 'clock' ? 'clock ' + x.id + ' ' + x.fx : x.id + ' ' + x.dir + ' ' + x.fx;
      if (x.kind === 'text' || x.kind === 'clock') {
        if (perf) console.log(x.ms.toFixed(1).padStart(6) + ' ms  ' + name);
        check(!x.err, name + ': draws without an error ' + x.err);
        check(x.lit > 30, name + ': puts light on the screen');
        check(x.ms < 40, name + ': frame time ' + x.ms.toFixed(1) + ' ms');
        if (x.ms > 12) slow++;
      } else if (x.kind === 'ratio') {
        check(x.wave > 0.6 && x.wave < 1.4, x.id + ' ' + x.dir + ': wave keeps the amount of light (' + x.wave.toFixed(2) + ')');
        check(x.mirror > 0.6 && x.mirror < 1.4, x.id + ' ' + x.dir + ': mirror keeps the amount of light (' + x.mirror.toFixed(2) + ')');
      } else if (x.kind === 'night') {
        check(x.stray === 0, x.id + ': night is true black around the content (' + x.stray + ' stray)');
        if (x.lit !== undefined) check(x.lit > 30, x.id + ': night still shows something');
      }
    }
    check(errs.length === 0, 'no page errors' + (errs.length ? ' (' + errs.join('; ') + ')' : ''));
    console.log(checks + ' checks, ' + fails + ' failed, ' + slow + ' combinations over 12 ms (software drawing)');
  } finally {
    await browser.close();
    srv.kill();
    try { require('fs').unlinkSync(path.join(dist, '.lauftext-noupdate')); } catch (e) { /* gone */ }
  }
  process.exit(fails ? 1 : 0);
})();
