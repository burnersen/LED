// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// The text styles. Three kinds:
//   matrix   dots on a grid (drawn by render.js from a bitmap)
//   font     a system font with effects, drawn by draw(ctx, text, x, y, px, e)
//   special  draws the whole screen itself: special(ctx, e)
// `e` (the environment) carries W, H, t, dpr, color, night, speed, text.
// In the night mode every style keeps the background pure black: no boxes,
// no textures, no grey "off" parts (see README, night mode).
(function (g) {
  'use strict';
  const LT = g.LT = g.LT || {};

  const FAM = {
    sans: '-apple-system, "SF Pro Display", "Helvetica Neue", Roboto, Arial, sans-serif',
    round: '"Avenir Next", "Futura", "Trebuchet MS", Roboto, sans-serif',
    mono: '"Courier New", ui-monospace, Menlo, Consolas, monospace',
    chalk: '"Chalkboard SE", "Comic Sans MS", "Marker Felt", cursive',
    script: '"Snell Roundhand", "Segoe Script", "Brush Script MT", "Dancing Script", cursive',
    comic: '"Marker Felt", "Comic Sans MS", "Arial Black", sans-serif',
    black: '"Arial Black", "Helvetica Neue", Arial, sans-serif',
  };
  LT.FAM = FAM;
  const font = (w, px, fam) => w + ' ' + Math.max(1, Math.round(px)) + 'px ' + fam;

  // Small deterministic random 0..1 from numbers (stable from frame to frame).
  function hash() {
    let h = 2166136261;
    for (let i = 0; i < arguments.length; i++) {
      h ^= Math.floor(arguments[i] * 1000) | 0;
      h = Math.imul(h, 16777619);
    }
    return ((h >>> 0) % 100000) / 100000;
  }
  LT.hash = hash;

  function rgba(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  LT.rgba = rgba;

  function mixWhite(hex, k) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k));
    return 'rgb(' + c.join(',') + ')';
  }
  LT.mixWhite = mixWhite;

  // Shadow sizes are in device pixels, so they scale with dpr.
  function glow(ctx, e, color, size) {
    ctx.shadowColor = color;
    ctx.shadowBlur = size * e.dpr;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
  }
  function noGlow(ctx) { ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)'; }

  // Horizontal scan lines over the whole screen (only by day: on black they
  // change nothing, in the night mode they are left out on purpose).
  // One pattern tile per alpha and dpr: a single fill instead of hundreds.
  const lineTiles = {};
  function scanlines(ctx, e, alpha) {
    if (e.night || typeof document === 'undefined') return;
    const key = alpha + '|' + e.dpr;
    let tile = lineTiles[key];
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = Math.max(1, Math.round(e.dpr));
      tile.height = Math.max(3, Math.round(3 * e.dpr));
      const x = tile.getContext('2d');
      x.fillStyle = 'rgba(0,0,0,' + alpha + ')';
      x.fillRect(0, 0, tile.width, Math.max(1, Math.round(e.dpr)));
      lineTiles[key] = tile;
    }
    const pat = ctx.createPattern(tile, 'repeat');
    if (!pat) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  }
  LT.scanlines = scanlines;

  // ---------------- the styles ----------------
  // group: shown as a heading in the gallery. color: the style's own colour
  // when the user keeps "auto". bg: the style's own background (day only).
  const S = [];
  const add = (o) => { S.push(o); };

  // --- matrix styles (render.js draws them, these are the parameters) ---
  add({ id: 'led', group: 'classic', kind: 'matrix', color: '#ff3b30', shape: 'round', size: 0.84, glow: 0.9, off: 0.09 });
  add({ id: 'stadium', group: 'classic', kind: 'matrix', color: '#3d7bff', shape: 'square', size: 0.86, glow: 0.45, off: 0.1 });
  add({ id: 'bus', group: 'classic', kind: 'matrix', color: '#ffa31a', shape: 'round', size: 0.74, glow: 0.6, off: 0.07 });
  add({ id: 'flipdot', group: 'classic', kind: 'matrix', color: '#ffd21f', shape: 'flipdot', size: 0.92, glow: 0, off: 'disc', bg: '#0a0a0a' });
  add({ id: 'bulbs', group: 'show', kind: 'matrix', color: '#ffbf40', shape: 'bulb', size: 0.7, glow: 1.1, off: 'bulb', bg: '#0d0803', twinkle: 'chase' });
  add({ id: 'xmas', group: 'show', kind: 'matrix', color: 'xmas', shape: 'round', size: 0.6, glow: 1.2, off: 0.05, twinkle: 'sparkle' });
  add({ id: 'rainbow', group: 'show', kind: 'matrix', color: 'rainbow', shape: 'round', size: 0.84, glow: 0.8, off: 0.05, wave: true });
  add({ id: 'arcade', group: 'modern', kind: 'matrix', color: 'cycle', shape: 'block', size: 0.98, glow: 0.25, off: 0 });

  // --- font styles ---
  add({
    id: 'neon', cache: true, group: 'show', kind: 'font', color: '#ff4fd8', font: (px) => font('600', px, FAM.round),
    bg: 'radial:#22062c:#07010b',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.35);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      glow(ctx, e, e.color, px * 0.12);
      ctx.fillStyle = mixWhite(e.color, 0.65);
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    // Rare short flicker like a real tube (applied when the cached line is drawn).
    flicker(e) { return hash(Math.floor(e.t * 8)) < 0.04 ? 0.55 : 1; },
  });
  add({
    id: 'terminal', group: 'retro', kind: 'font', color: '#39ff6a', font: (px) => font('700', px, FAM.mono), bg: 'radial:#062010:#010603',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.18);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    // The blinking cursor only after the very last character.
    live(ctx, text, x, y, px, e, w) {
      if (!e.last || Math.floor(e.t * 1.6) % 2) return;
      ctx.fillStyle = e.color;
      ctx.fillRect(x + w + px * 0.08, y - px * 0.38, px * 0.5, px * 0.76);
    },
    after(ctx, e) { scanlines(ctx, e, 0.35); },
  });
  add({
    id: 'big', cache: true, group: 'modern', kind: 'font', color: '#ffffff', font: (px) => font('900', px, FAM.sans),
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'glitch', group: 'modern', kind: 'font', color: '#ffffff', font: (px) => font('900', px, FAM.sans),
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const tick = Math.floor(e.t * 12);
      const active = hash(Math.floor(e.t * 2)) < 0.45;
      const d = px * 0.04 * (active ? 1 + hash(tick) * 2 : 0.5);
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ff0040';
      ctx.fillText(text, x - d, y);
      ctx.fillStyle = '#00e5ff';
      ctx.fillText(text, x + d, y);
      ctx.globalCompositeOperation = op;
      if (!active) { ctx.fillStyle = e.color; ctx.fillText(text, x, y); return; }
      // Slices shifted sideways.
      const bands = 7, top = y - px * 0.6, bh = (px * 1.2) / bands;
      for (let b = 0; b < bands; b++) {
        const off = (hash(tick, b) - 0.5) * px * 0.25 * (hash(tick, b, 3) < 0.4 ? 1 : 0);
        ctx.save();
        ctx.beginPath();
        ctx.rect(-1e5, top + b * bh, 2e5, bh + 0.5);
        ctx.clip();
        ctx.fillStyle = e.color;
        ctx.fillText(text, x + off, y);
        ctx.restore();
      }
    },
  });
  add({
    id: 'chrome', group: 'modern', kind: 'font', color: '#d9e1ea', font: (px) => font('900', px, FAM.black), bg: 'linear:#141821:#05060a',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.5);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.45, e.color);
      gr.addColorStop(0.5, '#4b525c');
      gr.addColorStop(0.72, '#f4f7fb');
      gr.addColorStop(1, '#7d8590');
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      // A shine that wanders over the letters.
      const w = ctx.measureText(text).width;
      const sx = x + ((e.t * 0.35) % 1.6 - 0.3) * w;
      const sh = ctx.createLinearGradient(sx - px, 0, sx + px, 0);
      sh.addColorStop(0, 'rgba(255,255,255,0)');
      sh.addColorStop(0.5, 'rgba(255,255,255,0.75)');
      sh.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = sh;
      ctx.fillText(text, x, y);
      ctx.restore();
      ctx.lineWidth = Math.max(1, px * 0.012);
      ctx.strokeStyle = 'rgba(20,24,30,0.9)';
      ctx.strokeText(text, x, y);
    },
  });
  add({
    id: 'hologram', group: 'modern', kind: 'font', color: '#5ff5ff', font: (px) => font('700', px, FAM.round), bg: 'radial:#021821:#000307',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const a = ctx.globalAlpha;
      ctx.globalAlpha = a * 0.35;
      ctx.fillStyle = e.color;
      ctx.fillText(text, x + px * 0.05, y + px * 0.03);
      ctx.globalAlpha = a;
      glow(ctx, e, e.color, px * 0.2);
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    flicker(e) { return 0.8 + 0.2 * Math.sin(e.t * 9); },
    jitter(e, px) { return hash(Math.floor(e.t * 10)) < 0.08 ? (hash(Math.floor(e.t * 40)) - 0.5) * px * 0.08 : 0; },
    after(ctx, e) { scanlines(ctx, e, 0.4); },
  });
  add({
    id: 'comic', cache: true, group: 'modern', kind: 'font', color: '#ff2d55', font: (px) => font('900', px, FAM.comic), bg: 'comic',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.lineJoin = 'round';
      if (!e.night) {
        ctx.fillStyle = '#000';
        ctx.fillText(text, x + px * 0.06, y + px * 0.06);
      }
      ctx.lineWidth = px * 0.09;
      ctx.strokeStyle = e.night ? e.color : '#000';
      if (!e.night) ctx.strokeText(text, x, y);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'chalk', cache: true, group: 'hand', kind: 'font', color: '#f4f1e8', font: (px) => font('400', px, FAM.chalk), bg: 'chalk',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.fillStyle = e.color;
      const a = ctx.globalAlpha;
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = a * 0.45;
        ctx.fillText(text, x + (hash(k, 1) - 0.5) * px * 0.03, y + (hash(k, 2) - 0.5) * px * 0.03);
      }
      ctx.globalAlpha = a;
    },
  });
  add({
    id: 'script', cache: true, group: 'hand', kind: 'font', color: '#f3d27a', font: (px) => font('400', px, FAM.script),
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.5);
      gr.addColorStop(0, mixWhite(e.color, 0.55));
      gr.addColorStop(1, e.color);
      glow(ctx, e, rgba(e.color.charAt(0) === '#' ? e.color : '#f3d27a', 0.6), px * 0.1);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
  });
  add({
    id: 'fire', group: 'elements', kind: 'font', color: '#ff6a00', font: (px) => font('900', px, FAM.sans),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const gr = ctx.createLinearGradient(0, y + px * 0.5, 0, y - px * 0.6);
      gr.addColorStop(0, '#fff3a0');
      gr.addColorStop(0.4, '#ffb000');
      gr.addColorStop(0.75, e.color);
      gr.addColorStop(1, '#b30000');
      glow(ctx, e, e.color, px * 0.28);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    flicker(e) { return 0.88 + 0.12 * Math.sin(e.t * 11) * Math.sin(e.t * 7.3); },
    // Sparks rising from the letters (only where they can be seen).
    live(ctx, text, x, y, px, e, w) {
      const n = Math.min(90, Math.ceil(w / px) * 10);
      const a0 = ctx.globalAlpha;
      for (let i = 0; i < n; i++) {
        const sx = x + hash(i, 6) * w + Math.sin(e.t * 3 + i) * px * 0.05;
        if (sx < -px || sx > e.W + px) continue;
        const life = (e.t * (0.6 + hash(i, 4) * 0.6) + hash(i, 5)) % 1;
        const sy = y - px * 0.3 - life * px * 0.8;
        ctx.globalAlpha = a0 * (1 - life);
        ctx.fillStyle = life < 0.4 ? '#ffd060' : e.color;
        const r = px * 0.025 * (1 - life) + 0.5;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      }
      ctx.globalAlpha = a0;
    },
  });
  add({
    id: 'ice', group: 'elements', kind: 'font', color: '#8fdcff', font: (px) => font('900', px, FAM.round), bg: 'linear:#061423:#01050b',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.5);
      gr.addColorStop(0, '#ffffff');
      gr.addColorStop(0.5, e.color);
      gr.addColorStop(1, '#e8fbff');
      glow(ctx, e, rgba('#bdefff', 0.8), px * 0.12);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      noGlow(ctx);
      ctx.lineWidth = Math.max(1, px * 0.015);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.strokeText(text, x, y);
    },
    // Glints.
    live(ctx, text, x, y, px, e, w) {
      const n = Math.ceil(w / px) * 3;
      ctx.lineWidth = Math.max(1, px * 0.01);
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, Math.sin(e.t * 2 + hash(i, 9) * 20));
        if (a < 0.6) continue;
        const sx = x + hash(i, 7) * w;
        if (sx < -px || sx > e.W + px) continue;
        const sy = y + (hash(i, 8) - 0.5) * px * 0.8, r = px * 0.06 * a;
        ctx.strokeStyle = 'rgba(255,255,255,' + a + ')';
        ctx.beginPath();
        ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
        ctx.stroke();
      }
    },
  });
  add({
    id: 'fan', group: 'useful', kind: 'font', color: '#ffe600', font: (px) => font('900', px, FAM.sans), sizeBoost: 1.15,
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const beat = Math.floor(e.t * (0.6 + e.speed * 0.25)) % 2;
      // By day the colours swap with the background; at night only the text changes.
      if (!e.night && beat) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = e.color;
        ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
        ctx.restore();
        ctx.fillStyle = '#000';
      } else {
        ctx.fillStyle = beat ? '#ffffff' : e.color;
      }
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'flipboard', cache: true, group: 'classic', kind: 'font', color: '#f2f2f2', font: (px) => font('700', px * 0.8, FAM.mono),
    measure(ctx, text, px) { return LT.chars(text).length * px * 0.78; },
    draw(ctx, text, x, y, px, e) {
      const tw = px * 0.72, th = px * 1.1, step = px * 0.78;
      ctx.font = this.font(px);
      ctx.textAlign = 'center';
      let i = 0;
      for (const ch of LT.chars(text)) {
        const cx = x + i * step;
        i++;
        if (cx + step < -10 || cx > e.W + 10) continue;
        if (!e.night) {
          const gr = ctx.createLinearGradient(0, y - th / 2, 0, y + th / 2);
          gr.addColorStop(0, '#2b2b2b'); gr.addColorStop(0.5, '#222'); gr.addColorStop(0.5, '#1a1a1a'); gr.addColorStop(1, '#141414');
          ctx.fillStyle = gr;
          roundRect(ctx, cx, y - th / 2, tw, th, px * 0.08);
          ctx.fill();
        }
        ctx.fillStyle = e.color;
        ctx.fillText(ch, cx + tw / 2, y + px * 0.03);
        ctx.fillStyle = '#000';
        ctx.fillRect(cx, y - px * 0.015, tw, Math.max(1, px * 0.03));
      }
      ctx.textAlign = 'left';
    },
  });

  // --- special styles (the whole screen) ---
  add({
    id: 'warn', group: 'useful', kind: 'special', color: '#ffffff',
    special(ctx, e) {
      const ph = Math.floor(e.t * (0.8 + e.speed * 0.3)) % 2;
      const a = e.night ? '#000000' : (ph ? '#e00000' : '#0040ff');
      if (!e.night) { ctx.fillStyle = a; ctx.fillRect(0, 0, e.W, e.H); }
      const col = e.night ? (ph ? '#ff2020' : '#2050ff') : e.color;
      LT.fitText(ctx, e, e.text, col, FAM.sans, '900');
    },
  });
  add({
    id: 'kinetic', group: 'modern', kind: 'special', color: 'cycle',
    special(ctx, e) {
      const words = String(e.text).split(/\s+/).filter(Boolean);
      if (!words.length) return;
      const dur = Math.max(0.22, 1.5 - e.speed * 0.12);
      const n = Math.floor(e.t / dur);
      const p = (e.t % dur) / dur;
      const word = words[n % words.length];
      const col = e.colorAuto ? ['#ff3b30', '#ffd21f', '#39ff6a', '#3d7bff', '#ff4fd8', '#ffffff'][n % 6] : e.color;
      const k = p < 0.15 ? 1.35 - (p / 0.15) * 0.35 : 1;
      const a = p < 0.15 ? p / 0.15 : 1;
      ctx.globalAlpha *= a;
      LT.fitText(ctx, e, word, col, FAM.sans, '900', k);
      ctx.globalAlpha /= a || 1;
    },
  });
  add({
    id: 'morse', group: 'useful', kind: 'special', color: '#ffffff',
    special(ctx, e) {
      if (!this._seq || this._seqText !== e.text) {
        this._seq = LT.morse(e.text);
        this._seqText = e.text;
        this._total = this._seq.reduce((s, x) => s + x.u, 0);
      }
      if (!this._total) return;
      const unit = 1.2 / (5 + e.speed * 2); // 7 to 25 words per minute
      let u = (e.t / unit) % this._total;
      let cur = this._seq[0];
      for (const s of this._seq) { if (u < s.u) { cur = s; break; } u -= s.u; }
      if (cur.on) { ctx.fillStyle = e.color; ctx.fillRect(0, 0, e.W, e.H); }
      if (cur.ch) {
        ctx.font = font('700', e.H * 0.12, FAM.sans);
        ctx.textAlign = 'center';
        ctx.fillStyle = cur.on ? '#000' : e.color;
        ctx.fillText(cur.ch, e.W / 2, e.H * 0.88);
        ctx.textAlign = 'left';
      }
    },
  });

  LT.STYLES = S;
  LT.style = (id) => S.find((s) => s.id === id) || S[0];

  // Text as large as fits (90 % of the width, 70 % of the height), centred.
  LT.fitText = function (ctx, e, text, color, fam, weight, k) {
    let px = e.H * 0.7;
    ctx.font = font(weight, px, fam);
    const w = ctx.measureText(text).width;
    if (w > e.W * 0.9) px *= (e.W * 0.9) / w;
    px *= k || 1;
    ctx.font = font(weight, px, fam);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, e.W / 2 + (e.jx || 0), e.H / 2 + (e.jy || 0));
    ctx.textAlign = 'left';
  };

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  LT.roundRect = roundRect;
  LT.glow = glow;
  LT.noGlow = noGlow;
  LT.font = font;
})(typeof window !== 'undefined' ? window : globalThis);
