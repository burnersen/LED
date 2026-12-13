// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// The renderer: one canvas, one config, one frame at a time. It paints the
// background, turns the picture when the phone is held upright, applies the
// burn-in shift, and draws the text (matrix, font or special styles) or the
// clock (clock.js). Night mode: background exactly #000000, no grey parts.
(function (g) {
  'use strict';
  const LT = g.LT = g.LT || {};

  const MATRIX_ROWS = [48, 40, 34, 28, 24, 20, 17, 14, 11, 9]; // by size 1..10
  const NIGHT_COLORS = { red: '#ff2a1a', amber: '#ff9a1a', green: '#2bff5a', blue: '#3a6bff', white: '#ffffff' };
  LT.NIGHT_COLORS = NIGHT_COLORS;

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  LT.makeCanvas = makeCanvas;

  // Characters the pixel font does not know (emoji, other scripts): the
  // browser draws them small, and every pixel becomes a dot (colours kept).
  LT.sampleText = function (text, h, bold) {
    const pad = 2;
    const fpx = h * 0.92;
    const fnt = (bold ? '700 ' : '500 ') + fpx + 'px ' + LT.FAM.sans;
    const m = makeCanvas(4, 4).getContext('2d');
    m.font = fnt;
    const w = Math.ceil(m.measureText(text).width) + pad * 2;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.font = fnt;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(text, pad, h / 2 + h * 0.04);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const bm = LT.bitmap(c.width, h);
    let minX = bm.w, maxX = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < bm.w; x++) {
        const i = (y * c.width + x) * 4;
        if (d[i + 3] < 110) continue;
        bm.on[y * bm.w + x] = 1;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        const r = d[i], gg = d[i + 1], b = d[i + 2];
        if (Math.max(r, gg, b) - Math.min(r, gg, b) > 40) {
          if (!bm.col) bm.col = new Array(bm.w * bm.h).fill(null);
          bm.col[y * bm.w + x] = 'rgb(' + r + ',' + gg + ',' + b + ')';
        }
      }
    }
    if (maxX < 0) return null;
    // Trim empty columns left and right.
    const out = LT.bitmap(maxX - minX + 1, h);
    for (let y = 0; y < h; y++) for (let x = 0; x <= maxX - minX; x++) {
      out.on[y * out.w + x] = bm.on[y * bm.w + x + minX];
      if (bm.col && bm.col[y * bm.w + x + minX]) {
        if (!out.col) out.col = new Array(out.w * out.h).fill(null);
        out.col[y * out.w + x] = bm.col[y * bm.w + x + minX];
      }
    }
    return out;
  };

  // Bitmap of a line of text in the chosen pixel font.
  LT.lineBitmap = function (text, pixelFont, h) {
    if (pixelFont === 'fine') {
      return LT.sampleText(text || ' ', Math.max(9, h), true) || LT.bitmap(1, Math.max(9, h));
    }
    return LT.textBitmap(text, (ch, hh) => LT.sampleText(ch, hh, true));
  };

  // Scales a bitmap by an integer factor.
  LT.scaleBitmap = function (bm, s) {
    if (s === 1) return bm;
    const out = LT.bitmap(bm.w * s, bm.h * s);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
      const i = Math.floor(y / s) * bm.w + Math.floor(x / s);
      out.on[y * out.w + x] = bm.on[i];
      if (bm.col && bm.col[i]) {
        if (!out.col) out.col = new Array(out.w * out.h).fill(null);
        out.col[y * out.w + x] = bm.col[i];
      }
    }
    return out;
  };

  class Renderer {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.preview = !!(opts && opts.preview);
      this.cfg = null;
      this.start = 0;
      this.sprites = new Map();
      this.bmCache = new Map();
      this.W = 1; this.H = 1; this.dpr = 1;
      this.bgImage = null;
      this.bgCache = null;
      this.flip = { prev: '', since: [] };
    }

    setConfig(cfg) {
      const imgChanged = !this.cfg || this.cfg.bgImage !== cfg.bgImage;
      this.cfg = cfg;
      this.bmCache.clear();
      this.bgCache = null;
      if (imgChanged) {
        this.bgImage = null;
        if (cfg.bgImage) {
          const im = new Image();
          im.onload = () => { this.bgImage = im; this.bgCache = null; };
          im.src = cfg.bgImage;
        }
      }
    }

    restart(now) { this.start = now; }

    // Plain black, for the wait before "tap to start".
    clear() {
      const ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    resize(cssW, cssH, dpr) {
      // Above 2 the eye sees no difference, but the phone has to fill twice the pixels.
      const d = Math.min(2, Math.max(1, dpr || 1));
      const w = Math.max(1, Math.round(cssW * d)), h = Math.max(1, Math.round(cssH * d));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      this.cssW = cssW; this.cssH = cssH; this.dpr = d;
      this.sprites.clear();
      this.bgCache = null;
    }

    // Is the night mode on right now?
    isNight(date) {
      const n = this.cfg.night || {};
      return LT.nightActive(n.mode, n.from, n.to, date);
    }

    frame(now, dateOverride) {
      const cfg = this.cfg;
      if (!cfg) return;
      const ctx = this.ctx;
      const date = dateOverride || new Date();
      const t = Math.max(0, (now - this.start) / 1000);
      const night = this.isNight(date);
      const dpr = this.dpr;

      // Portrait screen but landscape content wanted: turn the picture.
      let W = this.cssW, H = this.cssH, rot = 0;
      if (!this.preview && cfg.rotate && cfg.rotate !== 'off' && H > W) {
        rot = cfg.rotate === 'ccw' ? -1 : 1;
        W = this.cssH; H = this.cssW;
      }
      this.W = W; this.H = H;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      LT.noGlow(ctx);
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (rot === 1) { ctx.translate(this.cssW, 0); ctx.rotate(Math.PI / 2); }
      if (rot === -1) { ctx.translate(0, this.cssH); ctx.rotate(-Math.PI / 2); }

      const style = cfg.mode === 'clock' ? null : LT.style(cfg.style);
      if (!night) this.paintBackground(ctx, W, H, t, style);

      // Burn-in shift: the whole content moves slowly (not in the preview).
      const shiftOn = !this.preview;
      const sh = shiftOn ? LT.pixelShift(t + (cfg.shiftSeed || 0), cfg.shift) : { x: 0, y: 0 };
      // Whole device pixels: drawing cached pictures 1:1 is fast and sharp.
      const snap = (v) => Math.round(v * dpr) / dpr;
      ctx.translate(snap(sh.x), snap(sh.y));
      // Matrix styles mirror their bitmap instead (flipped sprites are slow to draw).
      if (cfg.mirror && !(style && style.kind === 'matrix')) { ctx.translate(W, 0); ctx.scale(-1, 1); }

      // Jumps of standing content, with a short fade.
      const jump = this.jumpState(t, shiftOn);

      const base = night ? Math.max(0.05, Math.min(1, (cfg.night && cfg.night.brightness) || 0.35)) : 1;
      let blink = 1;
      if (cfg.blink && cfg.mode !== 'clock') blink = Math.sin(2 * Math.PI * t * (0.4 + cfg.speed * 0.12)) > -0.3 ? 1 : 0;
      ctx.globalAlpha = base * blink * jump.alpha;

      const colorAuto = !cfg.color || cfg.color === 'auto';
      let color = colorAuto ? (style ? style.color : '#ff3b30') : cfg.color;
      if (cfg.mode === 'clock' && colorAuto) color = LT.clockColor(cfg.clock && cfg.clock.style);
      // Styles with dark text on a light background need a light colour on black.
      if (night && colorAuto && style && style.nightColor) color = style.nightColor;
      if (night && cfg.night && cfg.night.color && cfg.night.color !== 'keep') color = NIGHT_COLORS[cfg.night.color] || color;

      const e = {
        W, H, t, dpr, night, color, colorAuto, speed: Number(cfg.speed) || 5, text: cfg.text || '',
        jx: snap(jump.x * W * 0.09), jy: snap(jump.y * H * 0.08), snap: snap, date, lang: cfg.lang, preview: this.preview, r: this, dir: cfg.dir,
      };
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';

      if (cfg.mode === 'clock') {
        LT.drawClock(this, ctx, e);
      } else if (style.kind === 'matrix') {
        this.drawMatrixText(ctx, e, style);
      } else if (style.kind === 'font') {
        this.drawFontText(ctx, e, style);
      } else {
        style.special(ctx, e);
      }
      ctx.globalAlpha = 1;
      LT.noGlow(ctx);
      if (style && style.after) style.after(ctx, e);
    }

    jumpState(t, on) {
      const cfg = this.cfg;
      const standing = cfg.mode === 'clock' || cfg.dir === 'static' || (LT.style(cfg.style).kind === 'special');
      if (!on || !standing || cfg.shift === 'off') return { x: 0, y: 0, alpha: 1 };
      const P = LT.JUMP_SECONDS;
      const n = Math.floor(t / P);
      const p = t - n * P;
      const s = LT.jumpSpot(n, cfg.shift);
      const fade = 0.7;
      let alpha = 1;
      if (n > 0 && p < fade) alpha = p / fade;
      if (P - p < fade) alpha = (P - p) / fade;
      return { x: s.x, y: s.y, alpha: alpha };
    }

    // ---------- backgrounds (day only) ----------
    paintBackground(ctx, W, H, t, style) {
      const cfg = this.cfg;
      let bg = cfg.bg || 'auto';
      if (bg === 'auto') bg = style && style.bg ? style.bg : 'black';
      if (bg === 'black') return;
      if (bg === 'color') { ctx.fillStyle = cfg.bgColor || '#101030'; ctx.fillRect(0, 0, W, H); return; }
      if (bg === 'gradient') {
        const gr = ctx.createLinearGradient(0, 0, W, H);
        gr.addColorStop(0, cfg.bgColor || '#1a0533');
        gr.addColorStop(1, cfg.bgColor2 || '#002b36');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); return;
      }
      if (bg === 'image') {
        if (!this.bgImage) return;
        const im = this.bgImage;
        const k = Math.max(W / im.width, H / im.height);
        const iw = im.width * k, ih = im.height * k;
        ctx.drawImage(im, (W - iw) / 2, (H - ih) / 2, iw, ih);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(0, 0, W, H);
        return;
      }
      if (bg === 'stars') { this.paintStars(ctx, W, H, t); return; }
      if (bg === 'plasma') { this.paintPlasma(ctx, W, H, t); return; }
      if (bg === 'comic' || bg === 'chalk' || /^(radial|linear):/.test(bg) || (LT.BG_MAKERS && LT.BG_MAKERS[bg])) {
        if (!this.bgCache || this.bgCache.key !== bg + W + 'x' + H) {
          this.bgCache = { key: bg + W + 'x' + H, canvas: this.makeStaticBg(bg, W, H) };
        }
        ctx.drawImage(this.bgCache.canvas, 0, 0, W, H);
        return;
      }
      if (bg.charAt(0) === '#') { ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H); }
    }

    makeStaticBg(bg, W, H) {
      const d = this.dpr;
      const c = makeCanvas(W * d, H * d);
      const x = c.getContext('2d');
      x.scale(d, d);
      if (LT.BG_MAKERS && LT.BG_MAKERS[bg]) {
        LT.BG_MAKERS[bg](x, W, H);
      } else if (bg === 'comic') {
        x.fillStyle = '#ffd400'; x.fillRect(0, 0, W, H);
        x.fillStyle = 'rgba(255,120,0,0.55)';
        const s = Math.max(8, H / 28);
        for (let yy = 0; yy < H + s; yy += s) for (let xx = (yy / s) % 2 ? s / 2 : 0; xx < W + s; xx += s) {
          x.beginPath(); x.arc(xx, yy, s * 0.22, 0, 6.3); x.fill();
        }
      } else if (bg === 'chalk') {
        x.fillStyle = '#1f2b25'; x.fillRect(0, 0, W, H);
        for (let i = 0; i < 2500; i++) {
          x.fillStyle = 'rgba(255,255,255,' + (LT.hash(i, 1) * 0.05) + ')';
          x.fillRect(LT.hash(i, 2) * W, LT.hash(i, 3) * H, 1 + LT.hash(i, 4) * 3, 1);
        }
        x.strokeStyle = '#5a3b22'; x.lineWidth = Math.max(6, H * 0.025); x.strokeRect(0, 0, W, H);
      } else {
        const p = bg.split(':');
        const gr = p[0] === 'radial'
          ? x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7)
          : x.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, p[1]); gr.addColorStop(1, p[2]);
        x.fillStyle = gr; x.fillRect(0, 0, W, H);
      }
      return c;
    }

    paintStars(ctx, W, H, t) {
      const n = 220;
      for (let i = 0; i < n; i++) {
        const z = 0.3 + LT.hash(i, 3) * 0.7;
        const x = ((LT.hash(i, 1) * W - t * 12 * z) % W + W) % W;
        const y = LT.hash(i, 2) * H;
        const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.5 + z) + i));
        ctx.fillStyle = 'rgba(255,255,255,' + (a * z) + ')';
        ctx.fillRect(x, y, 1.6 * z, 1.6 * z);
      }
    }

    paintPlasma(ctx, W, H, t) {
      if (!this.plasma) this.plasma = makeCanvas(64, 36);
      const c = this.plasma, x = c.getContext('2d');
      const img = x.createImageData(64, 36), d = img.data;
      for (let yy = 0; yy < 36; yy++) for (let xx = 0; xx < 64; xx++) {
        const v = Math.sin(xx / 7 + t) + Math.sin(yy / 5 - t * 0.7) + Math.sin((xx + yy) / 9 + t * 0.5) + Math.sin(Math.hypot(xx - 32, yy - 18) / 6 - t);
        const i = (yy * 64 + xx) * 4;
        d[i] = 90 + 70 * Math.sin(v * Math.PI);
        d[i + 1] = 30 + 30 * Math.sin(v * Math.PI + 2);
        d[i + 2] = 110 + 80 * Math.sin(v * Math.PI + 4);
        d[i + 3] = 255;
      }
      x.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.55;
      ctx.drawImage(c, 0, 0, W, H);
      ctx.restore();
    }

    // ---------- matrix ----------
    matrixGeometry(rowsWanted, W, H) {
      const dpr = this.dpr;
      const cellDev = Math.max(2, Math.floor((H * dpr) / rowsWanted));
      const cell = cellDev / dpr;
      const rows = Math.floor(H / cell);
      const cols = Math.floor(W / cell);
      const sn = (v) => Math.round(v * dpr) / dpr;
      return { cell, cellDev, rows, cols, mx: sn((W - cols * cell) / 2), my: sn((H - rows * cell) / 2) };
    }

    // A pre-drawn dot (with its glow) for a colour; cached.
    sprite(style, color, cellDev, lit, night) {
      const key = style.id + '|' + color + '|' + cellDev + '|' + lit + '|' + night;
      let s = this.sprites.get(key);
      if (s) return s;
      const glowK = lit ? style.glow * (night ? 0.6 : 1) : 0;
      const pad = Math.ceil(cellDev * 0.5 * glowK);
      const size = cellDev + pad * 2;
      const c = makeCanvas(size, size);
      const x = c.getContext('2d');
      const cx = size / 2, cy = size / 2;
      const r = (cellDev * style.size) / 2;
      if (glowK > 0) { x.shadowColor = color; x.shadowBlur = cellDev * 0.45 * glowK; }
      x.fillStyle = color;
      switch (style.shape) {
        case 'square': case 'block': {
          const a = cellDev * style.size;
          x.fillRect(cx - a / 2, cy - a / 2, a, a);
          break;
        }
        case 'bulb': {
          const gr = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
          gr.addColorStop(0, lit ? '#fffbe8' : 'rgba(60,45,20,1)');
          gr.addColorStop(1, lit ? color : 'rgba(30,22,10,1)');
          x.fillStyle = gr;
          x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
          break;
        }
        case 'diamond': {
          x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); x.fill();
          break;
        }
        case 'heart': {
          x.beginPath();
          x.moveTo(cx, cy + r * 0.85);
          x.bezierCurveTo(cx - r * 1.3, cy - r * 0.1, cx - r * 0.6, cy - r * 1.1, cx, cy - r * 0.35);
          x.bezierCurveTo(cx + r * 0.6, cy - r * 1.1, cx + r * 1.3, cy - r * 0.1, cx, cy + r * 0.85);
          x.fill();
          break;
        }
        case 'star': {
          x.beginPath();
          for (let k = 0; k < 10; k++) {
            const rr = k % 2 ? r * 0.45 : r, a = (k / 10) * Math.PI * 2 - Math.PI / 2;
            x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
          }
          x.closePath(); x.fill();
          break;
        }
        case 'plus': {
          const a = r * 0.36;
          x.fillRect(cx - r, cy - a, r * 2, a * 2);
          x.fillRect(cx - a, cy - r, a * 2, r * 2);
          break;
        }
        case 'ring': {
          x.lineWidth = Math.max(1, r * 0.42);
          x.strokeStyle = color;
          x.beginPath(); x.arc(cx, cy, r * 0.78, 0, 6.3); x.stroke();
          break;
        }
        case 'flipdot': {
          x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
          x.shadowBlur = 0;
          x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = Math.max(1, cellDev * 0.05);
          x.beginPath(); x.arc(cx, cy, r * 0.92, 0, 6.3); x.stroke();
          break;
        }
        default:
          x.beginPath(); x.arc(cx, cy, r, 0, 6.3); x.fill();
      }
      s = { canvas: c, pad: pad, size: size };
      this.sprites.set(key, s);
      return s;
    }

    offColor(style, color) {
      if (style.off === 'disc') return '#1e1e1e';
      if (style.off === 'bulb') return '#2a1d08';
      if (!style.off) return null;
      const base = color.charAt(0) === '#' ? color : '#ff3b30';
      return LT.rgba(base, style.off);
    }

    // Colour of one lit dot.
    dotColor(style, e, bx, by, bmCol) {
      if (bmCol) return bmCol;
      if (e.night && e.colorAuto && style.nightColor) return e.color;
      const mode = e.colorAuto ? style.color : (e.night ? e.color : (this.cfg.color || style.color));
      if (e.night && this.cfg.night && this.cfg.night.color && this.cfg.night.color !== 'keep') return e.color;
      if (mode === 'rainbow') return 'hsl(' + (Math.round(((bx * 7 - e.t * 70) % 360 + 360) % 360 / 15) * 15) + ',100%,58%)';
      if (mode === 'cycle') return 'hsl(' + (Math.round(((e.t * 40 + by * 9) % 360) / 20) * 20) + ',100%,55%)';
      if (mode === 'mosaic') return 'hsl(' + (Math.floor(LT.hash(bx, by) * 12) * 30) + ',90%,' + (48 + Math.floor(LT.hash(by, bx, 2) * 3) * 8) + '%)';
      if (mode === 'firerows') {
        const h = this.lastBmH || 7;
        const k = Math.min(1, Math.max(0, by / h + (LT.hash(bx, Math.floor(e.t * 8)) - 0.5) * 0.25));
        return 'hsl(' + (Math.round((52 - k * 52) / 4) * 4) + ',100%,' + (Math.round((70 - k * 22) / 4) * 4) + '%)';
      }
      if (mode === 'xmas') return ['#ff2a2a', '#2bff5a', '#3a7bff', '#ffd21f', '#ff4fd8', '#ff8a1a'][Math.floor(LT.hash(bx, by) * 6)];
      return e.color.charAt(0) === '#' || e.color.indexOf('rgb') === 0 ? e.color : '#ff3b30';
    }

    // All unlit dots in one fill: a pattern of one cell, shifted by (fx, fy).
    fillOffDots(ctx, sp, cell, fx, fy, x, y, w, h) {
      const dpr = this.dpr;
      const key = 'pat|' + sp.canvas.width + '|' + sp.size;
      let tile = this.sprites.get(key + '|tile');
      if (!tile || tile.src !== sp) {
        const cd = Math.round(cell * dpr);
        const c = makeCanvas(cd, cd);
        c.getContext('2d').drawImage(sp.canvas, (cd - sp.size) / 2, (cd - sp.size) / 2);
        tile = { src: sp, canvas: c };
        this.sprites.set(key + '|tile', tile);
      }
      const pat = ctx.createPattern(tile.canvas, 'repeat');
      if (!pat) return;
      if (pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().translate(fx, fy).scale(1 / dpr));
      ctx.fillStyle = pat;
      ctx.fillRect(x, y, w, h);
    }

    cachedBitmap(key, make) {
      if (this.bmCache.size > 600) this.bmCache.clear();
      let bm = this.bmCache.get(key);
      if (!bm) { bm = make(); this.bmCache.set(key, bm); }
      return bm;
    }

    drawMatrixText(ctx, e, style) {
      const cfg = this.cfg;
      const W = e.W, H = e.H;
      const rowsWanted = MATRIX_ROWS[Math.min(9, Math.max(0, (cfg.size || 6) - 1))];
      const gm = this.matrixGeometry(rowsWanted, W, H);
      const vertical = cfg.dir === 'up' || cfg.dir === 'down';
      const pf = cfg.pixelFont || 'classic';
      const fineH = Math.max(9, gm.rows - 2);
      let bm;
      if (!vertical) {
        const text = String(cfg.text || ' ').replace(/\s*\n\s*/g, '   ');
        const base = this.cachedBitmap('h|' + pf + '|' + fineH + '|' + text, () => LT.lineBitmap(text, pf, fineH));
        let s = pf === 'fine' ? 1 : Math.max(1, Math.floor((gm.rows - 2) / base.h));
        // Standing text: smaller dots per letter until it fits, if it can.
        if (cfg.dir === 'static') s = Math.max(1, Math.min(s, Math.floor(gm.cols / base.w)));
        bm = this.cachedBitmap('hs|' + s + '|' + pf + '|' + fineH + '|' + text, () => LT.scaleBitmap(base, s));
      } else {
        const lineH = pf === 'fine' ? Math.max(9, Math.floor(gm.rows / 3)) : 7;
        const s = pf === 'fine' ? 1 : Math.max(1, Math.floor(gm.rows / 7 / 2.4));
        const maxW = Math.floor(gm.cols / s) - 2;
        bm = this.cachedBitmap('v|' + s + '|' + pf + '|' + lineH + '|' + maxW + '|' + cfg.text, () => {
          const lines = LT.wrap(cfg.text || ' ', maxW, (str) => LT.lineBitmap(str, pf, lineH).w);
          return LT.scaleBitmap(LT.stack(lines.map((l) => LT.lineBitmap(l || ' ', pf, lineH)), 3), s);
        });
      }

      if (cfg.mirror) {
        const src = bm;
        bm = this.cachedBitmap('mirror|' + rowsWanted + '|' + pf + '|' + cfg.dir + '|' + cfg.text, () => {
          const out = LT.bitmap(src.w, src.h);
          for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
            out.on[y * src.w + x] = src.on[y * src.w + src.w - 1 - x];
            if (src.col && src.col[y * src.w + src.w - 1 - x]) {
              if (!out.col) out.col = new Array(src.w * src.h).fill(null);
              out.col[y * src.w + x] = src.col[y * src.w + src.w - 1 - x];
            }
          }
          return out;
        });
      }
      const v = LT.speedFactor(cfg.speed) * H;
      this.lastBmH = bm.h;
      const cw = bm.w * gm.cell, ch = bm.h * gm.cell;
      let ox, oy; // content origin in screen px (inside the grid area)
      const gridW = gm.cols * gm.cell, gridH = gm.rows * gm.cell;
      if (cfg.dir === 'static' && cw <= gridW) {
        ox = Math.round((gm.cols - bm.w) / 2 + e.jx / gm.cell) * gm.cell;
        oy = Math.round((gm.rows - bm.h) / 2 + e.jy / gm.cell) * gm.cell;
      } else if (vertical) {
        ox = Math.floor((gm.cols - bm.w) / 2) * gm.cell;
        const p = LT.scrollPos(e.t, v, gridH, ch);
        oy = cfg.dir === 'up' ? p : gridH - p - ch;
      } else {
        oy = Math.floor((gm.rows - bm.h) / 2) * gm.cell;
        const p = LT.scrollPos(e.t, v, gridW, cw);
        ox = cfg.dir === 'right' ? gridW - p - cw : p;
      }
      if (cfg.mirror) ox = gridW - ox - cw;
      if (cfg.smooth === false) { ox = Math.round(ox / gm.cell) * gm.cell; oy = Math.round(oy / gm.cell) * gm.cell; }
      ox = e.snap(ox); oy = e.snap(oy);

      // The grid moves with the fraction, so dots and text stay aligned.
      const fx = ox - Math.floor(ox / gm.cell) * gm.cell;
      const fy = oy - Math.floor(oy / gm.cell) * gm.cell;
      const kx = Math.floor(ox / gm.cell), ky = Math.floor(oy / gm.cell);

      ctx.save();
      ctx.translate(gm.mx, gm.my);
      ctx.beginPath();
      ctx.rect(0, 0, gridW, gridH);
      ctx.clip();

      const offCol = e.night || cfg.offDots === false ? null : this.offColor(style, e.color);
      const wave = style.wave || cfg.wave;
      const cell = gm.cell;
      const pad = (sp) => sp.pad / this.dpr;
      const offSprite = offCol ? this.sprite(style, offCol, gm.cellDev, false, e.night) : null;
      const alpha0 = ctx.globalAlpha;
      if (offSprite) this.fillOffDots(ctx, offSprite, gm.cell, fx, fy, -gm.cell, -gm.cell, gridW + 2 * gm.cell, gridH + 2 * gm.cell);
      for (let i = -1; i <= gm.cols; i++) {
        const cx = i - kx;
        const wy = wave ? Math.round(Math.sin(cx * 0.35 + e.t * 4) * 1.5) : 0;
        const px = i * cell + fx;
        for (let j = -1; j <= gm.rows; j++) {
          const py = j * cell + fy;
          const cy = j - ky - wy;
          const lit = cx >= 0 && cy >= 0 && cx < bm.w && cy < bm.h && bm.on[cy * bm.w + cx];
          if (!lit) continue;
          const col = this.dotColor(style, e, cx, cy, bm.col && bm.col[cy * bm.w + cx]);
          const sp = this.sprite(style, col, gm.cellDev, true, e.night);
          if (style.twinkle === 'chase') ctx.globalAlpha = alpha0 * (0.72 + 0.28 * Math.sin(e.t * 6 + cx * 0.7));
          else if (style.twinkle === 'sparkle') ctx.globalAlpha = alpha0 * (0.55 + 0.45 * Math.abs(Math.sin(e.t * 2.2 + LT.hash(cx, cy) * 9)));
          ctx.drawImage(sp.canvas, px - pad(sp), py - pad(sp), sp.size / this.dpr, sp.size / this.dpr);
        }
      }
      ctx.globalAlpha = alpha0;
      ctx.restore();
    }

    // ---------- font styles ----------
    drawFontText(ctx, e, style) {
      const cfg = this.cfg;
      const W = e.W, H = e.H;
      const size = Math.min(10, Math.max(1, cfg.size || 7));
      const vertical = cfg.dir === 'up' || cfg.dir === 'down';
      let px = H * (0.25 + (size - 1) * 0.075) * (style.sizeBoost || 1);
      if (vertical) px *= 0.5;
      px = Math.min(px, H * 0.98);
      const measure = (str, p) => {
        if (style.measure) return style.measure(ctx, str, p);
        ctx.font = style.font(p);
        return ctx.measureText(str).width;
      };
      const v = LT.speedFactor(cfg.speed) * H;
      const wave = !!cfg.wave;
      // Cacheable styles are drawn once into small canvases and only moved;
      // `live` draws the parts that change every frame (cursor, sparks).
      const cacheable = !!(style.cache || style.base);
      // Live styles draw only the characters that can be seen: a long text
      // costs no more than a short one.
      const visible = (str, x, p) => {
        const chars = LT.chars(str);
        if (chars.length < 12) return { str: str, x: x };
        const key = 'v|' + style.id + '|' + Math.round(p * 10) + '|' + str;
        let pre = this.bmCache.get(key);
        if (!pre) {
          pre = [0];
          let acc = 0;
          for (const ch of chars) { acc += measure(ch, p); pre.push(acc); }
          this.bmCache.set(key, pre);
        }
        let i0 = 0, i1 = chars.length;
        while (i0 < chars.length && x + pre[i0 + 1] < -p) i0++;
        while (i1 > i0 && x + pre[i1 - 1] > W + p) i1--;
        return { str: chars.slice(i0, i1).join(''), x: x + pre[i0] };
      };
      const one = (str, x, y, p) => {
        if (cacheable) { this.drawCached(ctx, e, style, str, x, y, p); return; }
        if (!wave && !style.whole) { const v = visible(str, x, p); style.draw(ctx, v.str, v.x, y, p, e); return; }
        style.draw(ctx, str, x, y, p, e);
      };
      const draw = (str, x, y, p, last) => {
        if (!wave) {
          e.last = last;
          one(str, x, y, p);
          if (style.live) style.live(ctx, str, x, y, p, e, measure(str, p));
          return;
        }
        const chars = LT.chars(str);
        let xx = x;
        chars.forEach((ch, i) => {
          const cw = measure(ch, p);
          if (xx + cw > -p && xx < W + p) {
            const dy = Math.sin(i * 0.6 + e.t * 4) * p * 0.12;
            e.last = last && i === chars.length - 1;
            one(ch, xx, y + dy, p);
            if (style.live) style.live(ctx, ch, xx, y + dy, p, e, cw);
          }
          xx += cw;
        });
        e.last = false;
      };

      if (!vertical) {
        const text = String(cfg.text || '').replace(/\s*\n\s*/g, '   ');
        let w = measure(text, px);
        if (cfg.dir === 'static') {
          if (w > W * 0.92) { px *= (W * 0.92) / w; w = measure(text, px); }
          draw(text, (W - w) / 2 + e.jx, H / 2 + e.jy, px, true);
          return;
        }
        const p = LT.scrollPos(e.t, v, W, w);
        const x = cfg.dir === 'right' ? W - p - w : p;
        draw(text, x, H / 2, px, true);
        return;
      }
      const lines = LT.wrap(cfg.text || '', W * 0.9, (s) => measure(s, px));
      const lh = px * 1.25;
      const total = lines.length * lh;
      const p = LT.scrollPos(e.t, v, H, total);
      const y0 = cfg.dir === 'up' ? p : H - p - total;
      lines.forEach((line, i) => {
        const y = y0 + i * lh + lh / 2;
        if (y < -lh || y > H + lh) return;
        const w = measure(line, px);
        draw(line, (W - w) / 2, y, px, i === lines.length - 1);
      });
    }
  }

  // Styles whose look does not change over time are drawn once into small
  // canvases (pieces of a few words, so no canvas gets too wide for a phone)
  // and then only moved: smooth even with heavy glow on older phones.
  Renderer.prototype.drawCached = function (ctx, e, style, str, x, y, px) {
    const dpr = this.dpr;
    const key = 'c|' + style.id + '|' + e.color + '|' + e.night + '|' + Math.round(px * 10) + '|' + dpr + '|' + str;
    if (this.bmCache.size > 600) this.bmCache.clear();
    let pieces = this.bmCache.get(key);
    if (!pieces) {
      pieces = [];
      const measure = (t) => (style.measure ? style.measure(ctx, t, px) : (ctx.font = style.font(px), ctx.measureText(t).width));
      const pad = Math.ceil(px * 0.6);
      const maxW = Math.max(px * 4, 3000 / dpr);
      const chars = LT.chars(str);
      let start = 0;
      while (start < chars.length) {
        let end = start + 1;
        while (end < chars.length && measure(chars.slice(start, end + 1).join('')) < maxW) end++;
        const piece = chars.slice(start, end).join('');
        const offset = measure(chars.slice(0, start).join(''));
        const w = measure(piece);
        const hh = px * (style.tall || 1.6) + pad;
        const c = makeCanvas((w + pad * 2) * dpr, hh * dpr);
        const cx = c.getContext('2d');
        cx.scale(dpr, dpr);
        cx.textBaseline = 'middle';
        const e0 = Object.assign({}, e, { t: 0, last: false, pieceIndex: start });
        (style.base || style.draw).call(style, cx, piece, pad, hh / 2, px, e0);
        pieces.push({ c: c, off: offset, pad: pad, h: hh, w: w });
        start = end;
      }
      this.bmCache.set(key, pieces);
    }
    const a = ctx.globalAlpha;
    if (style.flicker) ctx.globalAlpha = a * style.flicker(e);
    const j = style.jitter ? style.jitter(e, px) : 0;
    const sn = (v) => Math.round(v * dpr) / dpr;
    for (const p of pieces) {
      const px0 = sn(x + j + p.off - p.pad);
      if (px0 > e.W || px0 + p.w + p.pad * 2 < 0) continue;
      ctx.drawImage(p.c, px0, sn(y - p.h / 2), p.c.width / dpr, p.c.height / dpr);
    }
    ctx.globalAlpha = a;
  };

  LT.Renderer = Renderer;
  LT.MATRIX_ROWS = MATRIX_ROWS;
})(typeof window !== 'undefined' ? window : globalThis);
