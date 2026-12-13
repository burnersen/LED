// LED Lauftext (https://github.com/burnersen/LED)
// Copyright (C) 2026 burnersen
// SPDX-License-Identifier: AGPL-3.0-only
//
// Texts of the user interface in German and English. LT.T(key) gives the
// text in the current language; elements with data-t="key" are filled by
// LT.applyTexts(). tests/core.test.js checks that both tables have the same keys.
(function (g) {
  'use strict';
  const LT = g.LT = g.LT || {};

  LT.TEXTS = {
    de: {
      appName: 'LED Lauftext', tabText: 'Lauftext', tabClock: 'Uhr', tabSettings: 'Einstellungen',
      text: 'Dein Text', textHint: 'Tippe deine Botschaft. Emojis gehen auch.', recent: 'Zuletzt',
      style: 'Stil', direction: 'Richtung', speed: 'Tempo', size: 'Größe', color: 'Farbe', background: 'Hintergrund',
      effects: 'Effekte', favorites: 'Favoriten', saveFav: 'Als Favorit speichern', noFavs: 'Noch keine Favoriten.',
      play: 'Abspielen', random: 'Zufall', remove: 'Entfernen',
      dirLeft: '← links', dirRight: '→ rechts', dirUp: '↑ hoch', dirDown: '↓ runter', dirStatic: 'Steht',
      colorAuto: 'Stilfarbe', colorRainbow: 'Regenbogen', colorPick: 'Eigene',
      bgAuto: 'Zum Stil', bgBlack: 'Schwarz', bgColor: 'Farbe', bgGradient: 'Verlauf', bgImage: 'Foto', bgStars: 'Sterne', bgPlasma: 'Plasma',
      bgPhoto: 'Foto wählen', bgPhotoNote: 'Das Foto bleibt nur auf diesem Gerät.',
      fxBlink: 'Blinken', fxWave: 'Welle', fxMirror: 'Spiegeln', fxSmooth: 'Weich gleiten', fxOffDots: 'Aus-LEDs zeigen', fxFine: 'Feine Pixelschrift',
      g_classic: 'Klassisch', g_show: 'Licht und Show', g_retro: 'Retro', g_modern: 'Modern', g_hand: 'Handgemacht', g_elements: 'Elemente', g_useful: 'Praktisch',
      s_led: 'LED Punkte', s_stadium: 'Stadion-Bande', s_bus: 'Bus-Anzeige', s_flipdot: 'Flipdot', s_bulbs: 'Kirmes', s_xmas: 'Lichterkette',
      s_rainbow: 'Regenbogen-Welle', s_arcade: '8-Bit Arcade', s_neon: 'Neon', s_terminal: 'Retro-Terminal', s_big: 'Riesenschrift', s_glitch: 'Glitch',
      s_chrome: 'Chrom', s_hologram: 'Hologramm', s_comic: 'Pop-Art Comic', s_chalk: 'Kreidetafel', s_script: 'Schreibschrift', s_fire: 'Feuer',
      s_ice: 'Eis', s_fan: 'Fanschild', s_flipboard: 'Flip-Board', s_warn: 'Warnblinker', s_kinetic: 'Kinetische Typo', s_morse: 'Morse-Licht',
      clockStyle: 'Uhrstil', c_led: 'LED', c_flip: 'Flip-Uhr', c_seg7: '7-Segment', c_nixie: 'Nixie-Röhren', c_neon: 'Neon', c_terminal: 'Terminal',
      c_minimal: 'Minimal', c_words: 'Wortuhr', c_binary: 'Binär', c_analog: 'Analog',
      show: 'Anzeige', seconds: 'Sekunden', date: 'Datum', weekday: 'Wochentag', h12: '12 Stunden (AM/PM)', ticker: 'Lauftext unter der Uhr', tickerPh: 'z. B. Gute Nacht',
      language: 'Sprache', langAuto: 'Wie das Handy', night: 'Nachtmodus', nightOff: 'Aus', nightOn: 'An', nightAuto: 'Nach Uhrzeit',
      nightFrom: 'Von', nightTo: 'Bis', nightBright: 'Nachthelligkeit', nightColor: 'Nachtfarbe', ncKeep: 'Wie eingestellt',
      ncRed: 'Rot', ncAmber: 'Bernstein', ncGreen: 'Grün', ncBlue: 'Blau', ncWhite: 'Weiß',
      nightNote: 'Nachts ist der Hintergrund echtes Schwarz (#000000): Auf OLED-Bildschirmen sind diese Pixel ganz aus. Keine grauen Flächen, keine Muster.',
      shift: 'Einbrennschutz (Mikroverschiebung)', shiftOff: 'Aus', shiftLight: 'Leicht', shiftNormal: 'Normal', shiftStrong: 'Stark',
      shiftNote: 'Der Inhalt wandert unmerklich ein paar Pixel, stehende Inhalte springen alle 3 Minuten an eine neue Stelle. Gilt für alle Anzeigen.',
      rotate: 'Hochkant gehalten', rotOff: 'Nicht drehen', rotCw: 'Gedreht anzeigen', rotCcw: 'Andersrum drehen',
      rotNote: 'Gedreht: Der Text läuft quer, auch wenn die Ausrichtungssperre an ist.',
      blackTest: 'Schwarz-Test', blackTestRun: 'Test starten', blackTestResult: '{p} % aller Pixel sind komplett aus. Restlicht neben der Schrift: {n} Pixel.',
      blackTestOk: 'Echtes Schwarz bestätigt.', blackTestBad: 'Achtung: Hier leuchtet etwas, das schwarz sein sollte.',
      install: 'Als App installieren', installIos: 'Tippe unten auf Teilen, dann „Zum Home-Bildschirm“. Danach startet die App im Vollbild ohne Safari-Leisten.',
      installBtn: 'App installieren', installDone: 'Läuft als App.',
      about: 'Über', version: 'Version {v}', offlineReady: 'Funktioniert auch offline.',
      tapToStop: 'Tippen zum Beenden', doubleTapToStop: 'Zweimal tippen zum Beenden', tapAgain: 'Nochmal tippen zum Beenden', stopWith: 'Beenden mit', stopDouble: 'Zweimal tippen', stopSingle: 'Einmal tippen', saved: 'Gespeichert.', storageFull: 'Das Foto ist zu groß zum Speichern. Es gilt nur bis zum Schließen.',
      updated: 'Neue Version geladen.',
      defaultText: 'HALLO WELT ♥', defaultTicker: 'GUTE NACHT',
    },
    en: {
      appName: 'LED Marquee', tabText: 'Text', tabClock: 'Clock', tabSettings: 'Settings',
      text: 'Your text', textHint: 'Type your message. Emojis work too.', recent: 'Recent',
      style: 'Style', direction: 'Direction', speed: 'Speed', size: 'Size', color: 'Colour', background: 'Background',
      effects: 'Effects', favorites: 'Favourites', saveFav: 'Save as favourite', noFavs: 'No favourites yet.',
      play: 'Play', random: 'Surprise me', remove: 'Remove',
      dirLeft: '← left', dirRight: '→ right', dirUp: '↑ up', dirDown: '↓ down', dirStatic: 'Still',
      colorAuto: 'Style colour', colorRainbow: 'Rainbow', colorPick: 'Custom',
      bgAuto: 'Match style', bgBlack: 'Black', bgColor: 'Colour', bgGradient: 'Gradient', bgImage: 'Photo', bgStars: 'Stars', bgPlasma: 'Plasma',
      bgPhoto: 'Choose photo', bgPhotoNote: 'The photo stays on this device only.',
      fxBlink: 'Blink', fxWave: 'Wave', fxMirror: 'Mirror', fxSmooth: 'Smooth glide', fxOffDots: 'Show unlit LEDs', fxFine: 'Fine pixel font',
      g_classic: 'Classic', g_show: 'Light and show', g_retro: 'Retro', g_modern: 'Modern', g_hand: 'Handmade', g_elements: 'Elements', g_useful: 'Useful',
      s_led: 'LED dots', s_stadium: 'Stadium board', s_bus: 'Bus sign', s_flipdot: 'Flip dots', s_bulbs: 'Fairground', s_xmas: 'Fairy lights',
      s_rainbow: 'Rainbow wave', s_arcade: '8-bit arcade', s_neon: 'Neon', s_terminal: 'Retro terminal', s_big: 'Giant text', s_glitch: 'Glitch',
      s_chrome: 'Chrome', s_hologram: 'Hologram', s_comic: 'Pop art comic', s_chalk: 'Chalkboard', s_script: 'Handwriting', s_fire: 'Fire',
      s_ice: 'Ice', s_fan: 'Fan sign', s_flipboard: 'Split-flap', s_warn: 'Hazard lights', s_kinetic: 'Kinetic type', s_morse: 'Morse light',
      clockStyle: 'Clock style', c_led: 'LED', c_flip: 'Flip clock', c_seg7: '7 segment', c_nixie: 'Nixie tubes', c_neon: 'Neon', c_terminal: 'Terminal',
      c_minimal: 'Minimal', c_words: 'Word clock', c_binary: 'Binary', c_analog: 'Analogue',
      show: 'Show', seconds: 'Seconds', date: 'Date', weekday: 'Weekday', h12: '12 hours (AM/PM)', ticker: 'Text under the clock', tickerPh: 'e.g. Good night',
      language: 'Language', langAuto: 'Like the phone', night: 'Night mode', nightOff: 'Off', nightOn: 'On', nightAuto: 'By time',
      nightFrom: 'From', nightTo: 'To', nightBright: 'Night brightness', nightColor: 'Night colour', ncKeep: 'As set',
      ncRed: 'Red', ncAmber: 'Amber', ncGreen: 'Green', ncBlue: 'Blue', ncWhite: 'White',
      nightNote: 'At night the background is true black (#000000): on OLED screens those pixels are fully off. No grey areas, no patterns.',
      shift: 'Burn-in protection (pixel shift)', shiftOff: 'Off', shiftLight: 'Light', shiftNormal: 'Normal', shiftStrong: 'Strong',
      shiftNote: 'The content moves a few pixels, too slowly to notice; standing content jumps to a new place every 3 minutes. Applies to everything shown.',
      rotate: 'When held upright', rotOff: 'Do not turn', rotCw: 'Show turned', rotCcw: 'Turn the other way',
      rotNote: 'Turned: the text runs sideways even with the rotation lock on.',
      blackTest: 'Black test', blackTestRun: 'Run test', blackTestResult: '{p} % of all pixels are fully off. Stray light next to the text: {n} pixels.',
      blackTestOk: 'True black confirmed.', blackTestBad: 'Careful: something is lit that should be black.',
      install: 'Install as app', installIos: 'Tap Share below, then “Add to Home Screen”. The app then starts full screen without Safari bars.',
      installBtn: 'Install app', installDone: 'Running as an app.',
      about: 'About', version: 'Version {v}', offlineReady: 'Works offline too.',
      tapToStop: 'Tap to stop', doubleTapToStop: 'Tap twice to stop', tapAgain: 'Tap again to stop', stopWith: 'Stop with', stopDouble: 'Two taps', stopSingle: 'One tap', saved: 'Saved.', storageFull: 'The photo is too large to keep. It only lasts until the app is closed.',
      updated: 'New version loaded.',
      defaultText: 'HELLO WORLD ♥', defaultTicker: 'GOOD NIGHT',
    },
  };

  LT.lang = 'de';
  LT.pickLang = function (setting, navLang) {
    if (setting === 'de' || setting === 'en') return setting;
    return /^de\b/i.test(navLang || '') ? 'de' : 'en';
  };
  LT.T = function (key, vars) {
    const tab = LT.TEXTS[LT.lang] || LT.TEXTS.de;
    let s = tab[key] !== undefined ? tab[key] : (LT.TEXTS.en[key] !== undefined ? LT.TEXTS.en[key] : key);
    if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
    return s;
  };
  LT.applyTexts = function (root) {
    root.querySelectorAll('[data-t]').forEach((el) => { el.textContent = LT.T(el.getAttribute('data-t')); });
    root.querySelectorAll('[data-tp]').forEach((el) => { el.setAttribute('placeholder', LT.T(el.getAttribute('data-tp'))); });
    root.querySelectorAll('[data-ta]').forEach((el) => { el.setAttribute('aria-label', LT.T(el.getAttribute('data-ta'))); });
  };
})(typeof window !== 'undefined' ? window : globalThis);
