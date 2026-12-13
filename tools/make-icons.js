// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Draws the app icons into assets/ (run once when the icon changes; the PNGs
// are committed). Needs Playwright with Chromium: node tools/make-icons.js
'use strict';
const path = require('path');
const { chromium } = require('playwright');

const page = `<!doctype html><canvas id=c></canvas><script>
function icon(size, maskable) {
  const c = document.getElementById('c'); c.width = size; c.height = size;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, size, size);
  // A heart on a dot matrix, 11 x 11, lit dots red with glow.
  const H = ['00000000000','00110001100','01111011110','11111111111','11111111111','11111111111','01111111110','00111111100','00011111000','00001110000','00000100000'];
  const area = maskable ? size * 0.62 : size * 0.8;
  const cell = area / 11, ox = (size - area) / 2, oy = (size - area) / 2 + cell * 0.3;
  for (let j = 0; j < 11; j++) for (let i = 0; i < 11; i++) {
    const on = H[j][i] === '1';
    x.beginPath(); x.arc(ox + i * cell + cell / 2, oy + j * cell + cell / 2, cell * 0.4, 0, 7);
    if (on) { x.shadowColor = '#ff3b30'; x.shadowBlur = cell * 0.6; x.fillStyle = '#ff4a3d'; } else { x.shadowBlur = 0; x.fillStyle = 'rgba(255,60,50,0.12)'; }
    x.fill();
  }
  return c.toDataURL('image/png');
}
</script>`;

(async () => {
  const fs = require('fs');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent(page);
  for (const [name, size, m] of [['icon180', 180, false], ['icon192', 192, false], ['icon512', 512, false], ['iconm512', 512, true]]) {
    const url = await p.evaluate(([s, mm]) => icon(s, mm), [size, m]);
    fs.writeFileSync(path.join(__dirname, '..', 'assets', name + '.png'), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
