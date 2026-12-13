// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Logic without the DOM: the 5x7 pixel font, text to bitmaps, word wrap,
// speed, clock texts, the word clock, night mode and the burn-in shift.
// Everything here is plain and testable in Node (tests/core.test.js).
(function (g) {
  'use strict';
  const LT = g.LT = g.LT || {};

  // ---------- 5x7 pixel font (own design: upper and lower case, digits, symbols) ----------
  const FONT = {
    'A': ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    'B': ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    'C': ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    'D': ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    'E': ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    'F': ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    'G': ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
    'H': ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    'I': ['111', '010', '010', '010', '010', '010', '111'],
    'J': ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
    'K': ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    'L': ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    'M': ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    'N': ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    'O': ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    'P': ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    'Q': ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    'R': ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    'S': ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    'T': ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    'U': ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    'V': ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    'W': ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
    'X': ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    'Y': ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    'Z': ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    'Ä': ['01010', '00000', '01110', '10001', '11111', '10001', '10001'],
    'Ö': ['01010', '00000', '01110', '10001', '10001', '10001', '01110'],
    'Ü': ['01010', '00000', '10001', '10001', '10001', '10001', '01110'],
    'ẞ': ['01110', '10001', '10010', '10110', '10001', '10001', '10110'],
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
    ' ': ['000', '000', '000', '000', '000', '000', '000'],
    '.': ['0', '0', '0', '0', '0', '0', '1'],
    ',': ['00', '00', '00', '00', '00', '01', '10'],
    '!': ['1', '1', '1', '1', '1', '0', '1'],
    '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
    ':': ['0', '0', '1', '0', '0', '1', '0'],
    ';': ['00', '00', '01', '00', '00', '01', '10'],
    '-': ['0000', '0000', '0000', '1111', '0000', '0000', '0000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '=': ['0000', '0000', '1111', '0000', '1111', '0000', '0000'],
    '/': ['00001', '00001', '00010', '00100', '01000', '10000', '10000'],
    '(': ['001', '010', '100', '100', '100', '010', '001'],
    ')': ['100', '010', '001', '001', '001', '010', '100'],
    '\'': ['1', '1', '0', '0', '0', '0', '0'],
    '"': ['101', '101', '000', '000', '000', '000', '000'],
    '#': ['01010', '01010', '11111', '01010', '11111', '01010', '01010'],
    '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
    '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
    '*': ['00000', '10101', '01110', '11111', '01110', '10101', '00000'],
    '@': ['01110', '10001', '10111', '10101', '10111', '10000', '01110'],
    '€': ['00111', '01000', '11110', '01000', '11110', '01000', '00111'],
    '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
    '<': ['0001', '0010', '0100', '1000', '0100', '0010', '0001'],
    '>': ['1000', '0100', '0010', '0001', '0010', '0100', '1000'],
    '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
    // Lowercase: x-height 5, descenders (g j p q y) use two extra rows below.
    'a': ['00000', '00000', '01110', '00001', '01111', '10001', '01111'],
    'b': ['10000', '10000', '10110', '11001', '10001', '10001', '11110'],
    'c': ['00000', '00000', '01110', '10000', '10000', '10001', '01110'],
    'd': ['00001', '00001', '01101', '10011', '10001', '10001', '01111'],
    'e': ['00000', '00000', '01110', '10001', '11111', '10000', '01110'],
    'f': ['0011', '0100', '1110', '0100', '0100', '0100', '0100'],
    'g': ['00000', '00000', '01111', '10001', '10001', '10001', '01111', '00001', '01110'],
    'h': ['10000', '10000', '10110', '11001', '10001', '10001', '10001'],
    'i': ['010', '000', '110', '010', '010', '010', '111'],
    'j': ['0001', '0000', '0011', '0001', '0001', '0001', '0001', '1001', '0110'],
    'k': ['1000', '1000', '1001', '1010', '1100', '1010', '1001'],
    'l': ['110', '010', '010', '010', '010', '010', '111'],
    'm': ['00000', '00000', '11010', '10101', '10101', '10101', '10101'],
    'n': ['00000', '00000', '10110', '11001', '10001', '10001', '10001'],
    'o': ['00000', '00000', '01110', '10001', '10001', '10001', '01110'],
    'p': ['00000', '00000', '11110', '10001', '10001', '10001', '11110', '10000', '10000'],
    'q': ['00000', '00000', '01111', '10001', '10001', '10001', '01111', '00001', '00001'],
    'r': ['00000', '00000', '10110', '11001', '10000', '10000', '10000'],
    's': ['00000', '00000', '01111', '10000', '01110', '00001', '11110'],
    't': ['0100', '0100', '1110', '0100', '0100', '0101', '0010'],
    'u': ['00000', '00000', '10001', '10001', '10001', '10011', '01101'],
    'v': ['00000', '00000', '10001', '10001', '10001', '01010', '00100'],
    'w': ['00000', '00000', '10001', '10001', '10101', '10101', '01010'],
    'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
    'y': ['00000', '00000', '10001', '10001', '10001', '10001', '01111', '00001', '01110'],
    'z': ['00000', '00000', '11111', '00010', '00100', '01000', '11111'],
    'ä': ['01010', '00000', '01110', '00001', '01111', '10001', '01111'],
    'ö': ['01010', '00000', '01110', '10001', '10001', '10001', '01110'],
    'ü': ['01010', '00000', '10001', '10001', '10001', '10011', '01101'],
    'ß': ['01100', '10010', '10010', '10110', '10001', '10001', '10110'],
    '♥': ['0000000', '0110110', '1111111', '1111111', '0111110', '0011100', '0001000'],
    '★': ['0001000', '0001000', '1111111', '0111110', '0011100', '0110110', '1000001'],
  };
  const ALIASES = { '❤': '♥', '❤️': '♥', '♡': '♥', '☆': '★', '\u2013': '-', '\u2014': '-', '„': '"', '“': '"', '”': '"', '‚': '\'', '‘': '\'', '’': '\'', '`': '\'' };
  LT.FONT = FONT;
  LT.FONT_H = 7; // rows above the baseline
  LT.FONT_DESC = 2; // extra rows for descenders, only when a line needs them

  // Splits a string into user visible characters (emoji with modifiers stay whole).
  LT.chars = function (text) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment);
    }
    return Array.from(text);
  };

  // The glyph rows of one character in the pixel font, or null if it has none.
  LT.glyph = function (ch) {
    const c = ALIASES[ch] || ch;
    if (FONT[c]) return FONT[c];
    const up = c.toUpperCase();
    if (up.length === 1 && FONT[up]) return FONT[up];
    return null;
  };

  // A bitmap: w x h cells, on[] 0/1, col[] an optional colour per cell (emoji).
  LT.bitmap = function (w, h) {
    return { w: w, h: h, on: new Uint8Array(w * h), col: null };
  };

  // Text to a bitmap with the pixel font: 7 rows, or 9 when a letter of the
  // line hangs below the baseline (g j p q y). Characters without a glyph are asked from `fallback(ch, h)` (the browser renders them), which
  // returns a bitmap of height h or null (then a blank is used).
  LT.textBitmap = function (text, fallback) {
    let H = LT.FONT_H;
    for (const ch of LT.chars(text)) { const gl = LT.glyph(ch); if (gl && gl.length > H) { H = LT.FONT_H + LT.FONT_DESC; break; } }
    const parts = [];
    let w = 0;
    for (const ch of LT.chars(text)) {
      if (ch === '\n' || ch === '\r' || ch === '\t') { parts.push(null); w += 4; continue; }
      const gl = LT.glyph(ch);
      let bm = null;
      if (gl) {
        bm = LT.bitmap(gl[0].length, H);
        for (let y = 0; y < gl.length; y++) for (let x = 0; x < bm.w; x++) bm.on[y * bm.w + x] = gl[y][x] === '1' ? 1 : 0;
      } else if (fallback) {
        bm = fallback(ch, LT.FONT_H);
      }
      if (!bm) bm = LT.bitmap(3, H);
      parts.push(bm);
      w += bm.w + 1;
    }
    if (w > 0) w -= 1;
    const out = LT.bitmap(Math.max(w, 1), H);
    let x0 = 0;
    for (const p of parts) {
      if (!p) { x0 += 4; continue; }
      LT.blit(out, p, x0, 0);
      x0 += p.w + 1;
    }
    return out;
  };

  // Copies bitmap src into dst at (x0, y0), colours included.
  LT.blit = function (dst, src, x0, y0) {
    for (let y = 0; y < src.h; y++) {
      const dy = y0 + y;
      if (dy < 0 || dy >= dst.h) continue;
      for (let x = 0; x < src.w; x++) {
        const dx = x0 + x;
        if (dx < 0 || dx >= dst.w) continue;
        const v = src.on[y * src.w + x];
        if (!v) continue;
        dst.on[dy * dst.w + dx] = 1;
        if (src.col && src.col[y * src.w + x]) {
          if (!dst.col) dst.col = new Array(dst.w * dst.h).fill(null);
          dst.col[dy * dst.w + dx] = src.col[y * src.w + x];
        }
      }
    }
  };

  // Stacks bitmaps as lines, centred, with `gap` empty rows between them.
  LT.stack = function (lines, gap) {
    const w = Math.max(1, ...lines.map((l) => l.w));
    const h = lines.reduce((s, l) => s + l.h, 0) + gap * Math.max(0, lines.length - 1);
    const out = LT.bitmap(w, Math.max(1, h));
    let y = 0;
    for (const l of lines) {
      LT.blit(out, l, Math.floor((w - l.w) / 2), y);
      y += l.h + gap;
    }
    return out;
  };

  // Greedy word wrap. `measure(str)` gives the width of a string; words wider
  // than maxW are put on a line of their own (they are cut by the renderer).
  LT.wrap = function (text, maxW, measure) {
    const out = [];
    for (const para of String(text).split(/\r?\n/)) {
      const words = para.split(/\s+/).filter(Boolean);
      let line = '';
      for (const word of words) {
        const next = line ? line + ' ' + word : word;
        if (!line || measure(next) <= maxW) { line = next; continue; }
        out.push(line);
        line = word;
      }
      out.push(line);
    }
    while (out.length > 1 && out[out.length - 1] === '') out.pop();
    return out.length ? out : [''];
  };

  // Speed 1..10 to screen heights per second (gentle at 1, fast at 10).
  LT.speedFactor = function (speed) {
    const n = Number(speed);
    const s = Math.min(10, Math.max(1, Number.isFinite(n) ? n : 5));
    return 0.08 * Math.pow(1.45, s - 1);
  };

  // Position of a scrolling content: start just outside one edge, end just
  // outside the other, then start again. Returns the offset in px.
  LT.scrollPos = function (t, speedPx, viewLen, contentLen) {
    const path = viewLen + contentLen;
    if (path <= 0 || speedPx <= 0) return 0;
    const d = (t * speedPx) % path;
    return viewLen - d;
  };

  // ---------- clock ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // Time as text: "03:47" or "03:47:12", 12 h as "3:47 PM".
  LT.timeText = function (d, o) {
    let h = d.getHours();
    let suffix = '';
    if (o && o.h12) {
      suffix = h < 12 ? ' AM' : ' PM';
      h = h % 12 || 12;
    }
    let s = (o && o.h12 ? String(h) : pad(h)) + ':' + pad(d.getMinutes());
    if (o && o.seconds) s += ':' + pad(d.getSeconds());
    return s + suffix;
  };

  const DAYS = {
    de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  };
  const MONTHS = {
    de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  };

  // Date as text, long ("Sonntag, 13. Dezember 2026") or short ("SO 13.12.2026").
  LT.dateText = function (d, lang, o) {
    const L = lang === 'en' ? 'en' : 'de';
    const wd = !(o && o.weekday === false);
    const day = d.getDate(), mon = d.getMonth(), yr = d.getFullYear();
    if (o && o.short) {
      const w = wd ? DAYS[L][d.getDay()].slice(0, 2).toUpperCase() + ' ' : '';
      return L === 'en' ? w + pad(mon + 1) + '/' + pad(day) + '/' + yr : w + pad(day) + '.' + pad(mon + 1) + '.' + yr;
    }
    const w = wd ? DAYS[L][d.getDay()] + ', ' : '';
    return L === 'en' ? w + MONTHS.en[mon] + ' ' + day + ', ' + yr : w + day + '. ' + MONTHS.de[mon] + ' ' + yr;
  };

  const HOURS = {
    de: ['ZWÖLF', 'EINS', 'ZWEI', 'DREI', 'VIER', 'FÜNF', 'SECHS', 'SIEBEN', 'ACHT', 'NEUN', 'ZEHN', 'ELF', 'ZWÖLF'],
    en: ['TWELVE', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE'],
  };

  // Word clock: the time in words, rounded down to five minutes, as lines.
  LT.wordClock = function (d, lang) {
    const L = lang === 'en' ? 'en' : 'de';
    const m5 = Math.floor(d.getMinutes() / 5) * 5;
    const h = d.getHours() % 12;
    const next = (h + 1) % 12;
    const H = HOURS[L];
    if (L === 'de') {
      const hh = (x) => H[x];
      switch (m5) {
        case 0: return ['ES IST', (h === 1 ? 'EIN' : hh(h)) + ' UHR'];
        case 5: return ['ES IST', 'FÜNF NACH', hh(h)];
        case 10: return ['ES IST', 'ZEHN NACH', hh(h)];
        case 15: return ['ES IST', 'VIERTEL NACH', hh(h)];
        case 20: return ['ES IST', 'ZWANZIG NACH', hh(h)];
        case 25: return ['ES IST', 'FÜNF VOR HALB', hh(next)];
        case 30: return ['ES IST', 'HALB', hh(next)];
        case 35: return ['ES IST', 'FÜNF NACH HALB', hh(next)];
        case 40: return ['ES IST', 'ZWANZIG VOR', hh(next)];
        case 45: return ['ES IST', 'VIERTEL VOR', hh(next)];
        case 50: return ['ES IST', 'ZEHN VOR', hh(next)];
        default: return ['ES IST', 'FÜNF VOR', hh(next)];
      }
    }
    switch (m5) {
      case 0: return ['IT IS', H[h], 'O\'CLOCK'];
      case 5: return ['IT IS', 'FIVE PAST', H[h]];
      case 10: return ['IT IS', 'TEN PAST', H[h]];
      case 15: return ['IT IS', 'QUARTER PAST', H[h]];
      case 20: return ['IT IS', 'TWENTY PAST', H[h]];
      case 25: return ['IT IS', 'TWENTY FIVE PAST', H[h]];
      case 30: return ['IT IS', 'HALF PAST', H[h]];
      case 35: return ['IT IS', 'TWENTY FIVE TO', H[next]];
      case 40: return ['IT IS', 'TWENTY TO', H[next]];
      case 45: return ['IT IS', 'QUARTER TO', H[next]];
      case 50: return ['IT IS', 'TEN TO', H[next]];
      default: return ['IT IS', 'FIVE TO', H[next]];
    }
  };

  // Binary coded digits for the binary clock: [[bits of digit], ...].
  LT.bcd = function (d, seconds) {
    const parts = [d.getHours(), d.getMinutes()];
    if (seconds) parts.push(d.getSeconds());
    const out = [];
    for (const p of parts) {
      for (const digit of [Math.floor(p / 10), p % 10]) {
        out.push([8, 4, 2, 1].map((b) => (digit & b ? 1 : 0)));
      }
    }
    return out;
  };

  // ---------- night mode and burn-in protection ----------

  // Is the night mode active at date d? mode: 'off' | 'on' | 'auto'.
  // from/to as "HH:MM"; the window may run over midnight.
  LT.nightActive = function (mode, from, to, d) {
    if (mode === 'on') return true;
    if (mode !== 'auto') return false;
    const toMin = (s) => {
      const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
      return m ? Math.min(23, +m[1]) * 60 + Math.min(59, +m[2]) : null;
    };
    const a = toMin(from), b = toMin(to);
    if (a === null || b === null || a === b) return false;
    const now = d.getHours() * 60 + d.getMinutes();
    return a < b ? now >= a && now < b : now >= a || now < b;
  };

  // Amplitude of the slow movement in CSS px per strength.
  LT.SHIFT_PX = { off: 0, light: 4, normal: 10, strong: 22 };

  // Pixel shift: a slow, irregular path (two sines with periods that do not
  // repeat each other), never more than the amplitude from the centre.
  LT.pixelShift = function (tSec, strength) {
    const a = LT.SHIFT_PX[strength] !== undefined ? LT.SHIFT_PX[strength] : LT.SHIFT_PX.normal;
    if (!a) return { x: 0, y: 0 };
    const x = Math.sin((2 * Math.PI * tSec) / 97) * 0.7 + Math.sin((2 * Math.PI * tSec) / 41) * 0.3;
    const y = Math.sin((2 * Math.PI * tSec) / 131 + 1.3) * 0.7 + Math.cos((2 * Math.PI * tSec) / 59) * 0.3;
    return { x: x * a, y: y * a };
  };

  // Seconds between two jumps of a standing content (clock, static text).
  LT.JUMP_SECONDS = 180;

  // Place of a standing content in jump number n, as a fraction of the free
  // room (-1..1 on both axes). Deterministic, so tests can check it, and never
  // the same place twice in a row.
  LT.jumpSpot = function (n, strength) {
    if (strength === 'off' || n <= 0) return { x: 0, y: 0 };
    const r = (k) => {
      const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
      return (v - Math.floor(v)) * 2 - 1;
    };
    return { x: r(1), y: r(2) };
  };

  // A colour "#rrggbb" times a factor 0..1 (dimming against true black).
  LT.dim = function (hex, f) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    const n = parseInt(m[1], 16);
    const k = Math.max(0, Math.min(1, f));
    const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k));
    return '#' + c.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join('');
  };

  // Morse code of a text: a list of [on, duration in units].
  const MORSE = {
    A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--',
    N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
    Ä: '.-.-', Ö: '---.', Ü: '..--', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '-': '-....-',
  };
  LT.morse = function (text) {
    const seq = [];
    const words = String(text).toUpperCase().split(/\s+/).filter(Boolean);
    words.forEach((w, wi) => {
      const letters = Array.from(w).filter((c) => MORSE[c] || c === 'ß');
      letters.forEach((c, ci) => {
        const code = c === 'ß' ? '...--..' : MORSE[c];
        Array.from(code).forEach((s, si) => {
          seq.push({ on: true, u: s === '.' ? 1 : 3, ch: c });
          if (si < code.length - 1) seq.push({ on: false, u: 1, ch: c });
        });
        if (ci < letters.length - 1) seq.push({ on: false, u: 3, ch: '' });
      });
      seq.push({ on: false, u: wi < words.length - 1 ? 7 : 14, ch: '' });
    });
    return seq;
  };
})(typeof window !== 'undefined' ? window : globalThis);
