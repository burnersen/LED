// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// The page: editor, live preview, favourites, settings, and the player.
// The player shows nothing but the canvas. A double tap anywhere stops it (or
// a single tap, if the user chose that); the first tap only shows "tap again".
// Escape, the back gesture and leaving full screen stop it too. A short grace
// time keeps the tap on "play" from counting.
// Settings live in localStorage only; nothing leaves the device.
(function (g) {
  'use strict';
  const LT = g.LT;
  const KEY = 'lauftext.v1';
  const KEY_BG = 'lauftext.bg';
  const GRACE_MS = 350;
  const DOUBLE_MS = 2000;

  const DEFAULTS = {
    mode: 'text', text: '', style: 'led', dir: 'left', speed: 5, size: 6, color: 'auto', pixelFont: 'classic',
    smooth: true, offDots: true, blink: false, wave: false, mirror: false,
    bg: 'auto', bgColor: '#101038', bgColor2: '#003b46', bgImage: '',
    clock: { style: 'led', seconds: false, date: true, weekday: true, h12: false, ticker: false, tickerText: '', color: 'auto', speed: 4 },
    night: { mode: 'off', from: '22:00', to: '07:00', brightness: 0.35, color: 'red' },
    shift: 'normal', rotate: 'off', lang: 'auto', stopTaps: 2, tapStart: true, caps: false, cfgVer: 2,
  };
  const SWATCHES = ['#ff3b30', '#ff9500', '#ffd21f', '#39ff6a', '#00e5ff', '#3d7bff', '#a259ff', '#ff4fd8', '#ffffff'];

  const $ = (id) => document.getElementById(id);
  let state = { cfg: null, favs: [], recent: [], tab: 'text' };
  let preview, player, playing = false, armed = false, playStart = 0, firstTap = 0, hintTimer = 0, raf = 0, prevRaf = 0, wakeLock = null, installEvt = null;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(def, v) {
    if (!v || typeof v !== 'object') return clone(def);
    const out = {};
    for (const k of Object.keys(def)) {
      if (def[k] && typeof def[k] === 'object') out[k] = merge(def[k], v[k]);
      else out[k] = v[k] !== undefined && typeof v[k] === typeof def[k] ? v[k] : def[k];
    }
    return out;
  }

  function load() {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { raw = null; }
    state.cfg = merge(DEFAULTS, raw && raw.cfg);
    // Version 1.0 turned the picture by default; now it follows how the phone is held.
    if (raw && raw.cfg && !raw.cfg.cfgVer) state.cfg.rotate = 'off';
    state.favs = Array.isArray(raw && raw.favs) ? raw.favs.slice(0, 50) : [];
    state.recent = Array.isArray(raw && raw.recent) ? raw.recent.filter((s) => typeof s === 'string').slice(0, 8) : [];
    try { state.cfg.bgImage = localStorage.getItem(KEY_BG) || ''; } catch (err) { state.cfg.bgImage = ''; }
    LT.lang = LT.pickLang(state.cfg.lang, navigator.language);
    if (!state.cfg.text) state.cfg.text = LT.T('defaultText');
    if (!state.cfg.clock.tickerText) state.cfg.clock.tickerText = LT.T('defaultTicker');
  }

  function save() {
    const c = clone(state.cfg);
    c.bgImage = '';
    try { localStorage.setItem(KEY, JSON.stringify({ cfg: c, favs: state.favs, recent: state.recent })); } catch (err) { /* full or private mode: keep working */ }
  }

  // The config the renderer gets: the clock uses its own colour and speed.
  function renderCfg(forPreview) {
    const c = clone(state.cfg);
    c.bgImage = state.cfg.bgImage;
    c.mode = state.tab === 'clock' ? 'clock' : (state.tab === 'settings' ? state.cfg.mode : 'text');
    if (c.mode === 'clock') { c.color = c.clock.color; c.speed = c.clock.speed; }
    c.lang = LT.lang;
    if (c.caps) {
      const up = (t) => String(t || '').replace(/ß/g, 'ẞ').toUpperCase();
      c.text = up(c.text);
      c.clock.tickerText = up(c.clock.tickerText);
    }
    if (forPreview) c.rotate = 'off';
    return c;
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 2200);
  }

  // ---------- building the controls ----------
  function chip(label, pressed, onClick, cls) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls || 'chip';
    b.textContent = label;
    b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
    b.addEventListener('click', onClick);
    return b;
  }

  function choiceRow(el, items, current, set) {
    el.textContent = '';
    for (const it of items) el.appendChild(chip(LT.T(it[1]), it[0] === current, () => { set(it[0]); changed(); }));
  }

  function toggleRow(el, items) {
    el.textContent = '';
    for (const it of items) {
      const lab = document.createElement('label');
      lab.className = 'toggle';
      const inp = document.createElement('input');
      inp.type = 'checkbox';
      inp.checked = !!it.get();
      inp.addEventListener('change', () => { it.set(inp.checked); changed(); });
      const span = document.createElement('span');
      span.textContent = LT.T(it.label);
      lab.appendChild(inp);
      lab.appendChild(span);
      el.appendChild(lab);
    }
  }

  function colorRow(el, current, set) {
    el.textContent = '';
    el.appendChild(chip(LT.T('colorAuto'), current === 'auto', () => { set('auto'); changed(); }));
    SWATCHES.forEach((c, i) => {
      const b = chip('', current === c, () => { set(c); changed(); }, 'sw c' + (i + 1));
      b.setAttribute('aria-label', c);
      el.appendChild(b);
    });
    const rb = chip('', current === 'rainbow', () => { set('rainbow'); changed(); }, 'sw rb');
    rb.setAttribute('aria-label', LT.T('colorRainbow'));
    el.appendChild(rb);
    const pick = document.createElement('input');
    pick.type = 'color';
    pick.value = /^#[0-9a-f]{6}$/i.test(current) ? current : '#ff3b30';
    pick.setAttribute('aria-label', LT.T('colorPick'));
    pick.addEventListener('input', () => { set(pick.value); changed(true); });
    pick.addEventListener('change', () => changed());
    el.appendChild(pick);
  }

  function build() {
    const c = state.cfg;
    LT.applyTexts(document);
    document.documentElement.lang = LT.lang;
    document.title = LT.T('appName');
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === state.tab ? 'true' : 'false'));
    ['text', 'clock', 'settings'].forEach((t) => { $('tab-' + t).hidden = state.tab !== t; });

    const ta = $('text');
    if (document.activeElement !== ta) ta.value = c.text;

    // Recent texts.
    const rec = $('recent');
    rec.textContent = '';
    state.recent.filter((s) => s !== c.text).slice(0, 6).forEach((s) => rec.appendChild(chip(s.length > 24 ? s.slice(0, 23) + '…' : s, false, () => { c.text = s; changed(); })));

    // Styles, grouped.
    const st = $('styles');
    st.textContent = '';
    const groups = [];
    LT.STYLES.forEach((s) => { if (groups.indexOf(s.group) < 0) groups.push(s.group); });
    for (const gname of groups) {
      const box = document.createElement('div');
      box.className = 'group';
      const h = document.createElement('h3');
      h.textContent = LT.T('g_' + gname);
      const row = document.createElement('div');
      row.className = 'chips';
      LT.STYLES.filter((s) => s.group === gname).forEach((s) => row.appendChild(chip(LT.T('s_' + s.id), c.style === s.id, () => { c.style = s.id; changed(); })));
      box.appendChild(h);
      box.appendChild(row);
      st.appendChild(box);
    }

    choiceRow($('dirs'), [['left', 'dirLeft'], ['right', 'dirRight'], ['up', 'dirUp'], ['down', 'dirDown'], ['static', 'dirStatic']], c.dir, (v) => { c.dir = v; });
    $('speed').value = c.speed;
    $('size').value = c.size;
    colorRow($('colors'), c.color, (v) => { c.color = v; });
    choiceRow($('bgs'), [['auto', 'bgAuto'], ['black', 'bgBlack'], ['color', 'bgColor'], ['gradient', 'bgGradient'], ['image', 'bgImage'], ['stars', 'bgStars'], ['plasma', 'bgPlasma']], c.bg, (v) => { c.bg = v; });
    $('bgColor').value = c.bgColor;
    $('bgColor2').value = c.bgColor2;
    $('bgColor').hidden = !(c.bg === 'color' || c.bg === 'gradient');
    $('bgColor2').hidden = c.bg !== 'gradient';
    $('bgFile').parentElement.hidden = c.bg !== 'image';
    $('bgNote').hidden = c.bg !== 'image';
    $('bgExtra').hidden = !(c.bg === 'color' || c.bg === 'gradient' || c.bg === 'image');

    toggleRow($('fx'), [
      { label: 'fxCaps', get: () => c.caps, set: (v) => { c.caps = v; } },
      { label: 'fxBlink', get: () => c.blink, set: (v) => { c.blink = v; } },
      { label: 'fxWave', get: () => c.wave, set: (v) => { c.wave = v; } },
      { label: 'fxMirror', get: () => c.mirror, set: (v) => { c.mirror = v; } },
      { label: 'fxSmooth', get: () => c.smooth, set: (v) => { c.smooth = v; } },
      { label: 'fxOffDots', get: () => c.offDots, set: (v) => { c.offDots = v; } },
      { label: 'fxFine', get: () => c.pixelFont === 'fine', set: (v) => { c.pixelFont = v ? 'fine' : 'classic'; } },
    ]);

    // Favourites.
    const fv = $('favs');
    fv.textContent = '';
    if (!state.favs.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = LT.T('noFavs');
      fv.appendChild(p);
    }
    state.favs.forEach((f, i) => {
      const row = document.createElement('div');
      row.className = 'fav';
      const l = document.createElement('button');
      l.type = 'button';
      l.className = 'load';
      l.textContent = f.cfg.text + '  ·  ' + LT.T('s_' + f.cfg.style);
      l.addEventListener('click', () => {
        const keepImg = state.cfg.bgImage;
        state.cfg = merge(DEFAULTS, Object.assign({}, state.cfg, f.cfg, { clock: state.cfg.clock, night: state.cfg.night, lang: state.cfg.lang, shift: state.cfg.shift, rotate: state.cfg.rotate, tapStart: state.cfg.tapStart, stopTaps: state.cfg.stopTaps, cfgVer: 2 }));
        state.cfg.bgImage = keepImg;
        changed();
      });
      const d = document.createElement('button');
      d.type = 'button';
      d.className = 'del';
      d.textContent = '×';
      d.setAttribute('aria-label', LT.T('remove'));
      d.addEventListener('click', () => { state.favs.splice(i, 1); changed(); });
      row.appendChild(l);
      row.appendChild(d);
      fv.appendChild(row);
    });

    // Clock tab.
    const cl = c.clock;
    const cs = $('clockStyles');
    cs.textContent = '';
    for (const gname of ['digital', 'analog', 'special']) {
      const box = document.createElement('div');
      box.className = 'group';
      const h = document.createElement('h3');
      h.textContent = LT.T('cg_' + gname);
      const row = document.createElement('div');
      row.className = 'chips';
      LT.CLOCK_STYLES.filter((id) => (LT.CLOCK_GROUP[id] || 'special') === gname).forEach((id) => row.appendChild(chip(LT.T('c_' + id), cl.style === id, () => { cl.style = id; changed(); })));
      box.appendChild(h);
      box.appendChild(row);
      cs.appendChild(box);
    }
    toggleRow($('clockOpts'), [
      { label: 'seconds', get: () => cl.seconds, set: (v) => { cl.seconds = v; } },
      { label: 'date', get: () => cl.date, set: (v) => { cl.date = v; } },
      { label: 'weekday', get: () => cl.weekday, set: (v) => { cl.weekday = v; } },
      { label: 'h12', get: () => cl.h12, set: (v) => { cl.h12 = v; } },
      { label: 'ticker', get: () => cl.ticker, set: (v) => { cl.ticker = v; } },
    ]);
    if (document.activeElement !== $('tickerText')) $('tickerText').value = cl.tickerText;
    $('tickerText').parentElement.hidden = !cl.ticker;
    colorRow($('clockColors'), cl.color, (v) => { cl.color = v; });
    $('clockSpeed').value = cl.speed;

    // Settings tab.
    const n = c.night;
    choiceRow($('nightModes'), [['off', 'nightOff'], ['on', 'nightOn'], ['auto', 'nightAuto']], n.mode, (v) => { n.mode = v; });
    $('nightFrom').value = n.from;
    $('nightTo').value = n.to;
    $('nightFrom').parentElement.parentElement.hidden = n.mode !== 'auto';
    $('nightBright').value = Math.round(n.brightness * 100);
    choiceRow($('nightColors'), [['red', 'ncRed'], ['amber', 'ncAmber'], ['green', 'ncGreen'], ['blue', 'ncBlue'], ['white', 'ncWhite'], ['keep', 'ncKeep']], n.color, (v) => { n.color = v; });
    choiceRow($('shifts'), [['off', 'shiftOff'], ['light', 'shiftLight'], ['normal', 'shiftNormal'], ['strong', 'shiftStrong']], c.shift, (v) => { c.shift = v; });
    choiceRow($('stopTaps'), [[2, 'stopDouble'], [1, 'stopSingle']], c.stopTaps, (v) => { c.stopTaps = v; });
    choiceRow($('tapStarts'), [[true, 'tapStartOn'], [false, 'tapStartOff']], c.tapStart, (v) => { c.tapStart = v; });
    choiceRow($('rotates'), [['off', 'rotOff'], ['cw', 'rotCw'], ['ccw', 'rotCcw']], c.rotate, (v) => { c.rotate = v; });
    choiceRow($('langs'), [['auto', 'langAuto'], ['de', 'Deutsch'], ['en', 'English']], c.lang, (v) => {
      const before = LT.T('defaultText');
      c.lang = v;
      LT.lang = LT.pickLang(v, navigator.language);
      if (c.text === before) c.text = LT.T('defaultText');
    });
    $('version').textContent = LT.T('version', { v: document.body.dataset.version || 'dev' });
    const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    $('installText').textContent = standalone ? LT.T('installDone') : (ios ? LT.T('installIos') : '');
    $('installBtn').hidden = standalone || !installEvt;
  }

  function changed(light) {
    save();
    if (!light) build();
    preview.setConfig(renderCfg(true));
  }

  // ---------- preview ----------
  function sizePreview() {
    const cv = $('preview');
    const r = cv.getBoundingClientRect();
    preview.resize(r.width, r.height, window.devicePixelRatio || 1);
  }
  function previewLoop(now) {
    prevRaf = requestAnimationFrame(previewLoop);
    if (playing || document.hidden) return;
    preview.frame(now);
  }

  // ---------- player ----------
  function sizeStage() {
    const st = $('stage');
    const r = st.getBoundingClientRect();
    const w = Math.max(r.width, 1), h = Math.max(r.height, 1);
    player.resize(w, h, window.devicePixelRatio || 1);
  }

  // The screen must stay on while playing (a clock may run all night). The
  // lock is lost when the page is hidden or the system takes it back, so it
  // is asked for again on return, on every tap and every 20 seconds.
  async function lockWake() {
    if (!playing) return;
    try {
      if ('wakeLock' in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; if (playing && !document.hidden) setTimeout(lockWake, 1000); });
      }
    } catch (err) { wakeLock = null; } // not allowed here: the screen may sleep, nothing else breaks
  }
  setInterval(() => { if (playing && !wakeLock && !document.hidden) lockWake(); }, 20000);

  // Play: the stage opens. With "start with a tap" it stays black until the
  // first tap, so the phone can be held up first; the next taps stop it.
  function play() {
    if (playing) return;
    playing = true;
    playStart = performance.now();
    const st = $('stage');
    st.hidden = false;
    document.documentElement.classList.add('playing');
    const c = renderCfg(false);
    c.shiftSeed = Math.random() * 1000;
    player.setConfig(c);
    sizeStage();
    firstTap = 0;
    history.pushState({ playing: true }, '');
    const el = document.documentElement;
    const fs = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fs) {
      try {
        const p = fs.call(el, { navigationUI: 'hide' });
        if (p && p.catch) p.catch(() => {});
      } catch (err) { /* no full screen API (iPhone): the home screen app is full screen already */ }
    }
    lockWake();
    if (state.tab === 'text') {
      const t = state.cfg.text.trim();
      if (t) { state.recent = [t].concat(state.recent.filter((s) => s !== t)).slice(0, 8); save(); }
    }
    armed = !!state.cfg.tapStart;
    if (armed) {
      player.clear();
      showHint('tapToStart', 0);
      return;
    }
    run();
  }

  function run() {
    armed = false;
    player.restart(performance.now());
    showHint(state.cfg.stopTaps === 1 ? 'tapToStop' : 'doubleTapToStop', 1800);
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      player.frame(now);
    };
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function stop(fromHistory) {
    if (!playing) return;
    playing = false;
    armed = false;
    cancelAnimationFrame(raf);
    $('stage').hidden = true;
    document.documentElement.classList.remove('playing');
    const fe = document.fullscreenElement || document.webkitFullscreenElement;
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (fe && exit) { try { const p = exit.call(document); if (p && p.catch) p.catch(() => {}); } catch (err) { /* ignore */ } }
    if (wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
    if (!fromHistory && history.state && history.state.playing) history.back();
    build();
  }

  function showHint(key, ms) {
    const hint = $('stopHint');
    hint.textContent = LT.T(key);
    hint.classList.remove('gone');
    clearTimeout(hintTimer);
    if (ms) hintTimer = setTimeout(() => hint.classList.add('gone'), ms); // 0: stays
  }

  function stopByUser(ev) {
    if (!playing) return;
    const now = performance.now();
    if (now - playStart < GRACE_MS) return;
    if (ev && ev.cancelable) ev.preventDefault();
    if (ev && ev.type === 'keydown') { stop(false); return; }
    // touchstart, pointerdown and mousedown of one tap come close together:
    // count them as one.
    if (now - lastTapEvt < 80) return;
    lastTapEvt = now;
    if (armed) { lockWake(); run(); return; }
    if (state.cfg.stopTaps === 1 || (firstTap && now - firstTap < DOUBLE_MS)) { stop(false); return; }
    firstTap = now;
    showHint('tapAgain', DOUBLE_MS);
  }
  let lastTapEvt = 0;

  // ---------- random ----------
  function surprise() {
    const c = state.cfg;
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    if (state.tab === 'clock') {
      c.clock.style = pick(LT.CLOCK_STYLES);
      c.clock.color = Math.random() < 0.5 ? 'auto' : pick(SWATCHES);
    } else {
      c.style = pick(LT.STYLES).id;
      c.color = Math.random() < 0.5 ? 'auto' : pick(SWATCHES.concat(['rainbow']));
      c.bg = Math.random() < 0.6 ? 'auto' : pick(['black', 'stars', 'plasma', 'gradient']);
      c.dir = Math.random() < 0.7 ? 'left' : pick(['right', 'up', 'down', 'static']);
      c.wave = Math.random() < 0.2;
    }
    changed();
  }

  // ---------- black test ----------
  // Draws one night frame off screen and counts pixels that are exactly 0,0,0.
  // "Stray light" = lit pixels outside the text's box (plus its glow margin).
  function blackTest() {
    const w = 480, h = 220;
    const cv = LT.makeCanvas(w, h);
    const r = new LT.Renderer(cv, { preview: true });
    r.resize(w, h, 1);
    const c = renderCfg(true);
    c.night = Object.assign({}, c.night, { mode: 'on' });
    r.setConfig(c);
    r.restart(0);
    r.frame(1500);
    const d = cv.getContext('2d').getImageData(0, 0, w, h).data;
    let off = 0, minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const m = Math.max(d[i], d[i + 1], d[i + 2]);
      if (m === 0) { off++; continue; }
      if (m > 40) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    }
    const mx = 0.08 * w, my = 0.1 * h;
    let stray = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (maxX >= 0 && x >= minX - mx && x <= maxX + mx && y >= minY - my && y <= maxY + my) continue;
      const i = (y * w + x) * 4;
      if (d[i] || d[i + 1] || d[i + 2]) stray++;
    }
    const pct = ((off / (w * h)) * 100).toFixed(1).replace('.', LT.lang === 'de' ? ',' : '.');
    $('blackResult').textContent = LT.T('blackTestResult', { p: pct, n: stray }) + ' ' + LT.T(stray === 0 ? 'blackTestOk' : 'blackTestBad');
    return { offPct: off / (w * h), stray: stray };
  }
  LT.blackTest = blackTest;

  // ---------- photo background ----------
  function readPhoto(file) {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const cv = LT.makeCanvas(img.width * k, img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      const data = cv.toDataURL('image/jpeg', 0.82);
      state.cfg.bgImage = data;
      state.cfg.bg = 'image';
      try { localStorage.setItem(KEY_BG, data); toast(LT.T('saved')); } catch (err) { toast(LT.T('storageFull')); }
      changed();
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  // ---------- updates and offline ----------
  // The service worker answers from its cache when there is no network, so the
  // app starts offline without any error. Every start asks the server for a
  // newer version; a new worker takes over and the page reloads once (never
  // while something is playing).
  function registerWorker() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      const go = () => { if (playing) { setTimeout(go, 5000); return; } reloading = true; location.reload(); };
      go();
    });
    navigator.serviceWorker.register('./?a=sw', { scope: './', updateViaCache: 'none' })
      .then((reg) => { reg.update().catch(() => {}); })
      .catch(() => { /* offline or not allowed: the page still works */ });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && navigator.serviceWorker.getRegistration) {
        navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update().catch(() => {})).catch(() => {});
      }
    });
  }

  // ---------- start ----------
  function start() {
    load();
    preview = new LT.Renderer($('preview'), { preview: true });
    player = new LT.Renderer($('screen'), { preview: false });
    build();
    preview.setConfig(renderCfg(true));
    sizePreview();
    prevRaf = requestAnimationFrame(previewLoop);

    document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
      state.tab = b.dataset.tab;
      if (state.tab !== 'settings') state.cfg.mode = state.tab === 'clock' ? 'clock' : 'text';
      changed();
      requestAnimationFrame(sizePreview);
    }));
    $('text').addEventListener('input', () => { state.cfg.text = $('text').value; changed(true); });
    $('text').addEventListener('change', () => changed());
    $('speed').addEventListener('input', () => { state.cfg.speed = +$('speed').value; changed(true); });
    $('size').addEventListener('input', () => { state.cfg.size = +$('size').value; changed(true); });
    $('clockSpeed').addEventListener('input', () => { state.cfg.clock.speed = +$('clockSpeed').value; changed(true); });
    $('bgColor').addEventListener('input', () => { state.cfg.bgColor = $('bgColor').value; changed(true); });
    $('bgColor2').addEventListener('input', () => { state.cfg.bgColor2 = $('bgColor2').value; changed(true); });
    $('bgFile').addEventListener('change', () => { const f = $('bgFile').files[0]; if (f) readPhoto(f); });
    $('tickerText').addEventListener('input', () => { state.cfg.clock.tickerText = $('tickerText').value; changed(true); });
    $('nightFrom').addEventListener('change', () => { state.cfg.night.from = $('nightFrom').value || '22:00'; changed(); });
    $('nightTo').addEventListener('change', () => { state.cfg.night.to = $('nightTo').value || '07:00'; changed(); });
    $('nightBright').addEventListener('input', () => { state.cfg.night.brightness = (+$('nightBright').value) / 100; changed(true); });
    $('saveFav').addEventListener('click', () => {
      const c = clone(state.cfg);
      delete c.bgImage; delete c.clock; delete c.night; delete c.lang; delete c.shift; delete c.rotate; delete c.tapStart; delete c.stopTaps; delete c.cfgVer;
      state.favs.unshift({ cfg: c });
      state.favs = state.favs.slice(0, 50);
      toast(LT.T('saved'));
      changed();
    });
    $('random').addEventListener('click', surprise);
    $('play').addEventListener('click', play);
    $('blackTest').addEventListener('click', blackTest);
    $('installBtn').addEventListener('click', () => {
      if (!installEvt) return;
      installEvt.prompt();
      installEvt.userChoice.finally(() => { installEvt = null; build(); });
    });
    window.addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); installEvt = ev; build(); });

    // Stopping: every way in, none hidden.
    const stage = $('stage');
    stage.addEventListener('pointerdown', stopByUser);
    stage.addEventListener('touchstart', stopByUser, { passive: false });
    stage.addEventListener('mousedown', stopByUser);
    window.addEventListener('keydown', (ev) => { if (playing) stopByUser(ev); });
    window.addEventListener('popstate', () => stop(true));
    document.addEventListener('fullscreenchange', () => { if (playing && !document.fullscreenElement && performance.now() - playStart > 1500) stop(false); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && playing) lockWake(); });

    // No zoom, anywhere: pinch (Safari gesture events, two finger moves) and
    // double tap (touch-action in the style). Text fields use 16 px or more,
    // so iOS does not zoom in when they get the focus.
    const noZoom = (ev) => { if (ev.cancelable) ev.preventDefault(); };
    document.addEventListener('gesturestart', noZoom, { passive: false });
    document.addEventListener('gesturechange', noZoom, { passive: false });
    document.addEventListener('touchmove', (ev) => { if (ev.touches && ev.touches.length > 1) noZoom(ev); }, { passive: false });
    let lastTouchEnd = 0;
    document.addEventListener('touchend', (ev) => {
      const now = Date.now();
      if (now - lastTouchEnd < 300 && !playing && ev.target && !/^(INPUT|TEXTAREA|BUTTON|LABEL)$/.test(ev.target.tagName)) noZoom(ev);
      lastTouchEnd = now;
    }, { passive: false });

    const onResize = () => { sizePreview(); if (playing) sizeStage(); };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);

    registerWorker();
  }

  LT.app = { start, play, stop, state: () => state, renderCfg, status: () => ({ playing: playing, armed: armed, rotated: !!(player && player.cfg && player.cfg.rotate && player.cfg.rotate !== 'off' && player.cssH > player.cssW) }) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);
