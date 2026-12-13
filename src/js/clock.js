// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// The clock: time (seconds optional), weekday and date in ten styles, plus an
// optional ticker text along the bottom. The clock stands still, so it gets
// the jumps of render.js (e.jx, e.jy) on top of the slow pixel shift. In the
// night mode nothing but the lit parts is drawn: no dials, tubes or tiles.
(function (g) {
  'use strict';
  const LT = g.LT = g.LT || {};

  const COLORS = {
    led: '#ff3b30', flip: '#e8e8e8', seg7: '#ff2a1a', nixie: '#ff8a2a', neon: '#ff4fd8',
    terminal: '#39ff6a', minimal: '#ffffff', words: '#ffffff', binary: '#3d7bff', analog: '#ffffff',
  };
  LT.CLOCK_STYLES = Object.keys(COLORS);
  LT.clockColor = (id) => COLORS[id] || '#ffffff';

  const SEG = { // segments a b c d e f g per digit
    0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
  };

  function fit(ctx, str, fontFn, maxW, maxH) {
    let px = maxH;
    ctx.font = fontFn(px);
    const w = ctx.measureText(str).width;
    if (w > maxW) px *= maxW / w;
    ctx.font = fontFn(px);
    return px;
  }

  // A small picture per digit, drawn once: clocks with seconds then only
  // put pictures together instead of drawing glowing text every second.
  function glyph(r, key, w, h, m, draw) {
    if (!r.glyphs) r.glyphs = new Map();
    key += '|' + r.dpr + '|' + Math.round(w * 10) + '|' + Math.round(h * 10);
    let gl = r.glyphs.get(key);
    if (!gl) {
      if (r.glyphs.size > 300) r.glyphs.clear();
      const c = LT.makeCanvas((w + 2 * m) * r.dpr, (h + 2 * m) * r.dpr);
      const x = c.getContext('2d');
      x.scale(r.dpr, r.dpr);
      x.textBaseline = 'middle';
      draw(x, m, m);
      gl = { c: c, m: m, w: w + 2 * m, h: h + 2 * m };
      r.glyphs.set(key, gl);
    }
    return gl;
  }
  function putGlyph(ctx, gl, x, y) { ctx.drawImage(gl.c, x - gl.m, y - gl.m, gl.w, gl.h); }

  function centerText(ctx, str, x, y) {
    ctx.textAlign = 'center';
    ctx.fillText(str, x, y);
    ctx.textAlign = 'left';
  }

  // Most clocks change once a second at most: they are drawn into a canvas
  // of their own when the time changes and only moved in between. Clocks
  // with motion (hands, flips, sand) set `live` and draw every frame.
  LT.CLOCK_LIVE = { flip: true, analog: true };
  LT.CLOCK_KEY = { terminal: (e) => Math.floor(e.t * 1.6) % 2 };
  LT.drawClock = function (r, ctx, e) {
    const cfg = r.cfg;
    const c = cfg.clock || {};
    const id = LT.CLOCK_STYLES.indexOf(c.style) >= 0 ? c.style : 'led';
    const d = e.date;
    const ticker = !!(c.ticker && c.tickerText);
    const live = !!LT.CLOCK_LIVE[id];
    const jx = live ? e.jx : 0, jy = live ? e.jy : 0;
    const bw = e.W * 0.8;
    const bh = e.H * (ticker ? 0.64 : 0.78);
    const bx = (e.W - bw) / 2 + jx;
    const by = (ticker ? e.H * 0.05 : (e.H - bh) / 2) + jy;
    const time = LT.timeText(d, { seconds: !!c.seconds, h12: !!c.h12 });
    const showDate = c.date !== false;
    const dateLong = showDate ? LT.dateText(d, e.lang, { weekday: c.weekday !== false }) : '';
    const box = { x: bx, y: by, w: bw, h: bh, th: showDate ? bh * 0.72 : bh, dy: by + bh * 0.8, dh: bh * 0.2 };
    if (live) {
      LT.CLOCK_DRAW[id](r, ctx, e, box, time, dateLong, c);
    } else {
      const extra = LT.CLOCK_KEY[id] ? LT.CLOCK_KEY[id](e, c) : '';
      const key = [id, time, dateLong, e.W, e.H, r.dpr, e.color, e.night, e.lang, !!c.seconds, !!c.h12, ticker, r.cfg.offDots !== false, extra].join('|');
      let cc = r.clockCache;
      if (!cc || cc.key !== key) {
        if (!cc) cc = r.clockCache = { canvas: LT.makeCanvas(1, 1), key: '' };
        const cv = cc.canvas;
        const cw = Math.ceil(e.W * r.dpr), ch = Math.ceil(e.H * r.dpr);
        if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
        const x = cv.getContext('2d');
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.globalAlpha = 1;
        x.clearRect(0, 0, cw, ch);
        x.setTransform(r.dpr, 0, 0, r.dpr, 0, 0);
        x.textBaseline = 'middle';
        x.textAlign = 'left';
        LT.CLOCK_DRAW[id](r, x, Object.assign({}, e, { jx: 0, jy: 0 }), box, time, dateLong, c);
        LT.noGlow(x);
        cc.key = key;
      }
      ctx.drawImage(cc.canvas, e.jx, e.jy, e.W, e.H);
    }
    if (ticker) drawTicker(ctx, e, c.tickerText);
  };

  // Draws text in a text style (draw, or base plus live) for the clocks.
  LT.styleText = function (ctx, st, text, x, y, px, e) {
    (st.draw || st.base).call(st, ctx, text, x, y, px, e);
    if (st.live) { ctx.font = st.font(px); st.live(ctx, text, x, y, px, e, ctx.measureText(text).width); }
  };

  function drawTicker(ctx, e, text) {
    const px = e.H * 0.11;
    ctx.font = LT.font('700', px, LT.FAM.sans);
    const w = ctx.measureText(text).width;
    const x = LT.scrollPos(e.t, LT.speedFactor(e.speed) * e.H, e.W, w);
    ctx.fillStyle = e.color;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, e.H * 0.86);
  }

  function dateLine(ctx, e, box, str, fam, weight, alpha) {
    if (!str) return;
    fit(ctx, str, (p) => LT.font(weight || '500', p, fam || LT.FAM.sans), box.w, box.dh * 0.8);
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * (alpha || 0.8);
    ctx.fillStyle = e.color;
    centerText(ctx, str, box.x + box.w / 2, box.dy + box.dh / 2);
    ctx.globalAlpha = a;
  }

  const D = {};

  // LED dot matrix: big time, small date (short form) underneath.
  D.led = function (r, ctx, e, box, time, dateLong, c) {
    const style = LT.style('led');
    const dateShort = dateLong ? LT.dateText(e.date, e.lang, { short: true, weekday: c.weekday !== false }) : '';
    const bm = r.cachedBitmap('clock|' + time + '|' + dateShort, () => {
      const t = LT.scaleBitmap(LT.textBitmap(time), 2);
      return dateShort ? LT.stack([t, LT.textBitmap(dateShort.toUpperCase())], 3) : t;
    });
    const dpr = r.dpr;
    const cellDev = Math.max(2, Math.floor(Math.min(box.w / bm.w, box.h / bm.h) * dpr));
    const cell = cellDev / dpr;
    const ox = Math.round((box.x + (box.w - bm.w * cell) / 2) * dpr) / dpr;
    const oy = Math.round((box.y + (box.h - bm.h * cell) / 2) * dpr) / dpr;
    const lit = r.sprite(style, e.color, cellDev, true, e.night);
    const pad = lit.pad / dpr, sz = lit.size / dpr;
    if (!e.night && cfgOff(r)) {
      // Off dots over the whole screen, on the same grid as the digits.
      const off = r.sprite(style, LT.rgba(e.color.charAt(0) === '#' ? e.color : '#ff3b30', style.off), cellDev, false, false);
      const gx = ((ox % cell) + cell) % cell, gy = ((oy % cell) + cell) % cell;
      r.fillOffDots(ctx, off, cell, gx, gy, -cell, -cell, e.W + 2 * cell, e.H + 2 * cell);
    }
    for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) {
      if (!bm.on[y * bm.w + x]) continue;
      ctx.drawImage(lit.canvas, ox + x * cell - pad, oy + y * cell - pad, sz, sz);
    }
  };
  function cfgOff(r) { return r.cfg.offDots !== false; }

  // Flip clock with folding cards.
  D.flip = function (r, ctx, e, box, time, dateLong) {
    const chars = Array.from(time);
    const unit = (ch) => (ch === ':' ? 0.4 : ch === ' ' ? 0.3 : 1);
    const U = chars.reduce((s, ch) => s + unit(ch), 0) + 0.08 * (chars.length - 1);
    let th = box.th * 0.92;
    let tw = th / 1.4;
    if (tw * U > box.w) { tw = box.w / U; th = tw * 1.4; }
    const total = tw * U;
    let x = box.x + (box.w - total) / 2;
    const y = box.y + (box.th - th) / 2;
    const st = r.flip;
    if (st.prev.length !== chars.length) { st.prev = time; st.since = []; st.old = []; }
    const fnt = LT.font('700', th * 0.78, LT.FAM.sans);
    chars.forEach((ch, i) => {
      const w = tw * unit(ch);
      if (ch === ':') {
        ctx.fillStyle = e.color;
        const s = tw * 0.12;
        ctx.fillRect(x + w / 2 - s / 2, y + th * 0.32, s, s);
        ctx.fillRect(x + w / 2 - s / 2, y + th * 0.62, s, s);
      } else if (ch !== ' ') {
        if (st.prev[i] !== ch) { st.old[i] = st.prev[i]; st.since[i] = e.t; }
        const p = st.since[i] !== undefined ? (e.t - st.since[i]) / 0.45 : 1;
        if (p >= 1 || st.old[i] === undefined) {
          card(ctx, e, x, y, w, th, ch, fnt, 'both');
        } else {
          card(ctx, e, x, y, w, th, ch, fnt, 'top');
          card(ctx, e, x, y, w, th, st.old[i], fnt, 'bottom');
          const mid = y + th / 2;
          ctx.save();
          if (p < 0.5) {
            ctx.translate(0, mid); ctx.scale(1, 1 - p * 2); ctx.translate(0, -mid);
            card(ctx, e, x, y, w, th, st.old[i], fnt, 'top');
          } else {
            ctx.translate(0, mid); ctx.scale(1, p * 2 - 1); ctx.translate(0, -mid);
            card(ctx, e, x, y, w, th, ch, fnt, 'bottom');
          }
          ctx.restore();
        }
      }
      x += w + tw * 0.08;
    });
    st.prev = time;
    dateLine(ctx, e, box, dateLong ? dateLong.toUpperCase() : '', LT.FAM.sans, '500', 0.7);
  };

  function card(ctx, e, x, y, w, h, ch, fnt, part) {
    ctx.save();
    ctx.beginPath();
    if (part === 'top') ctx.rect(x - 1, y - 1, w + 2, h / 2 + 1);
    else if (part === 'bottom') ctx.rect(x - 1, y + h / 2, w + 2, h / 2 + 1);
    else ctx.rect(x - 1, y - 1, w + 2, h + 2);
    ctx.clip();
    if (!e.night) {
      const gr = ctx.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, '#232323'); gr.addColorStop(0.5, '#1b1b1b'); gr.addColorStop(0.5, '#151515'); gr.addColorStop(1, '#101010');
      ctx.fillStyle = gr;
      LT.roundRect(ctx, x, y, w, h, w * 0.08);
      ctx.fill();
    }
    ctx.font = fnt;
    ctx.fillStyle = e.color;
    ctx.textBaseline = 'middle';
    centerText(ctx, ch, x + w / 2, y + h / 2 + h * 0.03);
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y + h / 2 - Math.max(1, h * 0.012), w, Math.max(2, h * 0.024));
    ctx.restore();
  }

  // Seven segment display like an old radio alarm clock.
  D.seg7 = function (r, ctx, e, box, time, dateLong) {
    const chars = Array.from(time.replace(/ ?(AM|PM)$/, ''));
    const suffix = (time.match(/(AM|PM)$/) || [''])[0];
    const unit = (ch) => (ch === ':' ? 0.5 : 1.35);
    const U = chars.reduce((s, ch) => s + unit(ch), 0) + (suffix ? 1.2 : 0);
    let dh = box.th * 0.9, dw = dh / 2;
    if (dw * U > box.w) { dw = box.w / U; dh = dw * 2; }
    let x = box.x + (box.w - dw * U) / 2;
    const y = box.y + (box.th - dh) / 2;
    const offC = e.night || !cfgOff(r) ? null : LT.rgba(e.color.charAt(0) === '#' ? e.color : '#ff2a1a', 0.07);
    for (const ch of chars) {
      if (ch === ':') {
        LT.glow(ctx, e, e.color, dw * 0.15);
        ctx.fillStyle = e.color;
        const s = dw * 0.16;
        diamond(ctx, x + dw * 0.25, y + dh * 0.32, s);
        diamond(ctx, x + dw * 0.25, y + dh * 0.68, s);
        LT.noGlow(ctx);
      } else {
        const gl = glyph(r, 'seg|' + ch + '|' + e.color + '|' + offC, dw, dh, dw * 0.3, (g, gx, gy) => segDigit(g, e, gx, gy, dw, dh, SEG[ch] || '', offC));
        putGlyph(ctx, gl, x, y);
      }
      x += dw * unit(ch);
    }
    if (suffix) {
      ctx.font = LT.font('700', dh * 0.25, LT.FAM.sans);
      ctx.fillStyle = e.color;
      ctx.fillText(suffix, x + dw * 0.1, y + dh * 0.15);
    }
    dateLine(ctx, e, box, dateLong, LT.FAM.mono, '700', 0.75);
  };

  function diamond(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - s); ctx.lineTo(cx + s, cy); ctx.lineTo(cx, cy + s); ctx.lineTo(cx - s, cy);
    ctx.closePath(); ctx.fill();
  }

  function segDigit(ctx, e, x, y, w, h, on, offC) {
    const t = w * 0.17, sk = 0; // thickness, slant (none: crisp like a radio alarm clock)
    const hh = h / 2;
    const P = { // segment centre lines: [x1, y1, x2, y2]
      a: [t, 0, w - t, 0], g: [t, hh, w - t, hh], d: [t, h, w - t, h],
      f: [0, t, 0, hh - t], b: [w, t, w, hh - t], e: [0, hh + t, 0, h - t], c: [w, hh + t, w, h - t],
    };
    for (const k of 'abcdefg') {
      const lit = on.indexOf(k) >= 0;
      if (!lit && !offC) continue;
      const p = P[k];
      const sx = (yy) => x + sk * (1 - yy / h); // slant to the right at the top
      const horiz = p[1] === p[3];
      ctx.beginPath();
      if (horiz) {
        const yy = y + p[1];
        ctx.moveTo(sx(p[1]) + p[0], yy);
        ctx.lineTo(sx(p[1]) + p[0] + t / 2, yy - t / 2);
        ctx.lineTo(sx(p[1]) + p[2] - t / 2, yy - t / 2);
        ctx.lineTo(sx(p[1]) + p[2], yy);
        ctx.lineTo(sx(p[1]) + p[2] - t / 2, yy + t / 2);
        ctx.lineTo(sx(p[1]) + p[0] + t / 2, yy + t / 2);
      } else {
        const x0 = p[0];
        ctx.moveTo(sx(p[1]) + x0, y + p[1]);
        ctx.lineTo(sx(p[1] + t / 2) + x0 + t / 2, y + p[1] + t / 2);
        ctx.lineTo(sx(p[3] - t / 2) + x0 + t / 2, y + p[3] - t / 2);
        ctx.lineTo(sx(p[3]) + x0, y + p[3]);
        ctx.lineTo(sx(p[3] - t / 2) + x0 - t / 2, y + p[3] - t / 2);
        ctx.lineTo(sx(p[1] + t / 2) + x0 - t / 2, y + p[1] + t / 2);
      }
      ctx.closePath();
      if (lit) { LT.glow(ctx, e, e.color, w * 0.12); ctx.fillStyle = e.color; } else { LT.noGlow(ctx); ctx.fillStyle = offC; }
      ctx.fill();
    }
    LT.noGlow(ctx);
  }

  // Nixie tubes: orange glowing wire digits.
  D.nixie = function (r, ctx, e, box, time, dateLong) {
    const chars = Array.from(time.replace(/ ?(AM|PM)$/, ''));
    const unit = (ch) => (ch === ':' ? 0.35 : 1);
    const U = chars.reduce((s, ch) => s + unit(ch), 0) + 0.1 * (chars.length - 1);
    let th = box.th * 0.95, tw = th / 1.55;
    if (tw * U > box.w) { tw = box.w / U; th = tw * 1.55; }
    let x = box.x + (box.w - tw * U) / 2;
    const y = box.y + (box.th - th) / 2;
    const fnt = LT.font('300', th * 0.72, '"Helvetica Neue", "Avenir Next", Arial, sans-serif');
    for (const ch of chars) {
      const w = tw * unit(ch);
      if (ch === ':') {
        LT.glow(ctx, e, e.color, w * 0.6);
        ctx.fillStyle = LT.mixWhite(e.color.charAt(0) === '#' ? e.color : '#ff8a2a', 0.3);
        ctx.beginPath(); ctx.arc(x + w / 2, y + th * 0.38, w * 0.14, 0, 6.3); ctx.fill();
        ctx.beginPath(); ctx.arc(x + w / 2, y + th * 0.66, w * 0.14, 0, 6.3); ctx.fill();
        LT.noGlow(ctx);
      } else {
        const gl = glyph(r, 'nixie|' + ch + '|' + e.color + '|' + e.night, w, th, w * 0.5, (g, gx, gy) => {
          if (!e.night) {
            const gr = g.createLinearGradient(gx, 0, gx + w, 0);
            gr.addColorStop(0, 'rgba(70,50,35,0.55)'); gr.addColorStop(0.5, 'rgba(25,18,12,0.35)'); gr.addColorStop(1, 'rgba(70,50,35,0.55)');
            g.fillStyle = gr;
            LT.roundRect(g, gx, gy, w, th, w * 0.45);
            g.fill();
            g.font = fnt;
            g.fillStyle = 'rgba(255,170,90,0.06)';
            for (const n of '0123456789') centerText(g, n, gx + w / 2, gy + th / 2);
          }
          g.font = fnt;
          LT.glow(g, e, e.color, w * 0.35);
          g.fillStyle = e.color;
          centerText(g, ch, gx + w / 2, gy + th / 2);
          LT.glow(g, e, e.color, w * 0.08);
          g.fillStyle = LT.mixWhite(e.color.charAt(0) === '#' ? e.color : '#ff8a2a', 0.55);
          centerText(g, ch, gx + w / 2, gy + th / 2);
          LT.noGlow(g);
        });
        putGlyph(ctx, gl, x, y);
      }
      x += w + tw * 0.1;
    }
    dateLine(ctx, e, box, dateLong, LT.FAM.sans, '400', 0.75);
  };

  // Neon tube writing.
  D.neon = function (r, ctx, e, box, time, dateLong) {
    const st = LT.style('neon');
    const px = fit(ctx, time, st.font, box.w, box.th * 0.85);
    const w = ctx.measureText(time).width;
    let x = box.x + (box.w - w) / 2;
    for (const ch of Array.from(time)) {
      ctx.font = st.font(px);
      const cw = ctx.measureText(ch).width;
      r.drawCached(ctx, e, st, ch, x, box.y + box.th / 2, px);
      x += cw;
    }
    if (dateLong) {
      const dp = fit(ctx, dateLong, st.font, box.w, box.dh * 0.8);
      const dw = ctx.measureText(dateLong).width;
      r.drawCached(ctx, e, st, dateLong, box.x + (box.w - dw) / 2, box.dy + box.dh / 2, dp);
    }
  };

  // Green terminal with a blinking cursor.
  D.terminal = function (r, ctx, e, box, time, dateLong) {
    const st = LT.style('terminal');
    const line = '> ' + time;
    const px = fit(ctx, line + '_', st.font, box.w, box.th * 0.7);
    const w = ctx.measureText(line + '_').width;
    e.last = true;
    LT.styleText(ctx, st, line, box.x + (box.w - w) / 2, box.y + box.th / 2, px, e);
    if (dateLong) {
      const dl = '$ ' + dateLong;
      const dp = fit(ctx, dl, st.font, box.w, box.dh * 0.7);
      const dw = ctx.measureText(dl).width;
      e.last = false;
      LT.styleText(ctx, st, dl, box.x + (box.w - dw) / 2, box.dy + box.dh / 2, dp, e);
    }
  };

  // Thin, large, plain.
  D.minimal = function (r, ctx, e, box, time, dateLong) {
    fit(ctx, time, (p) => LT.font('200', p, LT.FAM.sans), box.w, box.th * 0.95);
    ctx.fillStyle = e.color;
    centerText(ctx, time, box.x + box.w / 2, box.y + box.th / 2);
    dateLine(ctx, e, box, dateLong ? dateLong.toUpperCase() : '', LT.FAM.sans, '400', 0.65);
  };

  // The time in words, plus dots for the minutes between the five minute steps.
  D.words = function (r, ctx, e, box, time, dateLong) {
    const lines = LT.wordClock(e.date, e.lang);
    const area = dateLong ? box.th : box.h;
    const fnt = (p) => LT.font('800', p, LT.FAM.sans);
    let px = (area * 0.85) / (lines.length * 1.15);
    ctx.font = fnt(px);
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (widest > box.w) px *= box.w / widest;
    ctx.font = fnt(px);
    const lh = px * 1.15;
    const y0 = box.y + (area - lh * lines.length) / 2 + lh / 2;
    const a = ctx.globalAlpha;
    lines.forEach((l, i) => {
      ctx.globalAlpha = a * (i === 0 ? 0.55 : 1);
      ctx.fillStyle = e.color;
      centerText(ctx, l, box.x + box.w / 2, y0 + i * lh);
    });
    ctx.globalAlpha = a;
    const extra = e.date.getMinutes() % 5;
    const dy = y0 + lines.length * lh - lh * 0.35;
    for (let i = 0; i < extra; i++) {
      ctx.beginPath();
      ctx.arc(box.x + box.w / 2 + (i - (extra - 1) / 2) * px * 0.5, dy, px * 0.07, 0, 6.3);
      ctx.fill();
    }
    if (dateLong) dateLine(ctx, e, box, dateLong, LT.FAM.sans, '500', 0.7);
  };

  // Binary clock: one column of four dots per digit.
  D.binary = function (r, ctx, e, box, time, dateLong, c) {
    const cols = LT.bcd(e.date, !!c.seconds);
    const n = cols.length;
    const groups = n / 2;
    const U = n + (groups - 1) * 0.8; // gaps between the pairs
    let s = Math.min(box.w / U, box.th / 4.2);
    const total = s * U;
    let x = box.x + (box.w - total) / 2;
    const y = box.y + (box.th - s * 4) / 2;
    const offC = e.night || !cfgOff(r) ? null : LT.rgba(e.color.charAt(0) === '#' ? e.color : '#3d7bff', 0.12);
    cols.forEach((bits, i) => {
      bits.forEach((b, j) => {
        const cx = x + s / 2, cy = y + j * s + s / 2;
        if (b) { LT.glow(ctx, e, e.color, s * 0.3); ctx.fillStyle = e.color; } else if (offC) { LT.noGlow(ctx); ctx.fillStyle = offC; } else return;
        ctx.beginPath(); ctx.arc(cx, cy, s * 0.36, 0, 6.3); ctx.fill();
      });
      LT.noGlow(ctx);
      x += s + (i % 2 === 1 ? s * 0.8 : 0);
    });
    dateLine(ctx, e, box, dateLong ? time + '  ·  ' + dateLong : time, LT.FAM.mono, '700', 0.7);
  };

  // Analogue clock with smooth hands.
  D.analog = function (r, ctx, e, box, time, dateLong, c) {
    const R = Math.min(box.w, box.h) / 2 * 0.98;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const d = e.date;
    const sec = d.getSeconds() + d.getMilliseconds() / 1000;
    const min = d.getMinutes() + sec / 60;
    const hr = (d.getHours() % 12) + min / 60;
    ctx.fillStyle = e.color;
    ctx.strokeStyle = e.color;
    if (!e.night) {
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const big = i % 5 === 0;
        const r1 = R * (big ? 0.86 : 0.92), r2 = R * 0.97;
        ctx.globalAlpha *= big ? 1 : 0.45;
        ctx.lineWidth = R * (big ? 0.025 : 0.01);
        ctx.beginPath();
        ctx.moveTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
        ctx.lineTo(cx + Math.sin(a) * r2, cy - Math.cos(a) * r2);
        ctx.stroke();
        ctx.globalAlpha /= big ? 1 : 0.45;
      }
    } else {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx + Math.sin(a) * R * 0.92, cy - Math.cos(a) * R * 0.92, R * 0.018, 0, 6.3); ctx.fill();
      }
    }
    if (dateLong) {
      const str = c.weekday !== false ? LT.dateText(d, e.lang, { short: true }) : LT.dateText(d, e.lang, { short: true, weekday: false });
      fit(ctx, str, (p) => LT.font('500', p, LT.FAM.sans), R * 0.9, R * 0.11);
      const a = ctx.globalAlpha; ctx.globalAlpha = a * 0.75;
      centerText(ctx, str, cx, cy + R * 0.45);
      ctx.globalAlpha = a;
    }
    const hand = (ang, len, wid, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = wid; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - Math.sin(ang) * len * 0.12, cy + Math.cos(ang) * len * 0.12);
      ctx.lineTo(cx + Math.sin(ang) * len, cy - Math.cos(ang) * len);
      ctx.stroke();
    };
    hand((hr / 12) * Math.PI * 2, R * 0.52, R * 0.06, e.color);
    hand((min / 60) * Math.PI * 2, R * 0.8, R * 0.04, e.color);
    if (c.seconds) hand((sec / 60) * Math.PI * 2, R * 0.88, R * 0.014, e.night ? e.color : '#ff3b30');
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.035, 0, 6.3); ctx.fillStyle = e.color; ctx.fill();
  };

  LT.CLOCK_DRAW = D;
  LT.CLOCK_COLORS = COLORS;
  LT.CLOCK_GROUP = { led: 'digital', flip: 'digital', seg7: 'digital', nixie: 'digital', neon: 'digital', terminal: 'digital', minimal: 'digital', words: 'special', binary: 'special', analog: 'analog' };
  LT.clockKit = { fit: fit, centerText: centerText, dateLine: dateLine, segDigit: segDigit, diamond: diamond, cfgOff: cfgOff, SEG: SEG };
  // New clocks (clock2.js) register here.
  LT.addClock = function (id, color, group, draw, opts) {
    COLORS[id] = color;
    if (LT.CLOCK_STYLES.indexOf(id) < 0) LT.CLOCK_STYLES.push(id);
    LT.CLOCK_GROUP[id] = group;
    D[id] = draw;
    if (opts && opts.live) LT.CLOCK_LIVE[id] = true;
    if (opts && opts.key) LT.CLOCK_KEY[id] = opts.key;
  };
})(typeof window !== 'undefined' ? window : globalThis);
