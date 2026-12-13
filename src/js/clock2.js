// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// More clocks (version 1.1): ten analogue dials and many digital and special
// ones. Same rules as clock.js: at night only the lit parts are drawn (no
// dials, panels or sheets), and the analogue dials at night are reduced to
// twelve small dots and the hands. Every dial is drawn once into its own
// canvas; per frame only the hands move.
(function (g) {
  'use strict';
  const LT = g.LT;
  const K = LT.clockKit;
  const FAM = LT.FAM, font = LT.font;
  const TAU = Math.PI * 2;
  const hex = (c, d) => (c && c.charAt(0) === '#' ? c : d);
  const sinA = (a) => Math.sin(a), cosA = (a) => Math.cos(a);

  function parts(d) {
    const sec = d.getSeconds() + d.getMilliseconds() / 1000;
    const min = d.getMinutes() + sec / 60;
    const hr = (d.getHours() % 12) + min / 60;
    return { sec: sec, min: min, hr: hr, h24: d.getHours() + min / 60 };
  }
  const pad2 = (n) => (n < 10 ? '0' : '') + n;

  // ---------- analogue ----------
  // A hand: shape is line, bar, sword, spade, arrow or lollipop.
  function hand(ctx, cx, cy, ang, len, wid, col, shape, tail) {
    const s = sinA(ang), c = cosA(ang);
    const px = (along, side) => [cx + s * along + c * side, cy - c * along + s * side];
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    const tl = len * (tail || 0.12);
    ctx.beginPath();
    if (shape === 'line' || shape === 'lollipop') {
      ctx.lineWidth = wid; ctx.lineCap = 'round';
      ctx.moveTo(...px(-tl, 0)); ctx.lineTo(...px(len, 0)); ctx.stroke();
      if (shape === 'lollipop') { ctx.beginPath(); ctx.arc(...px(len * 0.78, 0), wid * 2.6, 0, TAU); ctx.fill(); }
      return;
    }
    if (shape === 'bar') {
      ctx.lineWidth = wid; ctx.lineCap = 'round';
      ctx.moveTo(...px(0, 0)); ctx.lineTo(...px(len, 0)); ctx.stroke();
      return;
    }
    if (shape === 'sword') {
      ctx.moveTo(...px(-tl, -wid * 0.3)); ctx.lineTo(...px(len * 0.15, -wid / 2)); ctx.lineTo(...px(len, 0));
      ctx.lineTo(...px(len * 0.15, wid / 2)); ctx.lineTo(...px(-tl, wid * 0.3));
    } else if (shape === 'spade') {
      ctx.moveTo(...px(-tl, -wid * 0.25)); ctx.lineTo(...px(len * 0.55, -wid * 0.25)); ctx.lineTo(...px(len * 0.62, -wid * 0.75));
      ctx.lineTo(...px(len, 0)); ctx.lineTo(...px(len * 0.62, wid * 0.75)); ctx.lineTo(...px(len * 0.55, wid * 0.25)); ctx.lineTo(...px(-tl, wid * 0.25));
    } else { // arrow
      ctx.moveTo(...px(-tl, -wid * 0.3)); ctx.lineTo(...px(len * 0.7, -wid * 0.3)); ctx.lineTo(...px(len * 0.7, -wid * 0.8));
      ctx.lineTo(...px(len, 0)); ctx.lineTo(...px(len * 0.7, wid * 0.8)); ctx.lineTo(...px(len * 0.7, wid * 0.3)); ctx.lineTo(...px(-tl, wid * 0.3));
    }
    ctx.closePath();
    ctx.fill();
  }

  function dialCanvas(r, key, R, draw) {
    if (!r.dials) r.dials = new Map();
    let d = r.dials.get(key);
    if (!d) {
      if (r.dials.size > 8) r.dials.clear();
      const S = R * 2.3;
      const c = LT.makeCanvas(S * r.dpr, S * r.dpr);
      const x = c.getContext('2d');
      x.scale(r.dpr, r.dpr);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      draw(x, S / 2, S / 2);
      d = { c: c, S: S };
      r.dials.set(key, d);
    }
    return d;
  }

  function nightDots(ctx, cx, cy, R, col) {
    ctx.fillStyle = col;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath(); ctx.arc(cx + sinA(a) * R * 0.92, cy - cosA(a) * R * 0.92, R * (i % 3 ? 0.014 : 0.024), 0, TAU); ctx.fill();
    }
  }

  function ticks(x, cx, cy, R, col, r1, r2, w1, w2, every) {
    x.strokeStyle = col;
    for (let i = 0; i < 60; i++) {
      const big = i % (every || 5) === 0;
      const a = (i / 60) * TAU;
      x.lineWidth = R * (big ? w1 : w2);
      x.beginPath();
      x.moveTo(cx + sinA(a) * R * (big ? r1 : (r1 + r2) / 2), cy - cosA(a) * R * (big ? r1 : (r1 + r2) / 2));
      x.lineTo(cx + sinA(a) * R * r2, cy - cosA(a) * R * r2);
      x.stroke();
    }
  }

  function numerals(x, cx, cy, R, list, rr, px, col, fam, weight) {
    x.fillStyle = col;
    x.font = font(weight || '600', R * px, fam || FAM.sans);
    list.forEach((n, i) => {
      if (n === '' || n === null) return;
      const a = ((i + 1) / list.length) * TAU;
      x.fillText(n, cx + sinA(a) * R * rr, cy - cosA(a) * R * rr);
    });
  }

  // A small date window or line under the centre.
  function analogDate(ctx, e, cx, cy, R, dateLong, c, col) {
    if (!dateLong) return;
    const str = LT.dateText(e.date, e.lang, { short: true, weekday: c.weekday !== false });
    K.fit(ctx, str, (p) => font('500', p, FAM.sans), R * 0.8, R * 0.1);
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * 0.75;
    ctx.fillStyle = col || e.color;
    K.centerText(ctx, str, cx, cy + R * 0.42);
    ctx.globalAlpha = a;
  }

  function analog(id, color, opts) {
    LT.addClock(id, color, 'analog', function (r, ctx, e, box, time, dateLong, c) {
      const R = Math.min(box.w, box.h) / 2 * 0.98;
      const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
      const p = parts(e.date);
      const col = e.color;
      if (e.night) {
        if (opts.nightFace) opts.nightFace(ctx, e, cx, cy, R, p, c); else nightDots(ctx, cx, cy, R, col);
      } else if (opts.face) {
        const d = dialCanvas(r, id + '|' + Math.round(R) + '|' + col + '|' + r.dpr + '|' + e.lang, R, (x, ox, oy) => opts.face(x, ox, oy, R, col, e));
        ctx.drawImage(d.c, cx - d.S / 2, cy - d.S / 2, d.S, d.S);
      }
      if (opts.over) opts.over(ctx, e, cx, cy, R, p, c);
      if (!opts.noDate) analogDate(ctx, e, cx, cy, R, dateLong, c, e.night ? col : opts.dateColor);
      if (opts.hands) { opts.hands(ctx, e, cx, cy, R, p, c); return; }
      const hc = e.night ? col : (opts.handColor || col);
      hand(ctx, cx, cy, (p.hr / 12) * TAU, R * 0.52, R * (opts.hw || 0.07), hc, opts.hShape || 'line');
      hand(ctx, cx, cy, (p.min / 60) * TAU, R * 0.8, R * (opts.mw || 0.05), hc, opts.mShape || 'line');
      if (c.seconds) hand(ctx, cx, cy, (p.sec / 60) * TAU, R * 0.88, R * 0.014, e.night ? col : (opts.secColor || '#ff3b30'), opts.sShape || 'line', 0.22);
      ctx.fillStyle = e.night ? col : (opts.capColor || hc);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.035, 0, TAU); ctx.fill();
    }, { live: true });
  }

  const ROMAN = ['I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

  analog('a_classic', '#e3c37a', {
    face(x, cx, cy, R, col) {
      const gr = x.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R);
      gr.addColorStop(0, '#24304d'); gr.addColorStop(1, '#0a0f1c');
      x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      x.strokeStyle = col; x.lineWidth = R * 0.025; x.beginPath(); x.arc(cx, cy, R * 0.985, 0, TAU); x.stroke();
      ticks(x, cx, cy, R, col, 0.9, 0.95, 0.012, 0.006);
      numerals(x, cx, cy, R, ROMAN, 0.76, 0.13, col, FAM.serif, '600');
    },
    hShape: 'spade', mShape: 'spade', hw: 0.09, mw: 0.07, secColor: '#c0392b',
  });
  analog('a_modern', '#ffffff', {
    face(x, cx, cy, R, col) {
      x.strokeStyle = col; x.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, long = i % 3 === 0;
        x.lineWidth = R * (long ? 0.05 : 0.03);
        x.beginPath();
        x.moveTo(cx + sinA(a) * R * (long ? 0.72 : 0.8), cy - cosA(a) * R * (long ? 0.72 : 0.8));
        x.lineTo(cx + sinA(a) * R * 0.92, cy - cosA(a) * R * 0.92);
        x.stroke();
      }
    },
    hShape: 'bar', mShape: 'bar', hw: 0.07, mw: 0.045, secColor: '#ff9500', sShape: 'lollipop',
  });
  analog('a_pilot', '#f2f2f2', {
    face(x, cx, cy, R, col) {
      x.fillStyle = '#0d0d0d'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      ticks(x, cx, cy, R, col, 0.88, 0.96, 0.02, 0.008);
      numerals(x, cx, cy, R, ['1', '2', '', '4', '5', '', '7', '8', '', '10', '11', ''], 0.72, 0.17, col, FAM.sans, '700');
      numerals(x, cx, cy, R, ['', '', '3', '', '', '6', '', '', '9', '', '', ''], 0.72, 0.2, col, FAM.sans, '700');
      x.fillStyle = col;
      x.beginPath(); x.moveTo(cx, cy - R * 0.62); x.lineTo(cx - R * 0.07, cy - R * 0.82); x.lineTo(cx + R * 0.07, cy - R * 0.82); x.closePath(); x.fill();
      x.beginPath(); x.arc(cx - R * 0.1, cy - R * 0.84, R * 0.02, 0, TAU); x.arc(cx + R * 0.1, cy - R * 0.84, R * 0.02, 0, TAU); x.fill();
    },
    hShape: 'sword', mShape: 'sword', hw: 0.1, mw: 0.07, secColor: '#f2f2f2',
  });
  analog('a_diver', '#e8f0ff', {
    face(x, cx, cy, R, col) {
      x.fillStyle = '#16181c'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      x.fillStyle = '#0b2a4a'; x.beginPath(); x.arc(cx, cy, R * 0.8, 0, TAU); x.fill();
      x.strokeStyle = '#c8ccd2'; x.lineWidth = R * 0.01;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU, l = i % 5 === 0 ? 0.08 : 0.04;
        if (i < 15 || i % 5 === 0) { x.beginPath(); x.moveTo(cx + sinA(a) * R * 0.97, cy - cosA(a) * R * 0.97); x.lineTo(cx + sinA(a) * R * (0.97 - l), cy - cosA(a) * R * (0.97 - l)); x.stroke(); }
      }
      numerals(x, cx, cy, R, ['', '10', '', '20', '', '30', '', '40', '', '50', '', ''], 0.88, 0.08, '#c8ccd2', FAM.sans, '600');
      x.fillStyle = col;
      x.beginPath(); x.moveTo(cx, cy - R * 0.84); x.lineTo(cx - R * 0.05, cy - R * 0.95); x.lineTo(cx + R * 0.05, cy - R * 0.95); x.closePath(); x.fill();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, mx = cx + sinA(a) * R * 0.68, my = cy - cosA(a) * R * 0.68;
        x.beginPath();
        if (i % 3 === 0 && i) { x.save(); x.translate(mx, my); x.rotate(a); x.fillRect(-R * 0.03, -R * 0.07, R * 0.06, R * 0.14); x.restore(); continue; }
        x.arc(mx, my, R * (i ? 0.04 : 0.06), 0, TAU); x.fill();
      }
    },
    hShape: 'arrow', mShape: 'sword', hw: 0.11, mw: 0.07, secColor: '#ff5a36', sShape: 'lollipop',
  });
  analog('a_neon', '#00e5ff', {
    face(x, cx, cy, R, col) {
      x.shadowColor = col; x.shadowBlur = R * 0.08;
      x.strokeStyle = col; x.lineWidth = R * 0.03;
      x.beginPath(); x.arc(cx, cy, R * 0.93, 0, TAU); x.stroke();
      x.shadowBlur = R * 0.04;
      x.fillStyle = LT.mixWhite(col, 0.5);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; x.beginPath(); x.arc(cx + sinA(a) * R * 0.8, cy - cosA(a) * R * 0.8, R * 0.022, 0, TAU); x.fill(); }
    },
    hands(ctx, e, cx, cy, R, p, c) {
      const col = e.color, white = LT.mixWhite(hex(col, '#00e5ff'), 0.6);
      LT.glow(ctx, e, col, R * 0.05);
      hand(ctx, cx, cy, (p.hr / 12) * TAU, R * 0.5, R * 0.05, col, 'bar');
      hand(ctx, cx, cy, (p.min / 60) * TAU, R * 0.76, R * 0.035, col, 'bar');
      LT.noGlow(ctx);
      hand(ctx, cx, cy, (p.hr / 12) * TAU, R * 0.5, R * 0.018, white, 'bar');
      hand(ctx, cx, cy, (p.min / 60) * TAU, R * 0.76, R * 0.014, white, 'bar');
      if (c.seconds) hand(ctx, cx, cy, (p.sec / 60) * TAU, R * 0.86, R * 0.01, e.night ? col : '#ff4fd8', 'line', 0.2);
    },
  });
  analog('a_led', '#ff3b30', {
    // 60 dots: lit up to the current second (or minute), hour and minute marked.
    nightFace() {},
    hands(ctx, e, cx, cy, R, p, c) {
      const st = LT.style('led');
      const cell = Math.max(2, Math.round(R * 0.07 * e.r.dpr));
      const lit = e.r.sprite(st, e.color, cell, true, e.night);
      const dim = e.night ? null : e.r.sprite(st, LT.rgba(hex(e.color, '#ff3b30'), 0.12), cell, false, false);
      const s = lit.size / e.r.dpr;
      const upto = c.seconds ? Math.floor(p.sec) : Math.floor(p.min);
      const hDot = Math.floor((p.hr / 12) * 60) % 60, mDot = Math.floor(p.min) % 60;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU, x = cx + sinA(a) * R * 0.9, y = cy - cosA(a) * R * 0.9;
        const on = i <= upto || i === hDot || i === mDot;
        const sp = on ? lit : dim;
        if (!sp) continue;
        ctx.drawImage(sp.canvas, x - s / 2, y - s / 2, s, s);
      }
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, x = cx + sinA(a) * R * 0.76, y = cy - cosA(a) * R * 0.76;
        if (i === Math.floor(p.hr) % 12) ctx.drawImage(lit.canvas, x - s / 2, y - s / 2, s, s);
        else if (dim) ctx.drawImage(dim.canvas, x - s / 2, y - s / 2, s, s);
      }
      const t = LT.timeText(e.date, { seconds: false, h12: !!c.h12 });
      K.fit(ctx, t, (q) => font('700', q, FAM.mono), R * 1.1, R * 0.32);
      ctx.fillStyle = e.color;
      K.centerText(ctx, t, cx, cy - R * 0.05);
    },
    noDate: true,
  });
  analog('a_radar', '#39ff6a', {
    face(x, cx, cy, R, col) {
      x.strokeStyle = LT.rgba(col, 0.35); x.lineWidth = Math.max(1, R * 0.006);
      for (let k = 1; k <= 4; k++) { x.beginPath(); x.arc(cx, cy, R * k / 4.2, 0, TAU); x.stroke(); }
      x.beginPath(); x.moveTo(cx - R, cy); x.lineTo(cx + R, cy); x.moveTo(cx, cy - R); x.lineTo(cx, cy + R); x.stroke();
      ticks(x, cx, cy, R, LT.rgba(col, 0.6), 0.9, 0.96, 0.012, 0.004);
    },
    nightFace() {},
    hands(ctx, e, cx, cy, R, p, c) {
      const col = e.color;
      const a0 = ctx.globalAlpha;
      if (!e.night) {
        const sweep = (p.sec / 60) * TAU;
        for (let k = 0; k < 18; k++) {
          ctx.globalAlpha = a0 * 0.22 * (1 - k / 18);
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, R * 0.95, sweep - Math.PI / 2 - (k + 1) * 0.035, sweep - Math.PI / 2 - k * 0.035);
          ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = a0;
      }
      // Blips: hour near the middle, minute further out.
      const blip = (ang, rr, size) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(cx + sinA(ang) * R * rr, cy - cosA(ang) * R * rr, R * size, 0, TAU); ctx.fill();
      };
      blip((p.hr / 12) * TAU, 0.45, 0.06);
      blip((p.min / 60) * TAU, 0.78, 0.04);
      if (c.seconds) blip((p.sec / 60) * TAU, 0.92, 0.02);
      const t = LT.timeText(e.date, { seconds: !!c.seconds, h12: !!c.h12 });
      K.fit(ctx, t, (q) => font('700', q, FAM.mono), R * 0.7, R * 0.12);
      ctx.globalAlpha = a0 * 0.8;
      K.centerText(ctx, t, cx, cy + R * 0.22);
      ctx.globalAlpha = a0;
    },
    noDate: true,
  });
  analog('a_24h', '#ffd27a', {
    face(x, cx, cy, R, col) {
      x.fillStyle = '#0c0c14'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      // Night half darker, day half lighter (24 at the top = midnight).
      x.fillStyle = 'rgba(255,210,120,0.08)'; x.beginPath(); x.arc(cx, cy, R * 0.98, Math.PI * 0, Math.PI * 1); x.fill();
      const list = []; for (let i = 1; i <= 24; i++) list.push(String(i));
      numerals(x, cx, cy, R, list, 0.82, 0.075, col, FAM.sans, '600');
      x.strokeStyle = col;
      for (let i = 0; i < 96; i++) {
        const a = (i / 96) * TAU; x.lineWidth = R * (i % 4 ? 0.004 : 0.01);
        x.beginPath(); x.moveTo(cx + sinA(a) * R * (i % 4 ? 0.95 : 0.92), cy - cosA(a) * R * (i % 4 ? 0.95 : 0.92)); x.lineTo(cx + sinA(a) * R * 0.98, cy - cosA(a) * R * 0.98); x.stroke();
      }
    },
    hands(ctx, e, cx, cy, R, p, c) {
      const col = e.color;
      hand(ctx, cx, cy, (p.h24 / 24) * TAU, R * 0.66, R * 0.06, col, 'arrow');
      hand(ctx, cx, cy, (p.min / 60) * TAU, R * 0.5, R * 0.02, e.night ? col : LT.rgba(hex(col, '#ffd27a'), 0.7), 'line');
      if (c.seconds) hand(ctx, cx, cy, (p.sec / 60) * TAU, R * 0.4, R * 0.01, e.night ? col : '#ff3b30', 'line');
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, R * 0.035, 0, TAU); ctx.fill();
    },
  });
  const KIDS = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#30b0ff', '#5856d6', '#af52de', '#ff2d55', '#ff6b3d', '#a2d729', '#00a3ff'];
  analog('a_kids', '#ffffff', {
    face(x, cx, cy, R) {
      x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.fill();
      x.strokeStyle = '#30b0ff'; x.lineWidth = R * 0.05; x.beginPath(); x.arc(cx, cy, R * 0.97, 0, TAU); x.stroke();
      for (let i = 0; i < 12; i++) {
        const a = ((i + 1) / 12) * TAU, mx = cx + sinA(a) * R * 0.72, my = cy - cosA(a) * R * 0.72;
        x.fillStyle = KIDS[i]; x.beginPath(); x.arc(mx, my, R * 0.12, 0, TAU); x.fill();
        x.fillStyle = '#ffffff'; x.font = font('800', R * 0.13, FAM.rounded); x.fillText(String(i + 1), mx, my + R * 0.005);
        x.fillStyle = '#7a7a7a'; x.font = font('600', R * 0.055, FAM.rounded);
        x.fillText(String(((i + 1) * 5) % 60 || 60).replace(/^60$/, '00'), cx + sinA(a) * R * 0.9, cy - cosA(a) * R * 0.9);
      }
    },
    hands(ctx, e, cx, cy, R, p, c) {
      const hc = e.night ? e.color : '#ff3b30', mc = e.night ? e.color : '#30b0ff';
      hand(ctx, cx, cy, (p.hr / 12) * TAU, R * 0.45, R * 0.08, hc, 'arrow');
      hand(ctx, cx, cy, (p.min / 60) * TAU, R * 0.78, R * 0.06, mc, 'arrow');
      if (c.seconds) hand(ctx, cx, cy, (p.sec / 60) * TAU, R * 0.85, R * 0.012, e.night ? e.color : '#34c759', 'line');
      ctx.fillStyle = e.night ? e.color : '#333'; ctx.beginPath(); ctx.arc(cx, cy, R * 0.05, 0, TAU); ctx.fill();
    },
    noDate: true,
  });
  analog('a_dots', '#ffffff', {
    face(x, cx, cy, R, col) {
      x.fillStyle = LT.rgba(hex(col, '#ffffff'), 0.18);
      for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; x.beginPath(); x.arc(cx + sinA(a) * R * 0.92, cy - cosA(a) * R * 0.92, R * 0.008, 0, TAU); x.fill(); }
    },
    nightFace() {},
    hands(ctx, e, cx, cy, R, p, c) {
      const dot = (ang, rr, size) => { ctx.beginPath(); ctx.arc(cx + sinA(ang) * R * rr, cy - cosA(ang) * R * rr, R * size, 0, TAU); ctx.fill(); };
      ctx.fillStyle = e.color;
      dot((p.hr / 12) * TAU, 0.42, 0.09);
      dot((p.min / 60) * TAU, 0.7, 0.06);
      if (c.seconds) dot((p.sec / 60) * TAU, 0.92, 0.025);
    },
    noDate: true,
  });

  // ---------- digital ----------
  function bigLine(ctx, e, box, str, fam, weight, k) {
    K.fit(ctx, str, (p) => font(weight, p, fam), box.w, box.th * (k || 0.9));
    ctx.fillStyle = e.color;
    K.centerText(ctx, str, box.x + box.w / 2, box.y + box.th / 2);
  }

  // Liquid crystal: dark segments on a green panel by day, lit segments at night.
  LT.addClock('lcd', '#1c2610', 'digital', function (r, ctx, e, box, time, dateLong) {
    const col = e.night ? (e.colorAuto ? '#b8d27a' : e.color) : e.color;
    if (!e.night) {
      const gr = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
      gr.addColorStop(0, '#a7b86c'); gr.addColorStop(1, '#8a9c52');
      ctx.fillStyle = gr;
      LT.roundRect(ctx, box.x - box.w * 0.04, box.y - box.h * 0.04, box.w * 1.08, box.h * 1.08, box.h * 0.05);
      ctx.fill();
    }
    const chars = Array.from(time.replace(/ ?(AM|PM)$/, ''));
    const unit = (ch) => (ch === ':' ? 0.5 : 1.35);
    const U = chars.reduce((s, ch) => s + unit(ch), 0);
    let dh = box.th * 0.85, dw = dh / 2;
    if (dw * U > box.w) { dw = box.w / U; dh = dw * 2; }
    let x = box.x + (box.w - dw * U) / 2;
    const y = box.y + (box.th - dh) / 2;
    const ee = Object.assign({}, e, { color: col, dpr: 0 });
    const offC = e.night ? null : 'rgba(28,38,16,0.08)';
    for (const ch of chars) {
      if (ch === ':') { ctx.fillStyle = col; K.diamond(ctx, x + dw * 0.25, y + dh * 0.32, dw * 0.12); K.diamond(ctx, x + dw * 0.25, y + dh * 0.68, dw * 0.12); } else K.segDigit(ctx, ee, x, y, dw, dh, K.SEG[ch] || '', offC);
      x += dw * unit(ch);
    }
    if (dateLong) { const a = ctx.globalAlpha; K.dateLine(ctx, Object.assign({}, e, { color: col }), box, dateLong, FAM.mono, '700', 0.85); ctx.globalAlpha = a; }
  });

  // Mechanical counter: digits roll up when they change.
  LT.addClock('odometer', '#f5f5f5', 'digital', function (r, ctx, e, box, time, dateLong) {
    const chars = Array.from(time);
    const n = chars.length;
    let th = box.th * 0.8, tw = th * 0.62;
    if (tw * n * 1.08 > box.w) { tw = box.w / (n * 1.08); th = tw / 0.62; }
    let x = box.x + (box.w - tw * n * 1.08) / 2;
    const y = box.y + (box.th - th) / 2;
    const st = r.odo || (r.odo = { prev: '', since: [], old: [] });
    if (st.prev.length !== n) { st.prev = time; st.since = []; st.old = []; }
    ctx.font = font('700', th * 0.72, FAM.mono);
    chars.forEach((ch, i) => {
      if (st.prev[i] !== ch) { st.old[i] = st.prev[i]; st.since[i] = e.t; }
      const p = st.since[i] !== undefined ? Math.min(1, (e.t - st.since[i]) / 0.5) : 1;
      const ease = 1 - Math.pow(1 - p, 3);
      ctx.save();
      if (!e.night && ch !== ':' && ch !== ' ') {
        const gr = ctx.createLinearGradient(0, y, 0, y + th);
        gr.addColorStop(0, '#000'); gr.addColorStop(0.2, '#1e1e1e'); gr.addColorStop(0.5, '#2a2a2a'); gr.addColorStop(0.8, '#1e1e1e'); gr.addColorStop(1, '#000');
        ctx.fillStyle = gr;
        ctx.fillRect(x, y, tw, th);
      }
      ctx.beginPath(); ctx.rect(x, y, tw, th); ctx.clip();
      ctx.fillStyle = e.color;
      ctx.textAlign = 'center';
      if (p < 1 && st.old[i] !== undefined) {
        ctx.fillText(st.old[i], x + tw / 2, y + th / 2 - ease * th);
        ctx.fillText(ch, x + tw / 2, y + th / 2 + (1 - ease) * th);
      } else ctx.fillText(ch, x + tw / 2, y + th / 2);
      ctx.restore();
      x += tw * 1.08;
    });
    st.prev = time;
    K.dateLine(ctx, e, box, dateLong, FAM.mono, '600', 0.7);
  }, { live: true });

  // Big chunky pixels like an old video game, a colour per digit.
  const ARC = ['#ff3b30', '#ffcc00', '#34c759', '#30b0ff', '#af52de', '#ff9500', '#ff2d55', '#00c7be'];
  LT.addClock('arcade', '#ffffff', 'digital', function (r, ctx, e, box, time, dateLong) {
    const bm = LT.textBitmap(time);
    const cell = Math.min(box.w / bm.w, box.th / bm.h);
    const ox = box.x + (box.w - bm.w * cell) / 2, oy = box.y + (box.th - bm.h * cell) / 2;
    for (let x = 0; x < bm.w; x++) {
      const c = e.colorAuto && !e.night ? ARC[Math.floor(x / 6) % ARC.length] : e.color;
      for (let y = 0; y < bm.h; y++) {
        if (!bm.on[y * bm.w + x]) continue;
        if (!e.night) { ctx.fillStyle = LT.shade(hex(c, '#ffffff'), 0.5); ctx.fillRect(ox + x * cell + cell * 0.12, oy + y * cell + cell * 0.12, cell * 0.92, cell * 0.92); }
        ctx.fillStyle = c;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell * 0.92, cell * 0.92);
      }
    }
    K.dateLine(ctx, e, box, dateLong ? dateLong.toUpperCase() : '', FAM.mono, '700', 0.8);
  });

  // Hours over minutes, for a phone standing upright.
  LT.addClock('vertical', '#ffffff', 'digital', function (r, ctx, e, box, time, dateLong, c) {
    const m = /^(\d+):(\d+)(?::(\d+))?(?: (AM|PM))?$/.exec(time) || [time, time, '', ''];
    const lines = [m[1], m[2]].concat(m[3] ? [m[3]] : []);
    const area = dateLong ? box.th : box.h;
    const lh = area / lines.length;
    const fnt = (p) => font('800', p, FAM.sans);
    let px = lh * 0.95;
    ctx.font = fnt(px);
    const wmax = Math.max(...lines.map((l) => ctx.measureText(l).width));
    if (wmax > box.w) px *= box.w / wmax;
    ctx.font = fnt(px);
    const a = ctx.globalAlpha;
    lines.forEach((l, i) => {
      ctx.globalAlpha = a * (i === 0 ? 1 : i === 1 ? 0.75 : 0.5);
      ctx.fillStyle = e.color;
      K.centerText(ctx, l, box.x + box.w / 2, box.y + lh * i + lh / 2);
    });
    ctx.globalAlpha = a;
    if (m[4]) { ctx.font = font('700', px * 0.2, FAM.sans); ctx.fillText(m[4], box.x + box.w * 0.9, box.y + lh * 0.2); }
    K.dateLine(ctx, e, box, dateLong, FAM.sans, '500', 0.7);
  });

  // Hours heavy and filled, minutes as an outline.
  LT.addClock('split', '#ffcc00', 'digital', function (r, ctx, e, box, time, dateLong) {
    const m = /^(\d+):(\d+)(:\d+)?(?: (AM|PM))?$/.exec(time) || [time, time, '', ''];
    const fnt = (p) => font('900', p, FAM.black);
    const str = m[1] + m[2];
    const px = K.fit(ctx, str + ' ', fnt, box.w, box.th * 0.9);
    const w1 = ctx.measureText(m[1]).width, w2 = ctx.measureText(m[2]).width, gap = px * 0.12;
    let x = box.x + (box.w - w1 - w2 - gap) / 2;
    const y = box.y + box.th / 2;
    ctx.fillStyle = e.color;
    ctx.fillText(m[1], x, y);
    x += w1 + gap;
    ctx.lineWidth = Math.max(1, px * 0.03);
    ctx.strokeStyle = e.color;
    ctx.strokeText(m[2], x, y);
    if (m[3]) { ctx.font = font('700', px * 0.22, FAM.sans); ctx.fillText(m[3].slice(1), x + w2 + px * 0.04, y - px * 0.3); }
    K.dateLine(ctx, e, box, dateLong ? dateLong.toUpperCase() : '', FAM.sans, '600', 0.7);
  });

  // A sports scoreboard: hours and minutes in two panels of bulbs.
  LT.addClock('scoreboard', '#ffb000', 'digital', function (r, ctx, e, box, time, dateLong, c) {
    const d = e.date;
    let h = d.getHours();
    if (c.h12) h = h % 12 || 12;
    const vals = [pad2(h), pad2(d.getMinutes())].concat(c.seconds ? [pad2(d.getSeconds())] : []);
    const labels = e.lang === 'de' ? ['STD', 'MIN', 'SEK'] : ['HRS', 'MIN', 'SEC'];
    const n = vals.length, pw = box.w / n, st = LT.style('bulbs');
    vals.forEach((v, i) => {
      const bm = LT.textBitmap(v);
      const px0 = box.x + pw * i;
      const cell = Math.min((pw * 0.86) / bm.w, (box.th * 0.62) / bm.h);
      const cellDev = Math.max(2, Math.floor(cell * r.dpr));
      const cl = cellDev / r.dpr;
      const ox = px0 + (pw - bm.w * cl) / 2, oy = box.y + box.th * 0.3;
      if (!e.night) {
        ctx.fillStyle = '#141414';
        LT.roundRect(ctx, px0 + pw * 0.03, box.y, pw * 0.94, box.th, pw * 0.04);
        ctx.fill();
        ctx.strokeStyle = '#444'; ctx.lineWidth = Math.max(1, pw * 0.01); ctx.stroke();
      }
      ctx.fillStyle = e.night ? e.color : '#f2f2f2';
      ctx.font = font('800', box.th * 0.14, FAM.sans);
      K.centerText(ctx, labels[i], px0 + pw / 2, box.y + box.th * 0.14);
      const lit = r.sprite(st, e.color, cellDev, true, e.night);
      const off = e.night || !K.cfgOff(r) ? null : r.sprite(st, '#2a1d08', cellDev, false, false);
      const s = lit.size / r.dpr, pd = lit.pad / r.dpr;
      for (let y = 0; y < bm.h; y++) for (let x = 0; x < bm.w; x++) {
        const on = bm.on[y * bm.w + x];
        if (on) ctx.drawImage(lit.canvas, ox + x * cl - pd, oy + y * cl - pd, s, s);
        else if (off) ctx.drawImage(off.canvas, ox + x * cl - off.pad / r.dpr, oy + y * cl - off.pad / r.dpr, off.size / r.dpr, off.size / r.dpr);
      }
    });
    K.dateLine(ctx, e, box, dateLong ? dateLong.toUpperCase() : '', FAM.sans, '700', 0.75);
  });

  // The time in Roman numerals.
  function roman(n) {
    if (n === 0) return 'N';
    const map = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let s = '';
    for (const [v, r] of map) while (n >= v) { s += r; n -= v; }
    return s;
  }
  LT.roman = roman;
  LT.addClock('roman', '#e3c37a', 'digital', function (r, ctx, e, box, time, dateLong, c) {
    const d = e.date;
    let h = d.getHours();
    if (c.h12) h = h % 12 || 12;
    const str = roman(h) + ' · ' + roman(d.getMinutes()) + (c.seconds ? ' · ' + roman(d.getSeconds()) : '');
    bigLine(ctx, e, box, str, FAM.serif, '600', 0.7);
    K.dateLine(ctx, e, box, time + (dateLong ? '   ' + dateLong : ''), FAM.serif, '400', 0.6);
  });

  // Huge seconds with a ring, the time small above.
  LT.addClock('bigseconds', '#30d5ff', 'digital', function (r, ctx, e, box, time, dateLong, c) {
    const s = e.date.getSeconds();
    const R = Math.min(box.w, box.h) / 2 * 0.96;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    ctx.lineCap = 'round';
    if (!e.night) {
      ctx.strokeStyle = LT.rgba(hex(e.color, '#30d5ff'), 0.15);
      ctx.lineWidth = R * 0.06;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = e.color;
    ctx.lineWidth = R * 0.06;
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.92, -Math.PI / 2, -Math.PI / 2 + ((s + 1) / 60) * TAU); ctx.stroke();
    K.fit(ctx, pad2(s), (p) => font('200', p, FAM.sans), R * 1.2, R * 0.9);
    ctx.fillStyle = e.color;
    K.centerText(ctx, pad2(s), cx, cy + R * 0.06);
    const t = LT.timeText(e.date, { seconds: false, h12: !!c.h12 });
    K.fit(ctx, t, (p) => font('600', p, FAM.sans), R * 0.6, R * 0.16);
    K.centerText(ctx, t, cx, cy - R * 0.5);
    if (dateLong) {
      const ds = LT.dateText(e.date, e.lang, { short: true, weekday: c.weekday !== false });
      K.fit(ctx, ds, (p) => font('500', p, FAM.sans), R * 0.8, R * 0.09);
      const a = ctx.globalAlpha; ctx.globalAlpha = a * 0.7;
      K.centerText(ctx, ds, cx, cy + R * 0.55);
      ctx.globalAlpha = a;
    }
  }, { key: (e) => e.date.getSeconds() });

  // ---------- special ----------
  // Three rings: hours outside, minutes, seconds inside.
  LT.addClock('ring', '#ff2d55', 'special', function (r, ctx, e, box, time, dateLong, c) {
    const d = e.date;
    const R = Math.min(box.w, box.h) / 2 * 0.96;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const vals = [(d.getHours() % 12 + d.getMinutes() / 60) / 12, (d.getMinutes() + d.getSeconds() / 60) / 60].concat(c.seconds ? [d.getSeconds() / 60] : []);
    const cols = e.colorAuto && !e.night ? ['#ff2d55', '#a2ff00', '#00e5ff'] : [e.color, e.color, e.color];
    ctx.lineCap = 'round';
    vals.forEach((v, i) => {
      const rr = R * (0.9 - i * 0.17), lw = R * 0.13;
      if (!e.night) {
        ctx.strokeStyle = LT.rgba(hex(cols[i], '#ff2d55'), 0.18);
        ctx.lineWidth = lw;
        ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke();
      }
      ctx.strokeStyle = cols[i];
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.arc(cx, cy, rr, -Math.PI / 2, -Math.PI / 2 + Math.max(0.01, v) * TAU); ctx.stroke();
    });
    const t = LT.timeText(d, { seconds: false, h12: !!c.h12 });
    K.fit(ctx, t, (p) => font('700', p, FAM.sans), R * (c.seconds ? 0.6 : 0.85), R * 0.3);
    ctx.fillStyle = e.color;
    K.centerText(ctx, t, cx, cy);
  });

  // Three bars that fill up: hours, minutes, seconds.
  LT.addClock('bars', '#34c759', 'special', function (r, ctx, e, box, time, dateLong, c) {
    const d = e.date;
    const vals = [[d.getHours(), 24], [d.getMinutes(), 60]].concat(c.seconds ? [[d.getSeconds(), 60]] : []);
    const n = vals.length, gap = box.w * 0.06, bw = (box.w - gap * (n - 1)) / n;
    const top = box.y, hh = box.th * 0.82;
    vals.forEach(([v, max], i) => {
      const x = box.x + i * (bw + gap);
      if (!e.night) { ctx.fillStyle = LT.rgba(hex(e.color, '#34c759'), 0.14); ctx.fillRect(x, top, bw, hh); }
      const f = hh * (v / (max - 1 || 1));
      ctx.fillStyle = e.color;
      ctx.fillRect(x, top + hh - f, bw, Math.max(1, f));
      K.fit(ctx, pad2(v), (p) => font('700', p, FAM.mono), bw, box.th * 0.16);
      K.centerText(ctx, pad2(v), x + bw / 2, top + hh + box.th * 0.1);
    });
    K.dateLine(ctx, e, box, dateLong, FAM.sans, '500', 0.7);
  });

  // Dots: a row for the hours, a field of 60 for the minutes.
  LT.addClock('dots60', '#ffffff', 'special', function (r, ctx, e, box, time, dateLong) {
    const d = e.date, h = d.getHours(), m = d.getMinutes();
    const s = Math.min(box.w / 12, box.th / 8.2);
    const x0 = box.x + (box.w - s * 12) / 2, y0 = box.y + (box.th - s * 8) / 2;
    const dot = (x, y, on, big) => {
      if (!on && e.night) return;
      ctx.fillStyle = on ? e.color : LT.rgba(hex(e.color, '#ffffff'), 0.12);
      ctx.beginPath(); ctx.arc(x, y, s * (big ? 0.36 : 0.3), 0, TAU); ctx.fill();
    };
    for (let i = 0; i < 24; i++) dot(x0 + (i % 12) * s + s / 2, y0 + Math.floor(i / 12) * s + s / 2, i < h, true);
    for (let i = 0; i < 60; i++) dot(x0 + (i % 12) * s + s / 2, y0 + (2.6 + Math.floor(i / 12)) * s + s / 2, i < m, false);
    K.dateLine(ctx, e, box, time + (dateLong ? '  ·  ' + dateLong : ''), FAM.sans, '500', 0.7);
  });

  // World clock: here plus three cities (the phone knows the time zones offline).
  const CITIES = [['Europe/London', 'London', 'London'], ['America/New_York', 'New York', 'New York'], ['Asia/Tokyo', 'Tokio', 'Tokyo']];
  function zoneTime(d, zone, h12) {
    try { return new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', hour12: !!h12, timeZone: zone }).format(d); } catch (err) { return '--:--'; }
  }
  LT.addClock('world', '#ffffff', 'special', function (r, ctx, e, box, time, dateLong, c) {
    const de = e.lang === 'de';
    const rows = [[de ? 'Hier' : 'Here', LT.timeText(e.date, { seconds: false, h12: !!c.h12 })]].concat(CITIES.map((z) => [de ? z[1] : z[2], zoneTime(e.date, z[0], c.h12)]));
    const lh = box.h / rows.length;
    const a = ctx.globalAlpha;
    rows.forEach((row, i) => {
      const y = box.y + lh * i + lh / 2;
      ctx.globalAlpha = a * (i === 0 ? 1 : 0.8);
      ctx.fillStyle = e.color;
      ctx.font = font(i === 0 ? '700' : '500', Math.min(lh * 0.55, box.w * 0.08), FAM.sans);
      ctx.textAlign = 'left';
      ctx.fillText(row[0], box.x, y);
      ctx.textAlign = 'right';
      ctx.font = font(i === 0 ? '800' : '600', Math.min(lh * 0.7, box.w * 0.1), FAM.mono);
      ctx.fillText(row[1], box.x + box.w, y);
      ctx.textAlign = 'left';
      if (i < rows.length - 1 && !e.night) { ctx.globalAlpha = a * 0.15; ctx.fillRect(box.x, box.y + lh * (i + 1), box.w, 1); }
    });
    ctx.globalAlpha = a;
  });

  // A tear-off calendar sheet with the time underneath.
  LT.addClock('calendar', '#d32f2f', 'special', function (r, ctx, e, box, time, dateLong, c) {
    const d = e.date;
    const loc = e.lang === 'de' ? 'de-DE' : 'en-GB';
    const month = new Intl.DateTimeFormat(loc, { month: 'long' }).format(d);
    const wd = new Intl.DateTimeFormat(loc, { weekday: 'long' }).format(d);
    const sh = box.h * 0.82, sw = Math.min(box.w, sh * 0.9);
    const sx = box.x + (box.w - sw) / 2, sy = box.y;
    if (!e.night) {
      ctx.fillStyle = '#fbfaf6';
      LT.roundRect(ctx, sx, sy, sw, sh, sw * 0.05); ctx.fill();
      ctx.fillStyle = e.color;
      ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh * 0.22); ctx.clip();
      LT.roundRect(ctx, sx, sy, sw, sh, sw * 0.05); ctx.fill(); ctx.restore();
      ctx.fillStyle = '#ddd';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(sx + sw * (0.2 + i * 0.12), sy + sh * 0.04, sw * 0.02, 0, TAU); ctx.fill(); }
    }
    const ink = e.night ? e.color : '#ffffff', ink2 = e.night ? e.color : '#1d1d1f';
    ctx.fillStyle = ink;
    K.fit(ctx, month.toUpperCase(), (p) => font('800', p, FAM.sans), sw * 0.8, sh * 0.12);
    K.centerText(ctx, month.toUpperCase(), sx + sw / 2, sy + sh * 0.13);
    ctx.fillStyle = ink2;
    K.fit(ctx, String(d.getDate()), (p) => font('800', p, FAM.serif), sw * 0.8, sh * 0.5);
    K.centerText(ctx, String(d.getDate()), sx + sw / 2, sy + sh * 0.53);
    K.fit(ctx, wd, (p) => font('500', p, FAM.sans), sw * 0.8, sh * 0.1);
    K.centerText(ctx, wd, sx + sw / 2, sy + sh * 0.86);
    ctx.fillStyle = e.color;
    K.fit(ctx, time, (p) => font('700', p, FAM.sans), box.w, box.h * 0.15);
    K.centerText(ctx, time, box.x + box.w / 2, box.y + box.h * 0.92);
  });

  // The sun on its arc through the day (moon at night), the time underneath.
  LT.addClock('sun', '#ffcc33', 'special', function (r, ctx, e, box, time, dateLong) {
    const d = e.date;
    const h = d.getHours() + d.getMinutes() / 60;
    const day = h >= 6 && h < 18;
    const k = day ? (h - 6) / 12 : ((h + 6) % 24) / 12;
    const R = Math.min(box.w / 2, box.th * 0.9) * 0.95;
    const cx = box.x + box.w / 2, cy = box.y + box.th * 0.92;
    if (!e.night) {
      ctx.strokeStyle = LT.rgba(hex(e.color, '#ffcc33'), 0.3);
      ctx.lineWidth = Math.max(1, R * 0.012);
      ctx.setLineDash([R * 0.03, R * 0.03]);
      ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, 0); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = LT.rgba(hex(e.color, '#ffcc33'), 0.4);
      ctx.fillRect(cx - R * 1.05, cy, R * 2.1, Math.max(1, R * 0.012));
    }
    const a = Math.PI + k * Math.PI;
    const px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R;
    ctx.fillStyle = day ? e.color : (e.night ? e.color : '#dfe6ff');
    if (day) {
      LT.glow(ctx, e, e.color, R * 0.08);
      ctx.beginPath(); ctx.arc(px, py, R * 0.09, 0, TAU); ctx.fill();
      LT.noGlow(ctx);
    } else {
      ctx.beginPath(); ctx.arc(px, py, R * 0.08, 0, TAU); ctx.fill();
      ctx.save(); ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath(); ctx.arc(px + R * 0.04, py - R * 0.02, R * 0.07, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = e.color;
    K.fit(ctx, time, (p) => font('300', p, FAM.sans), R * 1.1, R * 0.35);
    K.centerText(ctx, time, cx, cy - R * 0.3);
    K.dateLine(ctx, e, box, dateLong, FAM.sans, '500', 0.7);
  });

  // An hourglass that runs once a minute.
  LT.addClock('hourglass', '#ffd08a', 'special', function (r, ctx, e, box, time, dateLong) {
    const sec = e.date.getSeconds() + e.date.getMilliseconds() / 1000;
    const f = sec / 60;
    const gh = box.h * 0.95, gw = gh * 0.5;
    const gx = box.x + box.w * 0.25 - gw / 2, gy = box.y + (box.h - gh) / 2;
    const mx = gx + gw / 2, my = gy + gh / 2;
    const half = (top) => { // the glass outline
      ctx.beginPath();
      if (top) { ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.lineTo(mx + gw * 0.04, my); ctx.lineTo(mx - gw * 0.04, my); }
      else { ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.lineTo(mx + gw * 0.04, my); ctx.lineTo(mx - gw * 0.04, my); }
      ctx.closePath();
    };
    if (!e.night) {
      ctx.strokeStyle = 'rgba(220,235,255,0.6)'; ctx.lineWidth = Math.max(1, gw * 0.02);
      half(true); ctx.stroke(); half(false); ctx.stroke();
      ctx.fillStyle = '#6b4a2b'; ctx.fillRect(gx - gw * 0.08, gy - gh * 0.03, gw * 1.16, gh * 0.03); ctx.fillRect(gx - gw * 0.08, gy + gh, gw * 1.16, gh * 0.03);
    }
    ctx.fillStyle = e.color;
    // Sand left on top: a triangle shrinking towards the neck.
    const topH = (gh / 2) * (1 - f) * 0.9;
    ctx.save(); half(true); ctx.clip();
    ctx.fillRect(gx, my - topH, gw, topH);
    ctx.restore();
    // Sand below: a heap growing.
    const botH = (gh / 2) * f * 0.9;
    ctx.save(); half(false); ctx.clip();
    ctx.beginPath(); ctx.moveTo(gx, gy + gh); ctx.lineTo(gx + gw, gy + gh); ctx.lineTo(mx, gy + gh - botH * 1.4); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (f < 0.995) ctx.fillRect(mx - gw * 0.012, my, gw * 0.024, gh / 2 - botH * 1.2);
    const tx = { x: box.x + box.w * 0.48, y: box.y, w: box.w * 0.52, h: box.h, th: box.th, dy: box.dy, dh: box.dh };
    K.fit(ctx, time, (p) => font('600', p, FAM.sans), tx.w, tx.th * 0.5);
    K.centerText(ctx, time, tx.x + tx.w / 2, tx.y + tx.th / 2);
    if (dateLong) K.dateLine(ctx, e, tx, LT.dateText(e.date, e.lang, { short: true }), FAM.sans, '500', 0.7);
  }, { live: true });

  // How much of the day is gone, in per cent.
  LT.addClock('percent', '#a2ff00', 'special', function (r, ctx, e, box, time, dateLong) {
    const d = e.date;
    const p = Math.floor(((d.getHours() * 60 + d.getMinutes()) / 1440) * 100);
    const de = e.lang === 'de';
    bigLine(ctx, e, { x: box.x, y: box.y, w: box.w, th: box.th * 0.6 }, p + ' %', FAM.sans, '800', 0.95);
    const label = de ? 'des Tages sind vorbei' : 'of the day is gone';
    K.fit(ctx, label, (q) => font('500', q, FAM.sans), box.w, box.th * 0.1);
    K.centerText(ctx, label, box.x + box.w / 2, box.y + box.th * 0.68);
    const by = box.y + box.th * 0.82, bh = box.th * 0.07;
    if (!e.night) { ctx.fillStyle = LT.rgba(hex(e.color, '#a2ff00'), 0.15); ctx.fillRect(box.x, by, box.w, bh); }
    ctx.fillStyle = e.color;
    ctx.fillRect(box.x, by, Math.max(1, (box.w * p) / 100), bh);
    K.dateLine(ctx, e, box, time + (dateLong ? '  ·  ' + dateLong : ''), FAM.sans, '500', 0.7);
  });

  // The time as a colour: #HHMMSS fills the screen by day.
  LT.addClock('hexcolor', '#ffffff', 'special', function (r, ctx, e, box, time, dateLong) {
    const d = e.date;
    const code = '#' + pad2(d.getHours()) + pad2(d.getMinutes()) + pad2(d.getSeconds());
    if (!e.night) {
      ctx.fillStyle = code;
      ctx.fillRect(-e.W, -e.H, e.W * 3, e.H * 3);
    }
    bigLine(ctx, e, box, code, FAM.mono, '700', 0.6);
    K.dateLine(ctx, e, box, dateLong, FAM.mono, '500', 0.8);
  }, { live: true });
})(typeof window !== 'undefined' ? window : globalThis);
