// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Logic tests without a browser: node --test tests/*.test.js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
require('../src/js/core.js');
require('../src/js/styles.js');
require('../src/js/styles2.js');
require('../src/js/i18n.js');
const LT = globalThis.LT;

test('every glyph has 7 rows (9 with a descender) of equal width and only 0 and 1', () => {
  for (const [ch, rows] of Object.entries(LT.FONT)) {
    assert.ok(rows.length === 7 || rows.length === 7 + LT.FONT_DESC, ch);
    for (const r of rows) {
      assert.equal(r.length, rows[0].length, ch);
      assert.match(r, /^[01]+$/, ch);
    }
  }
});

test('text to bitmap: widths, spacing, lower case and umlauts', () => {
  const bm = LT.textBitmap('HI');
  assert.equal(bm.h, 7);
  assert.equal(bm.w, 5 + 1 + 3);
  // Lower case has its own letters; descenders make the line 9 rows high.
  for (const ch of 'abcdefghijklmnopqrstuvwxyzäöüß') assert.ok(LT.glyph(ch), ch);
  assert.notDeepEqual(LT.glyph('a'), LT.glyph('A'));
  assert.equal(LT.textBitmap('hallo').h, 7);
  assert.equal(LT.textBitmap('Tag').h, 9);
  const tag = LT.textBitmap('Tag');
  assert.equal(tag.on[8 * tag.w + 13], 1); // the tail of the g
  assert.ok(LT.glyph('ä') && LT.glyph('ß') && LT.glyph('ẞ') && LT.glyph('❤'));
  assert.ok(LT.glyph('é') === LT.glyph('É') || LT.glyph('é') === null);
  // Unknown characters ask the fallback and never break.
  let asked = '';
  const b2 = LT.textBitmap('A😀', (ch, h) => { asked = ch; const x = LT.bitmap(7, h); x.on[0] = 1; return x; });
  assert.equal(asked, '😀');
  assert.equal(b2.w, 5 + 1 + 7);
  assert.equal(LT.textBitmap('A😀').w, 5 + 1 + 3);
});

test('stack and wrap', () => {
  const s = LT.stack([LT.textBitmap('A'), LT.textBitmap('BBB')], 2);
  assert.equal(s.h, 16);
  assert.equal(s.w, LT.textBitmap('BBB').w);
  const lines = LT.wrap('eins zwei drei vier', 10, (t) => t.length);
  assert.deepEqual(lines, ['eins zwei', 'drei vier']);
  assert.deepEqual(LT.wrap('a\nb', 100, (t) => t.length), ['a', 'b']);
  assert.deepEqual(LT.wrap('', 10, (t) => t.length), ['']);
});

test('speed is stepless and grows with the slider', () => {
  assert.ok(LT.speedFactor(5.5) > LT.speedFactor(5));
  assert.ok(LT.speedFactor(5.5) < LT.speedFactor(6));
  assert.equal(LT.speedFactor(0), LT.speedFactor(1));
  assert.equal(LT.speedFactor(99), LT.speedFactor(10));
});

test('scroll position runs from one edge to the other and starts again', () => {
  assert.equal(LT.scrollPos(0, 100, 800, 200), 800);
  assert.equal(LT.scrollPos(5, 100, 800, 200), 300);
  assert.equal(LT.scrollPos(10, 100, 800, 200), 800);
  // Smooth: a tiny time step gives a tiny move.
  assert.ok(Math.abs(LT.scrollPos(1.001, 100, 800, 200) - LT.scrollPos(1, 100, 800, 200)) < 0.2);
});

test('time and date texts', () => {
  const d = new Date(2026, 11, 13, 3, 7, 9);
  assert.equal(LT.timeText(d), '03:07');
  assert.equal(LT.timeText(d, { seconds: true }), '03:07:09');
  assert.equal(LT.timeText(new Date(2026, 0, 1, 15, 4, 0), { h12: true }), '3:04 PM');
  assert.equal(LT.timeText(new Date(2026, 0, 1, 0, 4, 0), { h12: true }), '12:04 AM');
  assert.equal(LT.dateText(d, 'de'), 'Sonntag, 13. Dezember 2026');
  assert.equal(LT.dateText(d, 'de', { weekday: false }), '13. Dezember 2026');
  assert.equal(LT.dateText(d, 'en'), 'Sunday, December 13, 2026');
  assert.equal(LT.dateText(d, 'de', { short: true }), 'SO 13.12.2026');
});

test('word clock in German and English', () => {
  const at = (h, m) => new Date(2026, 0, 1, h, m);
  assert.deepEqual(LT.wordClock(at(1, 0), 'de'), ['ES IST', 'EIN UHR']);
  assert.deepEqual(LT.wordClock(at(15, 17), 'de'), ['ES IST', 'VIERTEL NACH', 'DREI']);
  assert.deepEqual(LT.wordClock(at(15, 30), 'de'), ['ES IST', 'HALB', 'VIER']);
  assert.deepEqual(LT.wordClock(at(11, 58), 'de'), ['ES IST', 'FÜNF VOR', 'ZWÖLF']);
  assert.deepEqual(LT.wordClock(at(0, 45), 'en'), ['IT IS', 'QUARTER TO', 'ONE']);
  for (let m = 0; m < 60; m++) assert.ok(LT.wordClock(at(7, m), 'de').length >= 2);
});

test('binary digits', () => {
  assert.deepEqual(LT.bcd(new Date(2026, 0, 1, 9, 45, 0), false), [[0, 0, 0, 0], [1, 0, 0, 1], [0, 1, 0, 0], [0, 1, 0, 1]]);
  assert.equal(LT.bcd(new Date(), true).length, 6);
});

test('night mode window, also over midnight', () => {
  const at = (h, m) => new Date(2026, 0, 1, h, m);
  assert.equal(LT.nightActive('off', '22:00', '07:00', at(23, 0)), false);
  assert.equal(LT.nightActive('on', '22:00', '07:00', at(12, 0)), true);
  assert.equal(LT.nightActive('auto', '22:00', '07:00', at(23, 0)), true);
  assert.equal(LT.nightActive('auto', '22:00', '07:00', at(6, 59)), true);
  assert.equal(LT.nightActive('auto', '22:00', '07:00', at(7, 0)), false);
  assert.equal(LT.nightActive('auto', '01:00', '05:00', at(3, 0)), true);
  assert.equal(LT.nightActive('auto', 'x', '05:00', at(3, 0)), false);
});

test('pixel shift stays within its amplitude and moves slowly', () => {
  for (const s of ['light', 'normal', 'strong']) {
    const a = LT.SHIFT_PX[s];
    let prev = LT.pixelShift(0, s);
    for (let t = 0; t < 3600; t += 0.5) {
      const p = LT.pixelShift(t, s);
      assert.ok(Math.abs(p.x) <= a + 1e-9 && Math.abs(p.y) <= a + 1e-9, s + ' ' + t);
      assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 1.5, 'faster than 3 px per second at ' + t);
      prev = p;
    }
  }
  assert.deepEqual(LT.pixelShift(100, 'off'), { x: 0, y: 0 });
  // Over an hour it really goes places (not stuck at one pixel).
  const xs = [];
  for (let t = 0; t < 3600; t += 10) xs.push(LT.pixelShift(t, 'normal').x);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 10);
});

test('jumps land somewhere else every time and stay in range', () => {
  const seen = new Set();
  for (let n = 1; n < 50; n++) {
    const s = LT.jumpSpot(n, 'normal');
    assert.ok(Math.abs(s.x) <= 1 && Math.abs(s.y) <= 1);
    const prev = LT.jumpSpot(n - 1, 'normal');
    assert.notDeepEqual(s, prev);
    seen.add(s.x.toFixed(3));
  }
  assert.ok(seen.size > 40);
  assert.deepEqual(LT.jumpSpot(5, 'off'), { x: 0, y: 0 });
});

test('dimming against black', () => {
  assert.equal(LT.dim('#ff8000', 0.5), '#804000');
  assert.equal(LT.dim('#ffffff', 0), '#000000');
});

test('morse', () => {
  const seq = LT.morse('SOS');
  const on = seq.filter((s) => s.on).map((s) => s.u).join('');
  assert.equal(on, '111333111');
  assert.deepEqual(LT.morse(''), []);
});

test('styles: unique ids, every style has a label in both languages', () => {
  const ids = LT.STYLES.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.length >= 24);
  for (const s of LT.STYLES) {
    assert.ok(['matrix', 'font', 'special'].includes(s.kind), s.id);
    if (s.kind === 'font') assert.equal(typeof (s.draw || s.base), 'function', s.id);
    if (s.kind === 'special') assert.equal(typeof s.special, 'function', s.id);
    for (const l of ['de', 'en']) {
      assert.ok(LT.TEXTS[l]['s_' + s.id], l + ' s_' + s.id);
      assert.ok(LT.TEXTS[l]['g_' + s.group], l + ' g_' + s.group);
    }
  }
});

test('texts: both languages have the same keys, the page uses only known keys', () => {
  const de = Object.keys(LT.TEXTS.de).sort(), en = Object.keys(LT.TEXTS.en).sort();
  assert.deepEqual(de, en);
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-t[pa]?="([^"]+)"/g)) assert.ok(LT.TEXTS.de[m[1]] !== undefined, m[1]);
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'ui.js'), 'utf8');
  for (const m of ui.matchAll(/LT\.T\('([A-Za-z_]+)'[,)]/g)) assert.ok(LT.TEXTS.de[m[1]] !== undefined, m[1]);
  const clock = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'clock.js'), 'utf8');
  for (const m of clock.matchAll(/^\s+(?:D\.)?([a-z0-9]+): '#/gm)) assert.ok(LT.TEXTS.de['c_' + m[1]] !== undefined, 'c_' + m[1]);
});

test('every id the script asks for is in the page', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src', 'js', 'ui.js'), 'utf8');
  const ids = new Set([...ui.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]));
  assert.ok(ids.size > 20);
  for (const id of ids) {
    if (id.startsWith('tab-')) continue;
    assert.ok(html.includes('id="' + id + '"'), id);
  }
  for (const t of ['text', 'clock', 'settings']) assert.ok(html.includes('id="tab-' + t + '"'));
});

test('no inline styles or scripts in the page (strict CSP)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /\son[a-z]+="/);
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
  assert.doesNotMatch(html, /<style/);
});
