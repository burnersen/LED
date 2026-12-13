// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Checks in a real browser (Chromium through Playwright):
//   node tests/browser.js            (builds dist/ first with php)
// Screens from a small phone to a TV, every style and clock draws without
// errors, the stage fills the screen, two taps stop it, night mode stays
// true black, and the app starts offline without an error.
'use strict';
const { chromium, devices } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const net = require('net');

const root = path.join(__dirname, '..');
let fails = 0, checks = 0;
function check(ok, what) { checks++; if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + what); }

function freePort() {
  return new Promise((res) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
}

(async () => {
  execFileSync('php', [path.join(root, 'tools/build.php'), '1.0.0'], { stdio: 'inherit' });
  const dist = path.join(root, 'dist');
  require('fs').writeFileSync(path.join(dist, '.lauftext-noupdate'), '');
  const port = await freePort();
  const srv = spawn('php', ['-S', '127.0.0.1:' + port, '-t', dist, path.join(dist, 'index.php')], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const url = 'http://127.0.0.1:' + port + '/';
  const browser = await chromium.launch();
  try {
    const screens = [
      ['small phone', { viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
      ['iPhone portrait', devices['iPhone 14 Pro']],
      ['iPhone landscape', devices['iPhone 14 Pro landscape']],
      ['iPad', devices['iPad Pro 11']],
      ['TV 1080p', { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }],
      ['TV 4K', { viewport: { width: 3840, height: 2160 }, deviceScaleFactor: 1 }],
    ];
    for (const [name, dev] of screens) {
      const ctx = await browser.newContext(dev);
      const p = await ctx.newPage();
      const errs = [];
      p.on('pageerror', (e) => errs.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto(url);
      await p.waitForTimeout(500);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      check(overflow <= 1, name + ': nothing sticks out to the side');
      await p.evaluate(() => LT.app.play());
      await p.waitForTimeout(700);
      const fill = await p.evaluate(() => { const r = document.getElementById('screen').getBoundingClientRect(); return [r.width, r.height, innerWidth, innerHeight]; });
      check(Math.abs(fill[0] - fill[2]) < 2 && Math.abs(fill[1] - fill[3]) < 2, name + ': the stage fills the whole screen');
      const box = { x: fill[2] / 2, y: fill[3] / 2 };
      const tap = async () => { if (dev.hasTouch) await p.touchscreen.tap(box.x, box.y); else await p.mouse.click(box.x, box.y); await p.waitForTimeout(150); };
      check(await p.evaluate(() => LT.app.status().armed), name + ': waits for a tap before it starts');
      check(await p.evaluate(() => !LT.app.status().rotated), name + ': follows how the device is held (no turning)');
      await tap();
      const st = await p.evaluate(() => LT.app.status());
      check(st.playing && !st.armed, name + ': the first tap starts');
      await p.waitForTimeout(500);
      await tap();
      check(await p.evaluate(() => !document.getElementById('stage').hidden), name + ': one tap does not stop');
      if (dev.hasTouch) await p.touchscreen.tap(box.x, box.y); else await p.mouse.click(box.x, box.y);
      await p.waitForTimeout(150);
      check(await p.evaluate(() => document.getElementById('stage').hidden), name + ': the second tap stops');
      check(errs.length === 0, name + ': no errors' + (errs.length ? ' (' + errs.join('; ') + ')' : ''));
      await ctx.close();
    }

    // Every style and clock draws (some light on the screen), night stays black.
    const ctx = await browser.newContext(devices['iPhone 14 Pro landscape']);
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(url);
    await p.waitForTimeout(500);
    const res = await p.evaluate(() => {
      const out = [];
      const cv = document.createElement('canvas');
      const r = new LT.Renderer(cv, { preview: true });
      r.resize(400, 180, 1);
      const base = LT.app.renderCfg(true);
      const lit = () => { const d = cv.getContext('2d').getImageData(0, 0, 400, 180).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 120) n++; return n; };
      for (const s of LT.STYLES) for (const dir of ['left', 'up', 'static']) {
        const c = JSON.parse(JSON.stringify(base)); c.mode = 'text'; c.style = s.id; c.dir = dir; c.text = 'Hallo Welt ♥ 😀 ÄÖÜß';
        r.setConfig(c); r.restart(0); r.frame(s.id === 'morse' ? 100 : 2500, new Date(2026, 11, 13, 3, 47, 12));
        out.push([s.id + ' ' + dir, lit()]);
      }
      for (const id of LT.CLOCK_STYLES) for (const night of [false, true]) {
        const c = JSON.parse(JSON.stringify(base)); c.mode = 'clock'; c.clock.style = id; c.clock.seconds = true; c.clock.ticker = true; c.clock.tickerText = 'Gute Nacht'; c.color = 'auto';
        if (night) c.night = { mode: 'on', brightness: 0.6, color: 'red', from: '22:00', to: '07:00' };
        r.setConfig(c); r.restart(0); r.frame(5000, new Date(2026, 11, 13, 3, 47, 12));
        out.push(['clock ' + id + (night ? ' night' : ''), lit()]);
      }
      return out;
    });
    for (const [n, l] of res) check(l > 30, n + ' draws something');
    for (const tab of ['text', 'clock']) {
      await p.evaluate((t) => { document.querySelector('[data-tab=' + t + ']').click(); }, tab);
      const bt = await p.evaluate(() => LT.blackTest());
      check(bt.stray === 0 && bt.offPct > 0.5, tab + ': night frame is true black around the content (' + (bt.offPct * 100).toFixed(1) + ' % off)');
    }
    check(errs.length === 0, 'no errors while drawing' + (errs.length ? ' (' + errs.join('; ') + ')' : ''));

    // Offline: the service worker answers, the app starts without an error.
    await p.reload();
    await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }).catch(() => {});
    await ctx.setOffline(true);
    const errs2 = [];
    p.on('pageerror', (e) => errs2.push(e.message));
    let ok = true;
    try { await p.reload({ waitUntil: 'load' }); } catch (e) { ok = false; }
    await p.waitForTimeout(500);
    const started = ok && await p.evaluate(() => !!(window.LT && LT.app && document.getElementById('preview')));
    check(started, 'offline: the app starts from the cache');
    check(errs2.length === 0, 'offline: no error' + (errs2.length ? ' (' + errs2.join('; ') + ')' : ''));
    await ctx.close();
  } finally {
    await browser.close();
    srv.kill();
    require('fs').unlinkSync(path.join(dist, '.lauftext-noupdate'));
  }
  console.log('\n' + checks + ' checks, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
