// The logic of the typing practice: which keys come in which order, which finger presses what, how a block of text is made,
// and how speed, accuracy and streaks are worked out. No screen in here, so it can be tested on its own.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PracticeCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  // Keys are named by their place on the keyboard (KeyF is the key at that place on any layout), so every layout works.
  const LEVELS = [
    ['KeyF', 'KeyJ'], ['KeyD', 'KeyK'], ['KeyS', 'KeyL'], ['KeyA', 'Semicolon'], ['KeyG', 'KeyH'], ['KeyE', 'KeyI'], ['KeyR', 'KeyU'], ['KeyT', 'KeyY'],
    ['KeyW', 'KeyO'], ['KeyQ', 'KeyP'], ['KeyV', 'KeyM'], ['KeyC', 'Comma'], ['KeyB', 'KeyN'], ['KeyX', 'Period'], ['KeyZ', 'Slash'],
  ];
  const KEY_LEVELS = LEVELS.length;
  const CAPS_LEVEL = KEY_LEVELS + 1, DIGITS_LEVEL = KEY_LEVELS + 2, MAX_LEVEL = DIGITS_LEVEL;
  const FINGER_NAMES = ['left pinky', 'left ring finger', 'left middle finger', 'left index finger', 'right index finger', 'right middle finger', 'right ring finger', 'right pinky', 'thumb'];
  const FINGER_CODES = [
    ['Backquote', 'Digit1', 'KeyQ', 'KeyA', 'KeyZ', 'Tab', 'CapsLock', 'ShiftLeft', 'IntlBackslash'],
    ['Digit2', 'KeyW', 'KeyS', 'KeyX'],
    ['Digit3', 'KeyE', 'KeyD', 'KeyC'],
    ['Digit4', 'Digit5', 'KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyV', 'KeyB'],
    ['Digit6', 'Digit7', 'KeyY', 'KeyU', 'KeyH', 'KeyJ', 'KeyN', 'KeyM'],
    ['Digit8', 'KeyI', 'KeyK', 'Comma'],
    ['Digit9', 'KeyO', 'KeyL', 'Period'],
    ['Digit0', 'Minus', 'Equal', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash', 'Semicolon', 'Quote', 'Slash', 'Enter', 'Backspace', 'ShiftRight'],
    ['Space'],
  ];
  const FINGER_OF = {};
  FINGER_CODES.forEach((list, i) => list.forEach((c) => { FINGER_OF[c] = i; }));
  const fingerOf = (code) => (code in FINGER_OF ? FINGER_OF[code] : -1);
  // the shift key pressed by the other hand
  const shiftFor = (code) => (fingerOf(code) <= 3 ? 'ShiftRight' : 'ShiftLeft');
  const DIGIT_CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'];

  // the layout most people start from, used when the real one cannot be read
  const QWERTY = new Map(Object.entries({
    KeyQ: 'q', KeyW: 'w', KeyE: 'e', KeyR: 'r', KeyT: 't', KeyY: 'y', KeyU: 'u', KeyI: 'i', KeyO: 'o', KeyP: 'p',
    KeyA: 'a', KeyS: 's', KeyD: 'd', KeyF: 'f', KeyG: 'g', KeyH: 'h', KeyJ: 'j', KeyK: 'k', KeyL: 'l', Semicolon: ';',
    KeyZ: 'z', KeyX: 'x', KeyC: 'c', KeyV: 'v', KeyB: 'b', KeyN: 'n', KeyM: 'm', Comma: ',', Period: '.', Slash: '/',
    Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5', Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0',
    Quote: "'", Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backquote: '`', Backslash: '\\',
  }));
  // marks that need Shift, on the US layout only (other layouts put them elsewhere)
  const US_SHIFTED = { '"': 'Quote', '(': 'Digit9', ')': 'Digit0', ':': 'Semicolon', '!': 'Digit1', '?': 'Slash', '_': 'Minus', '+': 'Equal' };

  const level = (n) => Math.min(MAX_LEVEL, Math.max(1, Math.floor(+n) || 1));
  // the keys learned up to this level
  function activeCodes(lv) {
    lv = level(lv);
    const out = [];
    for (let i = 0; i < Math.min(lv, KEY_LEVELS); i++) out.push(...LEVELS[i]);
    return out;
  }
  const newCodes = (lv) => (level(lv) <= KEY_LEVELS ? LEVELS[level(lv) - 1].slice() : []);
  const charsFor = (codes, map) => codes.map((c) => map.get(c)).filter((ch) => ch && ch.length === 1);

  // a small seeded random generator, so tests can repeat a result
  function rng(seed) {
    let s = (seed >>> 0) || 0x9e3779b9;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  function pick(list, weights, rand) {
    let total = 0;
    for (let i = 0; i < list.length; i++) total += weights[i];
    let r = rand() * total;
    for (let i = 0; i < list.length; i++) { r -= weights[i]; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  // how much more often a key shows up: keys you miss, and the newest keys
  function weightsFor(chars, o) {
    const fresh = new Set(o.fresh || []);
    return chars.map((ch) => {
      let w = 1;
      if (fresh.has(ch)) w *= o.freshBoost || 4;
      const st = o.keys && o.keys[ch];
      if (st && st[0] >= 6) w *= 1 + 4 * Math.min(1, st[1] / st[0]);
      return w;
    });
  }
  function drillText(o) {
    const rand = o.rand || Math.random;
    const chars = o.chars;
    if (!chars.length) return '';
    const w = weightsFor(chars, o);
    const target = o.length || 90;
    const words = [];
    let len = 0;
    while (len < target) {
      const n = chars.length === 1 ? 3 : 2 + Math.floor(rand() * 4);
      let t = '';
      for (let i = 0; i < n; i++) {
        let ch = pick(chars, w, rand);
        if (t.length >= 2 && t[t.length - 1] === ch && t[t.length - 2] === ch) ch = pick(chars, w, rand); // no long runs of one key
        t += ch;
      }
      words.push(t); len += t.length + 1;
    }
    return words.join(' ');
  }
  function wordsText(o) {
    const rand = o.rand || Math.random;
    const set = new Set(o.chars.map((c) => c.toLowerCase()));
    const fresh = new Set((o.fresh || []).map((c) => c.toLowerCase()));
    const cands = o.words.filter((w) => w.length >= 2 && w.length <= 9 && [...w].every((ch) => set.has(ch)));
    if (cands.length < 12) return null;
    const wt = cands.map((w) => ([...w].some((ch) => fresh.has(ch)) ? 3 : 1));
    const target = o.length || 90;
    const out = [];
    let len = 0, prev = '';
    while (len < target) {
      let w = pick(cands, wt, rand);
      if (w === prev) w = pick(cands, wt, rand);
      prev = w;
      if (o.caps && rand() < 0.3) w = w[0].toUpperCase() + w.slice(1);
      out.push(w); len += w.length + 1;
    }
    return out.join(' ');
  }
  // one block of text to type. kind: 'new' (the newest keys most), 'mix' (all learned keys), 'words' (real words when there are enough)
  function makeBlock(o) {
    const lv = level(o.level);
    const map = o.map || QWERTY;
    const chars = charsFor(activeCodes(lv), map);
    const fresh = charsFor(newCodes(lv), map);
    const base = { chars, fresh, keys: o.keys, rand: o.rand, length: o.length || 90, freshBoost: o.kind === 'new' ? 6 : 2 };
    let text = null;
    if (o.kind === 'words') text = wordsText({ chars, fresh, words: o.words || [], rand: o.rand, length: base.length, caps: lv >= CAPS_LEVEL });
    if (text == null) text = drillText(base);
    if (lv >= DIGITS_LEVEL && (o.rand || Math.random)() < 0.9) {
      const rand = o.rand || Math.random, dg = charsFor(DIGIT_CODES, map).length ? charsFor(DIGIT_CODES, map) : '1234567890'.split('');
      const nums = [];
      for (let i = 0; i < 4; i++) { let n = ''; const k = 2 + Math.floor(rand() * 4); for (let j = 0; j < k; j++) n += dg[Math.floor(rand() * dg.length)]; nums.push(n); }
      const ws = text.split(' ');
      nums.forEach((n, i) => ws.splice(Math.min(ws.length, 1 + i * Math.max(1, Math.floor(ws.length / 4))), 0, n));
      text = ws.join(' ');
    }
    return text.trim();
  }

  // classic exercises
  const CLASSICS = [
    { id: 'alphabet', name: 'The alphabet', text: 'abcdefghijklmnopqrstuvwxyz abcdefghijklmnopqrstuvwxyz' },
    { id: 'fox', name: 'The quick brown fox', text: 'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs.' },
    { id: 'sphinx', name: 'Sphinx of black quartz', text: 'Sphinx of black quartz, judge my vow. How vexingly quick daft zebras jump!' },
    { id: 'ishmael', name: 'Call me Ishmael', text: 'Call me Ishmael. Some years ago, never mind how long precisely, having little or no money in my purse, I thought I would sail about a little.' },
    { id: 'tale', name: 'A Tale of Two Cities', text: 'It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness.' },
    { id: 'pride', name: 'Pride and Prejudice', text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.' },
  ];

  // text from the person's own writing: whole sentences, with the marks a keyboard cannot easily make turned into plain ones
  function plainForTyping(s) {
    return String(s).replace(/[‘’‛]/g, "'").replace(/[“”„]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/…/g, '...').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
  }
  function ownBlocks(text, o) {
    o = o || {};
    const min = o.min || 40, max = o.max || 180;
    const ok = o.allowed || /^[\p{L}\p{N} .,;:'"!?()\-¿¡]+$/u;
    const sentences = plainForTyping(text).split(/(?<=[.!?])\s+/).filter(Boolean);
    const out = [];
    let cur = '';
    for (const s of sentences) {
      if (!ok.test(s) || s.length > max) { if (cur.length >= min) out.push(cur); cur = ''; continue; }
      if ((cur + ' ' + s).trim().length > max) { if (cur.length >= min) out.push(cur); cur = s; } else cur = (cur + ' ' + s).trim();
      if (cur.length >= min * 1.6) { out.push(cur); cur = ''; }
    }
    if (cur.length >= min) out.push(cur);
    return out;
  }

  // speed and accuracy
  const wpm = (chars, ms) => (ms > 0 ? Math.round((chars / 5) / (ms / 60000) * 10) / 10 : 0);
  const accuracy = (typed, errors) => (typed + errors > 0 ? typed / (typed + errors) : 1);
  // time between two key presses counts only up to this long, so a pause does not count as practice
  const IDLE_CAP_MS = 2000;
  const dayKey = (d) => { d = d || new Date(); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
  // days in a row that the goal was met; a day that is not over yet does not break the run
  function streak(log, goalSec, today) {
    let n = 0, k = today;
    const met = (key) => log[key] && log[key].sec >= goalSec;
    if (!met(k)) k = addDays(k, -1);
    while (met(k)) { n++; k = addDays(k, -1); }
    return n;
  }
  function lastDays(log, today, count) {
    const out = [];
    for (let i = count - 1; i >= 0; i--) { const k = addDays(today, -i); out.push({ key: k, sec: (log[k] && log[k].sec) || 0, tsec: log[k] ? (log[k].tsec != null ? log[k].tsec : log[k].sec || 0) : 0, chars: (log[k] && log[k].chars) || 0, errors: (log[k] && log[k].errors) || 0 }); }
    return out;
  }
  function weakKeys(keys, n) {
    return Object.entries(keys || {}).filter(([, v]) => v[0] >= 8 && v[1] > 0).map(([ch, v]) => ({ ch, rate: v[1] / v[0], attempts: v[0] })).sort((a, b) => b.rate - a.rate).slice(0, n || 5);
  }
  // a block counts as a pass when it was long enough and almost clean. Three passes move you to the next keys.
  const PASS_ACCURACY = 0.95, PASS_CHARS = 60, PASSES_NEEDED = 3;
  const isPass = (r) => r.typed >= PASS_CHARS && accuracy(r.typed, r.errors) >= PASS_ACCURACY;
  // trim a log so the settings file stays small
  function trimLog(log, keep) {
    const keys = Object.keys(log).sort();
    const out = {};
    keys.slice(Math.max(0, keys.length - (keep || 400))).forEach((k) => { out[k] = log[k]; });
    return out;
  }
  return { LEVELS, KEY_LEVELS, CAPS_LEVEL, DIGITS_LEVEL, MAX_LEVEL, FINGER_NAMES, fingerOf, shiftFor, QWERTY, US_SHIFTED, level, activeCodes, newCodes, charsFor, rng, makeBlock, CLASSICS, plainForTyping, ownBlocks, wpm, accuracy, IDLE_CAP_MS, dayKey, addDays, streak, lastDays, weakKeys, PASS_ACCURACY, PASS_CHARS, PASSES_NEEDED, isPass, trimLog };
});
