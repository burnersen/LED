// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// More text styles (version 1.1). Same rules as styles.js. For smooth motion
// almost all of them are cached: `base` is drawn once into small canvases
// (render.js, drawCached), `live` adds only the small moving parts (sparks,
// drops, glints) each frame, `flicker` and `jitter` change alpha and position.
// Decorations outside the text (rain, bulbs, bars) are left out at night.
(function (g) {
  'use strict';
  const LT = g.LT;
  const FAM = LT.FAM, font = LT.font, glow = LT.glow, noGlow = LT.noGlow, hash = LT.hash, rgba = LT.rgba, mixWhite = LT.mixWhite;
  FAM.serif = 'Georgia, "Times New Roman", "Noto Serif", serif';
  FAM.type = '"American Typewriter", "Courier New", Courier, monospace';
  FAM.stencil = '"Stencil", "Impact", "Arial Black", sans-serif';
  FAM.impact = 'Impact, "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif';
  FAM.rounded = '"Arial Rounded MT Bold", "Avenir Next", "Trebuchet MS", Roboto, sans-serif';
  FAM.cond = '"Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", sans-serif';

  const add = (o) => { LT.STYLES.push(o); };
  const hex = (c, d) => (c && c.charAt(0) === '#' ? c : d);
  function shade(c, k) { // mix with black, k 0..1
    const m = /^#?([0-9a-f]{6})$/i.exec(c || '');
    if (!m) return c;
    const n = parseInt(m[1], 16);
    return 'rgb(' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - k))).join(',') + ')';
  }
  LT.shade = shade;
  const measureText = (ctx, st, t, px) => { ctx.font = st.font(px); return ctx.measureText(t).width; };

  // ---------- static backgrounds (day only, drawn once) ----------
  LT.BG_MAKERS = {
    paper(x, W, H) {
      x.fillStyle = '#efe7d3'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 1800; i++) {
        x.fillStyle = 'rgba(120,90,40,' + (hash(i, 1) * 0.06) + ')';
        x.fillRect(hash(i, 2) * W, hash(i, 3) * H, 1 + hash(i, 4) * 2, 1 + hash(i, 5) * 2);
      }
      const gr = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,20,0.25)');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
    },
    wood(x, W, H) {
      x.fillStyle = '#c8935a'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 90; i++) {
        const y = hash(i, 1) * H, a = 0.05 + hash(i, 2) * 0.12;
        x.strokeStyle = 'rgba(90,45,10,' + a + ')';
        x.lineWidth = 1 + hash(i, 3) * 3;
        x.beginPath();
        for (let xx = 0; xx <= W; xx += 20) x.lineTo(xx, y + Math.sin(xx / (60 + hash(i, 4) * 120) + i) * (3 + hash(i, 5) * 8));
        x.stroke();
      }
    },
    synth(x, W, H) {
      const gr = x.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#0b0221'); gr.addColorStop(0.55, '#3a0a5e'); gr.addColorStop(0.62, '#ff2e88'); gr.addColorStop(0.62, '#12002a'); gr.addColorStop(1, '#05000f');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      const hy = H * 0.62, r = H * 0.3;
      const sg = x.createLinearGradient(0, hy - r, 0, hy);
      sg.addColorStop(0, '#ffd86b'); sg.addColorStop(1, '#ff3d8b');
      x.save();
      x.beginPath(); x.arc(W / 2, hy, r, Math.PI, 0); x.clip();
      x.fillStyle = sg; x.fillRect(W / 2 - r, hy - r, r * 2, r);
      x.fillStyle = '#3a0a5e';
      for (let k = 0; k < 6; k++) x.fillRect(W / 2 - r, hy - r * 0.08 - k * r * 0.13, r * 2, r * 0.02 + k * r * 0.008);
      x.restore();
      x.strokeStyle = 'rgba(255,60,200,0.55)'; x.lineWidth = 1.5;
      for (let k = 1; k < 14; k++) { const y = hy + (H - hy) * Math.pow(k / 13, 1.8); x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
      for (let k = -14; k <= 14; k++) { x.beginPath(); x.moveTo(W / 2 + k * W * 0.02, hy); x.lineTo(W / 2 + k * W * 0.16, H); x.stroke(); }
    },
    blueprint(x, W, H) {
      x.fillStyle = '#0d3b7a'; x.fillRect(0, 0, W, H);
      const s = Math.max(12, H / 24);
      for (let i = 0, xx = 0; xx < W; xx += s, i++) { x.fillStyle = 'rgba(255,255,255,' + (i % 5 ? 0.07 : 0.16) + ')'; x.fillRect(xx, 0, 1, H); }
      for (let i = 0, yy = 0; yy < H; yy += s, i++) { x.fillStyle = 'rgba(255,255,255,' + (i % 5 ? 0.07 : 0.16) + ')'; x.fillRect(0, yy, W, 1); }
    },
    roadsign(x, W, H) {
      x.fillStyle = '#0a6b3b'; x.fillRect(0, 0, W, H);
      const m = Math.min(W, H) * 0.05;
      x.strokeStyle = '#ffffff'; x.lineWidth = Math.max(3, m * 0.35);
      LT.roundRect(x, m, m, W - 2 * m, H - 2 * m, m * 1.2); x.stroke();
    },
    lightbox(x, W, H) {
      const gr = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#e6e0d2');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      const m = Math.min(W, H) * 0.035;
      x.strokeStyle = '#151515'; x.lineWidth = m; x.strokeRect(m / 2, m / 2, W - m, H - m);
      x.fillStyle = 'rgba(0,0,0,0.08)';
      for (let k = 1; k < 4; k++) x.fillRect(m, (H * k) / 4, W - 2 * m, 2);
    },
    lcd(x, W, H) {
      const gr = x.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, '#a7b86c'); gr.addColorStop(1, '#8a9c52');
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
    },
    brick(x, W, H) {
      x.fillStyle = '#5a5452'; x.fillRect(0, 0, W, H);
      const bh = Math.max(14, H / 14), bw = bh * 2.2;
      for (let r = 0, y = 0; y < H; y += bh, r++) {
        for (let xx = (r % 2) * -bw / 2; xx < W; xx += bw) {
          const k = hash(r, Math.round(xx));
          x.fillStyle = 'rgb(' + Math.round(120 + k * 40) + ',' + Math.round(52 + k * 18) + ',' + Math.round(40 + k * 12) + ')';
          x.fillRect(xx + 2, y + 2, bw - 4, bh - 4);
        }
      }
    },
  };

  // ---------- dot shapes and dot colours (render.js draws them) ----------
  add({ id: 'lcd', group: 'pixel', kind: 'matrix', color: '#1c2610', nightColor: '#b8d27a', shape: 'square', size: 0.9, glow: 0, off: 0.1, bg: 'lcd' });
  add({ id: 'hexled', group: 'pixel', kind: 'matrix', color: '#00e5ff', shape: 'diamond', size: 0.95, glow: 0.7, off: 0.08 });
  add({ id: 'hearts', group: 'pixel', kind: 'matrix', color: '#ff4f8b', shape: 'heart', size: 0.98, glow: 0.6, off: 0.06 });
  add({ id: 'stardots', group: 'pixel', kind: 'matrix', color: '#ffd21f', shape: 'star', size: 1, glow: 0.7, off: 0.06, twinkle: 'sparkle' });
  add({ id: 'crossled', group: 'pixel', kind: 'matrix', color: '#ffffff', shape: 'plus', size: 0.86, glow: 0.5, off: 0.07 });
  add({ id: 'ringled', group: 'pixel', kind: 'matrix', color: '#ff8a1a', shape: 'ring', size: 0.92, glow: 0.6, off: 0.07 });
  add({ id: 'mosaic', group: 'pixel', kind: 'matrix', color: 'mosaic', shape: 'block', size: 0.94, glow: 0, off: 0 });
  add({ id: 'firedots', group: 'pixel', kind: 'matrix', color: 'firerows', shape: 'round', size: 0.86, glow: 0.9, off: 0.05 });

  // ---------- paper and print ----------
  add({
    id: 'typewriter', cache: true, group: 'paper', kind: 'font', color: '#1d1d1f', nightColor: '#f2ecd9', bg: 'paper',
    font: (px) => font('400', px, FAM.type),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      let xx = x, i = e.pieceIndex || 0;
      const a = ctx.globalAlpha;
      for (const ch of LT.chars(text)) {
        ctx.globalAlpha = a * (0.72 + hash(i, 1) * 0.28);
        ctx.fillStyle = e.color;
        ctx.fillText(ch, xx, y + (hash(i, 2) - 0.5) * px * 0.05);
        xx += ctx.measureText(ch).width;
        i++;
      }
      ctx.globalAlpha = a;
    },
    measure(ctx, text, px) { ctx.font = this.font(px); let w = 0; for (const ch of LT.chars(text)) w += ctx.measureText(ch).width; return w; },
  });
  add({
    id: 'stamp', cache: true, group: 'paper', kind: 'font', color: '#d0021b', bg: 'paper', font: (px) => font('900', px, FAM.stencil),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const w = ctx.measureText(text).width;
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      // Worn ink: little holes punched out of the letters.
      ctx.globalCompositeOperation = 'destination-out';
      const n = Math.ceil(w / px) * 60;
      for (let i = 0; i < n; i++) {
        ctx.globalAlpha = 0.4 + hash(i, 3) * 0.6;
        ctx.beginPath();
        ctx.arc(x + hash(i, 1) * w, y + (hash(i, 2) - 0.5) * px * 0.9, px * (0.008 + hash(i, 4) * 0.025), 0, 6.3);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    },
  });
  add({
    id: 'newspaper', cache: true, group: 'paper', kind: 'font', color: '#111111', nightColor: '#f0f0f0', bg: 'paper', font: (px) => font('900', px, FAM.serif),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      const w = ctx.measureText(text).width;
      ctx.fillRect(x, y - px * 0.62, w, Math.max(1, px * 0.025));
      ctx.fillRect(x, y + px * 0.5, w, Math.max(1, px * 0.025));
    },
  });
  add({
    id: 'labeltape', cache: true, group: 'paper', kind: 'font', color: '#d32f2f', font: (px) => font('700', px * 0.82, FAM.sans), bg: 'linear:#2b2b2b:#141414',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const w = ctx.measureText(text).width;
      if (!e.night) {
        const gr = ctx.createLinearGradient(0, y - px * 0.55, 0, y + px * 0.55);
        gr.addColorStop(0, mixWhite(hex(e.color, '#d32f2f'), 0.25)); gr.addColorStop(0.5, e.color); gr.addColorStop(1, shade(hex(e.color, '#d32f2f'), 0.3));
        ctx.fillStyle = gr;
        ctx.fillRect(x - px * 0.25, y - px * 0.55, w + px * 0.5, px * 1.1);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillText(text, x + px * 0.02, y + px * 0.03);
        ctx.fillStyle = '#ffffff';
      } else {
        ctx.fillStyle = e.color;
      }
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'stencil', cache: true, group: 'paper', kind: 'font', color: '#e6dcaa', font: (px) => font('900', px, FAM.stencil), bg: 'linear:#4b5320:#262b10',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const w = ctx.measureText(text).width;
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(x - px, y - px * 0.04, w + px * 2, Math.max(1, px * 0.06));
      ctx.globalCompositeOperation = 'source-over';
    },
  });
  add({
    id: 'blueprint', cache: true, group: 'paper', kind: 'font', color: '#e8f4ff', font: (px) => font('400', px, FAM.mono), bg: 'blueprint',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.lineWidth = Math.max(1, px * 0.025);
      ctx.strokeStyle = e.color;
      ctx.strokeText(text, x, y);
      const w = ctx.measureText(text).width;
      ctx.fillStyle = e.color;
      ctx.globalAlpha *= 0.6;
      ctx.fillRect(x, y + px * 0.5, w, Math.max(1, px * 0.012));
      ctx.globalAlpha /= 0.6;
    },
  });
  add({
    id: 'roadsign', cache: true, group: 'paper', kind: 'font', color: '#ffffff', font: (px) => font('600', px, FAM.cond), bg: 'roadsign',
    base(ctx, text, x, y, px, e) { ctx.font = this.font(px); ctx.fillStyle = e.color; ctx.fillText(text, x, y); },
  });
  add({
    id: 'lightbox', cache: true, group: 'paper', kind: 'font', color: '#111111', nightColor: '#ffffff', font: (px) => font('800', px, FAM.cond), bg: 'lightbox',
    base(ctx, text, x, y, px, e) { ctx.font = this.font(px); ctx.fillStyle = e.color; ctx.fillText(text, x, y); },
  });

  // ---------- 3D and metal ----------
  add({
    id: 'outline', cache: true, group: 'metal', kind: 'font', color: '#ffffff', font: (px) => font('900', px, FAM.black),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, px * 0.035);
      ctx.strokeStyle = e.color;
      ctx.strokeText(text, x, y);
    },
  });
  add({
    id: 'extrude', cache: true, group: 'metal', kind: 'font', color: '#ffcc00', font: (px) => font('900', px, FAM.black), bg: 'radial:#203a5c:#0a1220',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#ffcc00'), n = 12, d = px * 0.011;
      for (let k = n; k >= 1; k--) { ctx.fillStyle = shade(c, 0.35 + (k / n) * 0.4); ctx.fillText(text, x + k * d, y + k * d); }
      ctx.fillStyle = c;
      ctx.fillText(text, x, y);
      ctx.lineWidth = Math.max(1, px * 0.01);
      ctx.strokeStyle = mixWhite(c, 0.6);
      ctx.strokeText(text, x, y);
    },
  });
  add({
    id: 'longshadow', cache: true, group: 'metal', kind: 'font', color: '#ffffff', font: (px) => font('900', px, FAM.sans), bg: '#1e88e5',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      if (!e.night) {
        ctx.fillStyle = '#145ea0';
        const n = 36, d = px * 0.012;
        for (let k = n; k >= 1; k--) ctx.fillText(text, x + k * d, y + k * d);
      }
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'gold', cache: true, group: 'metal', kind: 'font', color: '#e6b422', font: (px) => font('700', px, FAM.serif), bg: 'radial:#2a1a3a:#07030c',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#e6b422');
      if (!e.night) { ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillText(text, x + px * 0.03, y + px * 0.04); }
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.45);
      gr.addColorStop(0, mixWhite(c, 0.8)); gr.addColorStop(0.35, c); gr.addColorStop(0.55, shade(c, 0.45)); gr.addColorStop(0.75, mixWhite(c, 0.4)); gr.addColorStop(1, shade(c, 0.25));
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      ctx.lineWidth = Math.max(1, px * 0.012);
      ctx.strokeStyle = shade(c, 0.6);
      ctx.strokeText(text, x, y);
    },
  });
  add({
    id: 'bubble', cache: true, group: 'metal', kind: 'font', color: '#ff7ac8', font: (px) => font('900', px, FAM.rounded), bg: 'linear:#5ec8ff:#2a6dd6',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#ff7ac8');
      const w = ctx.measureText(text).width;
      ctx.lineJoin = 'round';
      ctx.lineWidth = px * 0.16;
      ctx.strokeStyle = e.night ? shade(c, 0.5) : '#ffffff';
      ctx.strokeText(text, x, y);
      ctx.fillStyle = c;
      ctx.fillText(text, x, y);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(x - px, y - px * 0.6, w + px * 2, px * 0.42);
      ctx.globalCompositeOperation = 'source-over';
    },
  });
  add({
    id: 'synthwave', cache: true, group: 'retro', kind: 'font', color: '#ff5ec4', font: (px) => font('italic 900', px, FAM.black), bg: 'synth',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#ff5ec4');
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.45);
      gr.addColorStop(0, '#fff3a8'); gr.addColorStop(0.45, mixWhite(c, 0.2)); gr.addColorStop(0.55, c); gr.addColorStop(1, '#6a2bff');
      glow(ctx, e, c, px * 0.15);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      noGlow(ctx);
      ctx.lineWidth = Math.max(1, px * 0.012);
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(text, x, y);
    },
  });

  // ---------- hand made ----------
  add({
    id: 'graffiti', cache: true, group: 'hand', kind: 'font', color: '#3dff7a', font: (px) => font('400', px, FAM.impact), bg: 'brick',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#3dff7a');
      const chars = LT.chars(text);
      // Drips under the letters.
      let xx = x;
      ctx.fillStyle = c;
      chars.forEach((ch, i) => {
        const cw = ctx.measureText(ch).width;
        const k = hash(i + (e.pieceIndex || 0), 7);
        if (ch.trim() && k < 0.55) {
          const dx = xx + cw * (0.3 + k * 0.6), len = px * (0.12 + hash(i, 8) * 0.3), dw = px * 0.045;
          ctx.fillRect(dx - dw / 2, y + px * 0.2, dw, len);
          ctx.beginPath(); ctx.arc(dx, y + px * 0.2 + len, dw * 0.8, 0, 6.3); ctx.fill();
        }
        xx += cw;
      });
      ctx.lineJoin = 'round';
      ctx.lineWidth = px * 0.12;
      ctx.strokeStyle = e.night ? shade(c, 0.55) : '#111';
      ctx.strokeText(text, x, y);
      const gr = ctx.createLinearGradient(0, y - px * 0.45, 0, y + px * 0.4);
      gr.addColorStop(0, mixWhite(c, 0.5)); gr.addColorStop(1, c);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      ctx.lineWidth = Math.max(1, px * 0.015);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.strokeText(text, x - px * 0.015, y - px * 0.015);
    },
  });
  add({
    id: 'woodburn', cache: true, group: 'hand', kind: 'font', color: '#3b1f0e', nightColor: '#ff8a3a', font: (px) => font('italic 700', px, FAM.serif), bg: 'wood',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.night ? e.color : 'rgba(110,50,10,0.8)', px * 0.06);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
  });

  // ---------- elements ----------
  add({
    id: 'water', cache: true, tall: 3.2, group: 'elements', kind: 'font', color: '#4fc3ff', font: (px) => font('800', px, FAM.round), bg: 'linear:#021a33:#000814',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#4fc3ff');
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.4);
      gr.addColorStop(0, mixWhite(c, 0.6)); gr.addColorStop(1, c);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      // Reflection, squashed and fading out.
      const yb = y + px * 0.4;
      ctx.save();
      ctx.translate(0, yb); ctx.scale(1, -0.6); ctx.translate(0, -yb);
      const rg = ctx.createLinearGradient(0, yb, 0, yb - px);
      rg.addColorStop(0, rgba(c, 0.45)); rg.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = rg;
      ctx.fillText(text, x, y);
      ctx.restore();
    },
    live(ctx, text, x, y, px, e, w) {
      const n = Math.ceil(w / px) * 3, a0 = ctx.globalAlpha;
      ctx.fillStyle = e.night ? e.color : '#bfe9ff';
      for (let i = 0; i < n; i++) {
        const sx = x + hash(i, 1) * w + Math.sin(e.t * 1.3 + i) * px * 0.1;
        if (sx < -px || sx > e.W + px) continue;
        const sy = y + px * (0.5 + hash(i, 2) * 0.45);
        ctx.globalAlpha = a0 * 0.35 * Math.abs(Math.sin(e.t * 1.7 + i));
        ctx.fillRect(sx, sy, px * (0.1 + hash(i, 3) * 0.2), Math.max(1, px * 0.012));
      }
      ctx.globalAlpha = a0;
    },
  });
  add({
    id: 'rain', cache: true, group: 'elements', kind: 'font', color: '#9ad0ff', font: (px) => font('700', px, FAM.sans), bg: 'linear:#1a2433:#070b12',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.08);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    after(ctx, e) {
      if (e.night) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(170,205,255,0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const n = 90, len = e.H * 0.05;
      for (let i = 0; i < n; i++) {
        const sp = e.H * (1.1 + hash(i, 2) * 0.7);
        const yy = ((e.t * sp + hash(i, 3) * e.H * 2) % (e.H + len)) - len;
        const xx = hash(i, 1) * e.W - yy * 0.12;
        ctx.moveTo(xx, yy); ctx.lineTo(xx - len * 0.12, yy + len);
      }
      ctx.stroke();
      ctx.restore();
    },
  });
  add({
    id: 'snow', cache: true, group: 'elements', kind: 'font', color: '#e8313a', font: (px) => font('900', px, FAM.round), bg: 'linear:#0b1a3a:#02050f',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const w = ctx.measureText(text).width;
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      // Snow on top of the letters.
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - px, y - px);
      for (let xx = -px; xx <= w + px; xx += px * 0.12) ctx.lineTo(x + xx, y - px * (0.26 + hash(Math.round(xx / px * 10), 3) * 0.07));
      ctx.lineTo(x + w + px, y - px);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    },
    after(ctx, e) {
      if (e.night) return;
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const n = 120;
      for (let i = 0; i < n; i++) {
        const z = 0.4 + hash(i, 4) * 0.6;
        const yy = ((e.t * e.H * 0.12 * z + hash(i, 3) * e.H * 3) % (e.H + 10)) - 5;
        const xx = ((hash(i, 1) * e.W + Math.sin(e.t * 0.8 + i) * e.H * 0.02) % e.W + e.W) % e.W;
        const r = (1 + z * 2.2) * Math.max(1, e.H / 400);
        ctx.fillRect(xx - r / 2, yy - r / 2, r, r);
      }
      ctx.restore();
    },
  });
  add({
    id: 'lava', cache: true, group: 'elements', kind: 'font', color: '#ff5a00', font: (px) => font('900', px, FAM.round), bg: 'radial:#2b0600:#070100',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#ff5a00');
      const gr = ctx.createLinearGradient(0, y - px * 0.5, 0, y + px * 0.45);
      gr.addColorStop(0, shade(c, 0.55)); gr.addColorStop(0.5, c); gr.addColorStop(1, '#ffe27a');
      glow(ctx, e, c, px * 0.22);
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    flicker(e) { return 0.85 + 0.15 * Math.sin(e.t * 1.4); },
    live(ctx, text, x, y, px, e, w) {
      const n = Math.min(60, Math.ceil(w / px) * 4), a0 = ctx.globalAlpha;
      for (let i = 0; i < n; i++) {
        const sx = x + hash(i, 1) * w;
        if (sx < -px || sx > e.W + px) continue;
        const life = (e.t * (0.15 + hash(i, 2) * 0.2) + hash(i, 3)) % 1;
        ctx.globalAlpha = a0 * 0.8 * Math.sin(life * Math.PI);
        ctx.fillStyle = life < 0.5 ? '#ffd27a' : e.color;
        ctx.beginPath();
        ctx.arc(sx, y + px * 0.35 - life * px * 0.7, px * (0.02 + hash(i, 4) * 0.04), 0, 6.3);
        ctx.fill();
      }
      ctx.globalAlpha = a0;
    },
  });
  add({
    id: 'aurora', group: 'elements', kind: 'font', color: '#3dffb0', font: (px) => font('800', px, FAM.round), bg: 'linear:#020b1a:#000000',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const W = e.W, off = (e.t * W * 0.12) % W;
      const gr = ctx.createLinearGradient(-off, 0, -off + W * 2, 0);
      const cols = [hex(e.color, '#3dffb0'), '#2bd1ff', '#a66bff', '#ff6bd6', hex(e.color, '#3dffb0')];
      cols.concat(cols.slice(1)).forEach((c, i) => gr.addColorStop(i / 8, c));
      ctx.fillStyle = gr;
      ctx.fillText(text, x, y);
    },
  });
  add({
    id: 'candle', cache: true, group: 'elements', kind: 'font', color: '#ffb347', font: (px) => font('italic 600', px, FAM.serif), bg: 'radial:#2a1405:#050200',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.3);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      glow(ctx, e, '#fff2c0', px * 0.05);
      ctx.fillStyle = mixWhite(hex(e.color, '#ffb347'), 0.45);
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    flicker(e) { return 0.8 + 0.12 * Math.sin(e.t * 7.1) * Math.sin(e.t * 3.3) + 0.08 * hash(Math.floor(e.t * 14)); },
    jitter(e, px) { return Math.sin(e.t * 13) * px * 0.004; },
  });

  // ---------- party ----------
  add({
    id: 'disco', group: 'party', kind: 'font', color: '#ffffff', font: (px) => font('900', px, FAM.black), bg: 'radial:#1a0030:#000000',
    draw(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      let xx = x;
      for (const ch of LT.chars(text)) {
        const cw = ctx.measureText(ch).width;
        if (xx + cw > -px && xx < e.W + px) {
          const code = ch.codePointAt(0) || 0;
          const hue = Math.round(((code * 47 + e.t * 90) % 360) / 10) * 10;
          ctx.fillStyle = e.colorAuto ? 'hsl(' + hue + ',100%,60%)' : (Math.floor(e.t * 3 + code) % 2 ? e.color : '#ffffff');
          ctx.fillText(ch, xx, y);
        }
        xx += cw;
      }
    },
  });
  add({
    id: 'glitter', cache: true, group: 'party', kind: 'font', color: '#ff4fd8', font: (px) => font('900', px, FAM.round), bg: 'radial:#2a0a2a:#060006',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      const c = hex(e.color, '#ff4fd8');
      const w = ctx.measureText(text).width;
      ctx.fillStyle = c;
      ctx.fillText(text, x, y);
      ctx.globalCompositeOperation = 'source-atop';
      const n = Math.ceil(w / px) * 260;
      for (let i = 0; i < n; i++) {
        const k = hash(i, 3);
        ctx.fillStyle = k < 0.33 ? mixWhite(c, 0.7) : k < 0.66 ? shade(c, 0.35) : c;
        const s = px * (0.015 + hash(i, 4) * 0.02);
        ctx.fillRect(x + hash(i, 1) * w, y + (hash(i, 2) - 0.5) * px, s, s);
      }
      ctx.globalCompositeOperation = 'source-over';
    },
    live(ctx, text, x, y, px, e, w) {
      const n = Math.ceil(w / px) * 2;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, px * 0.012);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = Math.sin(e.t * 3 + hash(i, 9) * 30);
        if (a < 0.75) continue;
        const sx = x + hash(i, 7) * w;
        if (sx < -px || sx > e.W + px) continue;
        const sy = y + (hash(i, 8) - 0.5) * px * 0.8, r = px * 0.09 * (a - 0.7) * 3;
        ctx.moveTo(sx - r, sy); ctx.lineTo(sx + r, sy);
        ctx.moveTo(sx, sy - r); ctx.lineTo(sx, sy + r);
      }
      ctx.stroke();
    },
  });
  add({
    id: 'marquee', cache: true, group: 'party', kind: 'font', color: '#ffe9a8', font: (px) => font('900', px * 0.9, FAM.black), bg: 'radial:#3a0a0a:#120202',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, '#ffcf6b', px * 0.12);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    // Chasing bulbs along the top and the bottom (day only).
    after(ctx, e) {
      if (e.night) return;
      const s = e.H * 0.075, r = s * 0.28, n = Math.ceil(e.W / s);
      const step = Math.floor(e.t * 6);
      for (let row = 0; row < 2; row++) {
        const yy = row ? e.H - s * 0.6 : s * 0.6;
        for (let i = 0; i <= n; i++) {
          const on = (i + step) % 3 === 0;
          ctx.fillStyle = on ? '#fff4c2' : '#7a5a20';
          ctx.beginPath(); ctx.arc(i * s + s / 2, yy, r, 0, 6.3); ctx.fill();
          if (on) { ctx.fillStyle = 'rgba(255,220,120,0.25)'; ctx.beginPath(); ctx.arc(i * s + s / 2, yy, r * 2, 0, 6.3); ctx.fill(); }
        }
      }
    },
  });
  add({
    id: 'laser', cache: true, group: 'party', kind: 'font', color: '#00ff6a', font: (px) => font('300', px, FAM.sans), bg: 'black',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.2);
      ctx.lineWidth = Math.max(1, px * 0.03);
      ctx.strokeStyle = e.color;
      ctx.strokeText(text, x, y);
      glow(ctx, e, e.color, px * 0.04);
      ctx.lineWidth = Math.max(1, px * 0.01);
      ctx.strokeStyle = mixWhite(hex(e.color, '#00ff6a'), 0.7);
      ctx.strokeText(text, x, y);
      noGlow(ctx);
    },
    flicker(e) { return hash(Math.floor(e.t * 20)) < 0.06 ? 0.6 : 1; },
    // A scanning beam over the screen (by day; same with or without wave).
    after(ctx, e) {
      if (e.night) return;
      const bw = e.H * 0.12, bx = ((e.t * e.W * 0.4) % (e.W * 1.4)) - e.W * 0.2;
      const gr = ctx.createLinearGradient(bx - bw, 0, bx + bw, 0);
      gr.addColorStop(0, rgba(hex(e.color, '#00ff6a'), 0)); gr.addColorStop(0.5, rgba(hex(e.color, '#00ff6a'), 0.18)); gr.addColorStop(1, rgba(hex(e.color, '#00ff6a'), 0));
      ctx.fillStyle = gr;
      ctx.fillRect(bx - bw, 0, bw * 2, e.H);
    },
  });
  add({
    id: 'lightpaint', cache: true, group: 'party', kind: 'font', color: '#ff9a3c', font: (px) => font('700', px, FAM.script), bg: 'black',
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      glow(ctx, e, e.color, px * 0.25);
      ctx.fillStyle = mixWhite(hex(e.color, '#ff9a3c'), 0.5);
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
    // Light trail: the text again, fainter, where it just was.
    live(ctx, text, x, y, px, e) {
      if (e.dir === 'static' || e.wave) return;
      const sx = e.dir === 'right' ? -1 : e.dir === 'left' ? 1 : 0;
      const sy = e.dir === 'up' ? 1 : e.dir === 'down' ? -1 : 0;
      const a0 = ctx.globalAlpha;
      for (let k = 1; k <= 4; k++) {
        ctx.globalAlpha = a0 * 0.35 / k;
        e.r.drawCached(ctx, e, this, text, x + sx * k * px * 0.12, y + sy * k * px * 0.12, px);
      }
      ctx.globalAlpha = a0;
    },
  });

  // ---------- whole screen ----------
  // Text for the whole-screen styles: centred if it fits, else it scrolls.
  LT.specialText = function (ctx, e, st, scale) {
    const text = String(e.text || '').replace(/\s*\n\s*/g, '   ');
    if (!text.trim()) return;
    let px = e.H * (scale || 0.34);
    const w0 = measureText(ctx, st, text, px);
    if (w0 <= e.W * 0.9) { e.r.drawCached(ctx, e, st, text, (e.W - w0) / 2 + e.jx, e.H / 2 + e.jy, px); return; }
    if (w0 < e.W * 1.6) { px *= (e.W * 0.9) / w0; const w1 = measureText(ctx, st, text, px); e.r.drawCached(ctx, e, st, text, (e.W - w1) / 2 + e.jx, e.H / 2 + e.jy, px); return; }
    const x = LT.scrollPos(e.t, LT.speedFactor(e.speed) * e.H, e.W, w0);
    e.r.drawCached(ctx, e, st, text, x, e.H / 2, px);
  };
  const titleStyle = (id, weight, fam, glowK) => ({
    id: id, cache: true, font: (px) => font(weight, px, fam),
    base(ctx, text, x, y, px, e) {
      ctx.font = this.font(px);
      if (glowK) glow(ctx, e, e.color, px * glowK);
      ctx.fillStyle = e.color;
      ctx.fillText(text, x, y);
      noGlow(ctx);
    },
  });

  const rainTitle = titleStyle('t-rain', '700', FAM.mono, 0.15);
  const rainGlyphs = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ0123456789ABCDEF<>*+=';
  add({
    id: 'coderain', group: 'modern', kind: 'special', color: '#39ff6a',
    special(ctx, e) {
      if (!e.night) {
        const cs = Math.max(10, e.H / 26);
        const key = Math.round(cs) + '|' + e.color + '|' + e.dpr;
        if (!this._cols || this._key !== key) {
          this._key = key;
          this._cols = [];
          for (let i = 0; i < 24; i++) {
            const L = 14 + Math.floor(hash(i, 1) * 18);
            const c = LT.makeCanvas(cs * e.dpr, cs * L * e.dpr);
            const x = c.getContext('2d');
            x.scale(e.dpr, e.dpr);
            x.font = font('700', cs * 0.9, FAM.mono);
            x.textAlign = 'center';
            x.textBaseline = 'middle';
            for (let k = 0; k < L; k++) {
              x.globalAlpha = Math.pow((k + 1) / L, 1.6);
              x.fillStyle = k === L - 1 ? '#e8ffe8' : e.color;
              x.fillText(rainGlyphs[Math.floor(hash(i, k, 2) * rainGlyphs.length)], cs / 2, k * cs + cs / 2);
            }
            this._cols.push({ c: c, h: cs * L });
          }
        }
        const n = Math.ceil(e.W / cs);
        for (let i = 0; i < n; i++) {
          const col = this._cols[i % this._cols.length];
          const sp = e.H * (0.25 + hash(i, 5) * 0.5);
          const y = ((e.t * sp + hash(i, 6) * (e.H + col.h)) % (e.H + col.h)) - col.h;
          ctx.drawImage(col.c, i * cs, y, cs, col.h);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, e.H * 0.3, e.W, e.H * 0.4);
      }
      LT.specialText(ctx, e, rainTitle, 0.3);
    },
  });

  const fwTitle = titleStyle('t-fw', '900', FAM.sans, 0.08);
  add({
    id: 'firework', group: 'party', kind: 'special', color: '#ffffff',
    special(ctx, e) {
      if (!e.night) {
        const P = 2.4, a0 = ctx.globalAlpha;
        for (let b = 0; b < 4; b++) {
          const tt = e.t + b * P / 4, n = Math.floor(tt / P), age = (tt % P) / P;
          const cx = e.W * (0.1 + hash(n, b, 1) * 0.8), cy = e.H * (0.15 + hash(n, b, 2) * 0.45);
          const hue = Math.floor(hash(n, b, 3) * 12) * 30;
          ctx.fillStyle = 'hsl(' + hue + ',100%,65%)';
          const R = e.H * (0.18 + hash(n, b, 4) * 0.12) * Math.sqrt(age);
          for (let k = 0; k < 36; k++) {
            const a = (k / 36) * Math.PI * 2 + hash(n, b) * 3;
            const px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R + age * age * e.H * 0.12;
            ctx.globalAlpha = a0 * (1 - age);
            const s = Math.max(1.5, e.H * 0.008) * (1 - age * 0.5);
            ctx.fillRect(px - s / 2, py - s / 2, s, s);
          }
        }
        ctx.globalAlpha = a0;
      }
      LT.specialText(ctx, e, fwTitle, 0.3);
    },
  });

  const hbTitle = titleStyle('t-hb', '800', FAM.round, 0.1);
  add({
    id: 'heartbeat', group: 'modern', kind: 'special', color: '#ff3b5c',
    special(ctx, e) {
      if (!e.night) {
        const y0 = e.H * 0.8, amp = e.H * 0.12, per = e.W * 0.35;
        const head = (e.t * e.W * 0.35) % e.W;
        const beat = (u) => { // one heart beat shape, u 0..1
          if (u > 0.4 && u < 0.45) return -(u - 0.4) / 0.05 * 0.3;
          if (u >= 0.45 && u < 0.5) return -0.3 + (u - 0.45) / 0.05 * 1.3;
          if (u >= 0.5 && u < 0.55) return 1 - (u - 0.5) / 0.05 * 1.5;
          if (u >= 0.55 && u < 0.6) return -0.5 + (u - 0.55) / 0.05 * 0.5;
          return 0;
        };
        ctx.save();
        ctx.lineJoin = 'round';
        const a0 = ctx.globalAlpha;
        for (let pass = 0; pass < 2; pass++) {
          ctx.globalAlpha = a0 * (pass ? 1 : 0.25);
          ctx.lineWidth = Math.max(1, e.H * (pass ? 0.006 : 0.02));
          ctx.strokeStyle = pass ? mixWhite(hex(e.color, '#ff3b5c'), 0.4) : e.color;
          ctx.beginPath();
          for (let x = 0; x <= head; x += 3) ctx.lineTo(x, y0 - beat((x % per) / per) * amp);
          ctx.stroke();
        }
        ctx.globalAlpha = a0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(head, y0 - beat((head % per) / per) * amp, e.H * 0.01, 0, 6.3); ctx.fill();
        ctx.restore();
      }
      LT.specialText(ctx, e, hbTitle, 0.26);
    },
  });

  const eqTitle = titleStyle('t-eq', '900', FAM.sans, 0);
  add({
    id: 'equalizer', group: 'party', kind: 'special', color: '#ffffff',
    special(ctx, e) {
      if (!e.night) {
        const n = 28, bw = e.W / n;
        if (!this._gr || this._grH !== e.H) {
          this._grH = e.H;
          this._gr = ctx.createLinearGradient(0, e.H, 0, 0);
          this._gr.addColorStop(0, '#2bff5a'); this._gr.addColorStop(0.6, '#ffd21f'); this._gr.addColorStop(1, '#ff3b30');
        }
        ctx.fillStyle = this._gr;
        const a0 = ctx.globalAlpha;
        ctx.globalAlpha = a0 * 0.7;
        const sp = 0.6 + e.speed * 0.25;
        for (let i = 0; i < n; i++) {
          const v = 0.15 + 0.85 * Math.abs(Math.sin(e.t * sp * (1 + hash(i, 1) * 2) + i) * Math.sin(e.t * sp * 0.7 + i * 0.5));
          const h = Math.round(v * e.H * 0.9 / (e.H * 0.04)) * e.H * 0.04;
          for (let y = e.H - e.H * 0.04; y > e.H - h; y -= e.H * 0.04) ctx.fillRect(i * bw + bw * 0.1, y, bw * 0.8, e.H * 0.03);
        }
        ctx.globalAlpha = a0;
      }
      LT.specialText(ctx, e, eqTitle, 0.3);
    },
  });
})(typeof window !== 'undefined' ? window : globalThis);
