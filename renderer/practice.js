// Typing practice: an optional panel for learning to type without looking. It stays hidden until it is switched on in Settings.
(function () {
  'use strict';
  const H = window.QuireHost, C = window.PracticeCore, WORDS = window.PracticeWords;
  if (!H || !C || !WORDS) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const num = (v, d) => (Number.isFinite(+v) && +v > 0 ? +v : d);

  /* ---------- the settings this uses ---------- */
  const P = () => H.prefs();
  const goalSec = () => num(P().practiceMinutes, 10) * 60;
  const level = () => C.level(P().practiceLevel);
  const logOf = () => (P().practiceLog && typeof P().practiceLog === 'object' ? P().practiceLog : {});
  const keysOf = () => (P().practiceKeys && typeof P().practiceKeys === 'object' ? P().practiceKeys : {});
  const today = () => C.dayKey(new Date());
  const todaySec = () => (logOf()[today()] && logOf()[today()].sec) || 0;

  /* ---------- the keyboard: where the keys are on this person's layout ---------- */
  let map = C.QWERTY, layoutKnown = false;
  async function loadLayout() {
    try {
      if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
        const m = await navigator.keyboard.getLayoutMap();
        if (m && m.size > 20) { map = new Map(m); layoutKnown = true; }
      }
    } catch (e) { /* the common layout is used */ }
  }
  loadLayout();
  if (navigator.keyboard && navigator.keyboard.addEventListener) navigator.keyboard.addEventListener('layoutchange', loadLayout);
  const ROWS = [
    [['Backquote'], ['Digit1'], ['Digit2'], ['Digit3'], ['Digit4'], ['Digit5'], ['Digit6'], ['Digit7'], ['Digit8'], ['Digit9'], ['Digit0'], ['Minus'], ['Equal'], ['Backspace', 2, 'Back']],
    [['Tab', 1.5, 'Tab'], ['KeyQ'], ['KeyW'], ['KeyE'], ['KeyR'], ['KeyT'], ['KeyY'], ['KeyU'], ['KeyI'], ['KeyO'], ['KeyP'], ['BracketLeft'], ['BracketRight'], ['Backslash', 1.5]],
    [['CapsLock', 1.75, 'Caps'], ['KeyA'], ['KeyS'], ['KeyD'], ['KeyF'], ['KeyG'], ['KeyH'], ['KeyJ'], ['KeyK'], ['KeyL'], ['Semicolon'], ['Quote'], ['Enter', 2.25, 'Enter']],
    [['ShiftLeft', 2.25, 'Shift'], ['KeyZ'], ['KeyX'], ['KeyC'], ['KeyV'], ['KeyB'], ['KeyN'], ['KeyM'], ['Comma'], ['Period'], ['Slash'], ['ShiftRight', 2.75, 'Shift']],
    [['Space', 6.25, 'Space']],
  ];
  const FINGER_COLORS = ['hsl(350 60% 60%)', 'hsl(28 70% 55%)', 'hsl(50 70% 50%)', 'hsl(140 45% 48%)', 'hsl(185 55% 48%)', 'hsl(215 60% 58%)', 'hsl(265 50% 62%)', 'hsl(315 50% 60%)'];
  const keyLabel = (code, fixed) => {
    if (fixed) return fixed;
    const ch = map.get(code);
    return ch ? (ch.length === 1 ? ch.toUpperCase() : ch) : '';
  };
  function buildKeyboard(opts) {
    const kb = el('div', 'pr-kb'); kb.setAttribute('aria-hidden', 'true');
    const learned = new Set(opts.learned || []);
    ROWS.forEach((row) => {
      const r = el('div', 'pr-krow');
      row.forEach(([code, w, fixed]) => {
        const k = el('div', 'k f' + Math.max(0, C.fingerOf(code)), keyLabel(code, fixed));
        k.dataset.code = code; k.style.setProperty('--w', w || 1);
        if (C.fingerOf(code) < 0) k.classList.add('f8');
        if (learned.has(code)) k.classList.add('learned');
        if (code === 'KeyF' || code === 'KeyJ') k.classList.add('bump');
        if (opts.dimOthers && !learned.has(code) && code !== 'Space' && !/^Shift/.test(code)) k.classList.add('dim');
        r.appendChild(k);
      });
      kb.appendChild(r);
    });
    return kb;
  }
  function legend() {
    const l = el('div', 'pr-legend'); l.setAttribute('aria-hidden', 'true');
    C.FINGER_NAMES.slice(0, 8).forEach((n, i) => { const s = el('span', '', n.replace(' finger', '')); s.style.setProperty('--c', FINGER_COLORS[i]); l.appendChild(s); });
    return l;
  }
  // which key makes this character: the key and whether Shift is needed
  const keyFor = (ch) => {
    if (ch === ' ') return { code: 'Space' };
    for (const [code, c] of map) if (c === ch) return { code };
    const low = ch.toLowerCase();
    if (low !== ch) for (const [code, c] of map) if (c === low) return { code, shift: true };
    if (layoutKnown ? map.get('Semicolon') === ';' : true) { const c = C.US_SHIFTED[ch]; if (c) return { code: c, shift: true }; }
    return null;
  };

  /* ---------- the panel ---------- */
  let root = null, body = null, opener = null, view = 'home';
  function build() {
    root = el('div'); root.id = 'practice'; root.hidden = true;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'prTitle');
    const box = el('div', 'pr-box'); body = box; root.appendChild(box);
    document.body.appendChild(root);
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab' || session) return;
      const f = [...root.querySelectorAll('button:not([disabled]),select,input')].filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  function open() {
    if (!root) build();
    opener = document.activeElement;
    root.hidden = false;
    renderHome();
  }
  function close() {
    stopSession(true);
    if (root) root.hidden = true;
    if (opener && opener.focus && opener !== document.body) { try { opener.focus({ preventScroll: true }); } catch (e) { /* gone */ } } else if (H.focusEditor) H.focusEditor();
    refreshButton();
  }
  const isOpen = () => !!root && !root.hidden;
  function header(title, sub, withClose) {
    const h = el('div', 'pr-head');
    const t = el('h2', '', title); t.id = 'prTitle'; h.appendChild(t); h.appendChild(el('span', 'grow'));
    if (withClose !== false) { const b = el('button', '', 'Close'); b.type = 'button'; b.addEventListener('click', close); b.id = 'prClose'; h.appendChild(b); }
    body.appendChild(h);
    if (sub) body.appendChild(el('p', 'pr-sub', sub));
  }
  const btn = (label, fn, primary, id) => { const b = el('button', primary ? 'primary' : '', label); b.type = 'button'; if (id) b.id = id; b.addEventListener('click', fn); return b; };
  const mmss = (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };

  /* ---------- home ---------- */
  function renderHome() {
    view = 'home'; session = null;
    body.textContent = '';
    header('Typing practice', 'A few minutes a day, looking at the text and not at the keys.');
    const lv = level(), goal = goalSec(), done = todaySec();
    const log = logOf();
    const card = el('div', 'pr-card pr-today');
    const left = el('div'); left.appendChild(el('div', 'pr-muted', 'Today'));
    const big = el('div', 'big', mmss(done) + ' / ' + mmss(goal)); left.appendChild(big); card.appendChild(left);
    const bar = el('div', 'pr-bar'); const fill = el('i'); fill.style.width = Math.min(100, done / goal * 100) + '%'; bar.appendChild(fill);
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(Math.round(goal / 60))); bar.setAttribute('aria-valuenow', String(Math.min(Math.round(goal / 60), Math.round(done / 60)))); bar.setAttribute('aria-label', 'Minutes practised today');
    card.appendChild(bar);
    const st = C.streak(log, goal, today());
    card.appendChild(el('div', '', st ? st + (st === 1 ? ' day' : ' days') + ' in a row' : 'No streak yet'));
    card.appendChild(btn(done >= goal ? 'Keep practising' : done > 0 ? 'Continue today\'s session' : 'Start today\'s session', () => startLessons(), true, 'prStart'));
    body.appendChild(card);

    // the keys learned so far
    const kcard = el('div', 'pr-card');
    const nk = C.newCodes(lv).map((c) => keyLabel(c)).join(' ');
    const lvl = lv <= C.KEY_LEVELS ? 'Level ' + lv + ' of ' + C.MAX_LEVEL + ', new keys: ' + nk : lv === C.CAPS_LEVEL ? 'Level ' + lv + ' of ' + C.MAX_LEVEL + ': capital letters' : 'Level ' + lv + ' of ' + C.MAX_LEVEL + ': numbers';
    const row = el('div', 'pr-row'); row.appendChild(el('strong', '', lvl)); row.appendChild(el('span', 'grow'));
    const prev = btn('Earlier keys', () => setLevel(lv - 1)); prev.disabled = lv <= 1; prev.setAttribute('aria-label', 'Earlier keys, back one level');
    const next = btn('Next keys', () => setLevel(lv + 1)); next.disabled = lv >= C.MAX_LEVEL; next.setAttribute('aria-label', 'Next keys, skip ahead one level');
    row.appendChild(prev); row.appendChild(next); kcard.appendChild(row);
    kcard.appendChild(buildKeyboard({ learned: C.activeCodes(lv) }));
    kcard.appendChild(legend());
    kcard.appendChild(el('p', 'pr-small', 'Rest your fingers on A S D F and J K L ; with your thumbs on the space bar. The small bars on F and J are for your index fingers to find without looking. Keep your wrists off the desk and your back straight.'));
    body.appendChild(kcard);

    // other practice
    const more = el('div', 'pr-card');
    more.appendChild(el('strong', '', 'More practice'));
    const r2 = el('div', 'pr-row');
    r2.appendChild(btn('Your own text', () => startOwn(), false, 'prOwn'));
    const sel = el('select'); sel.id = 'prClassic'; sel.setAttribute('aria-label', 'A classic exercise');
    C.CLASSICS.forEach((c) => { const o = el('option', '', c.name); o.value = c.id; sel.appendChild(o); });
    r2.appendChild(sel);
    r2.appendChild(btn('Type it', () => startClassic(sel.value), false, 'prClassicGo'));
    more.appendChild(r2);
    const r3 = el('div', 'pr-row');
    const l1 = el('label'); const hide = el('input'); hide.type = 'checkbox'; hide.checked = !!P().practiceHideKb; hide.id = 'prHide';
    hide.addEventListener('change', () => H.save({ practiceHideKb: hide.checked }));
    l1.appendChild(hide); l1.appendChild(document.createTextNode('Hide the keyboard while I type')); r3.appendChild(l1);
    const l2 = el('label'); l2.appendChild(document.createTextNode('Practice words in'));
    const lang = el('select'); lang.id = 'prLang'; lang.setAttribute('aria-label', 'Language of the practice words');
    [['en', 'English'], ['es', 'Spanish']].forEach(([v, n]) => { const o = el('option', '', n); o.value = v; lang.appendChild(o); });
    lang.value = P().practiceLang === 'es' ? 'es' : 'en';
    lang.addEventListener('change', () => H.save({ practiceLang: lang.value }));
    l2.appendChild(lang); r3.appendChild(l2);
    more.appendChild(r3);
    if (!layoutKnown) more.appendChild(el('p', 'pr-small', 'Quire could not read your keyboard layout, so the common US layout is shown. The keys you press still count correctly.'));
    body.appendChild(more);

    // progress
    const days = C.lastDays(log, today(), 14);
    const week = days.slice(7);
    const wSec = week.reduce((a, d) => a + d.sec, 0), wChars = week.reduce((a, d) => a + d.chars, 0), wErr = week.reduce((a, d) => a + d.errors, 0);
    let best = 0; Object.values(log).forEach((d) => { if (d.best > best) best = d.best; });
    const pcard = el('div', 'pr-card');
    pcard.appendChild(el('strong', '', 'Your progress'));
    const stats = el('div', 'pr-stats');
    const stat = (label, value) => { const s = el('div', 'pr-stat'); s.appendChild(el('b', '', value)); s.appendChild(el('span', 'pr-muted', label)); stats.appendChild(s); };
    stat('Speed this week', wSec > 0 ? Math.round(C.wpm(wChars, wSec * 1000)) + ' wpm' : 'none yet');
    stat('Accuracy this week', wChars > 0 ? Math.round(C.accuracy(wChars, wErr) * 100) + '%' : 'none yet');
    stat('Best block', best ? Math.round(best) + ' wpm' : 'none yet');
    stat('Time this week', Math.round(wSec / 60) + ' min');
    pcard.appendChild(stats);
    pcard.appendChild(chart(days, goal));
    const weak = C.weakKeys(keysOf(), 5);
    pcard.appendChild(el('p', 'pr-small', weak.length ? 'Keys to watch: ' + weak.map((w) => w.ch.toUpperCase() + ' (' + Math.round(w.rate * 100) + '% missed)').join(', ') : 'Keys to watch will show here after a few sessions.'));
    body.appendChild(pcard);
    const first = $('#prStart'); if (first) first.focus();
  }
  function chart(days, goal) {
    const ns = 'http://www.w3.org/2000/svg';
    const W = 560, Hh = 96, pad = 14, bw = (W - 20) / days.length;
    const max = Math.max(goal, ...days.map((d) => d.sec), 60);
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'pr-chart'); svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Minutes practised in the last 14 days: ' + days.map((d) => Math.round(d.sec / 60)).join(', '));
    days.forEach((d, i) => {
      const h = Math.max(d.sec > 0 ? 2 : 0, (Hh - pad - 4) * d.sec / max);
      const r = document.createElementNS(ns, 'rect');
      r.setAttribute('x', 10 + i * bw + 2); r.setAttribute('width', Math.max(2, bw - 4)); r.setAttribute('y', Hh - pad - h); r.setAttribute('height', h);
      r.setAttribute('class', d.sec >= goal ? 'day met' : 'day'); r.setAttribute('rx', 2);
      svg.appendChild(r);
      if (i === 0 || i === days.length - 1 || i === 7) { const t = document.createElementNS(ns, 'text'); t.setAttribute('x', 10 + i * bw + bw / 2); t.setAttribute('y', Hh - 2); t.setAttribute('text-anchor', 'middle'); t.textContent = d.key.slice(5); svg.appendChild(t); }
    });
    const y = Hh - pad - (Hh - pad - 4) * goal / max;
    const ln = document.createElementNS(ns, 'line'); ln.setAttribute('x1', 6); ln.setAttribute('x2', W - 6); ln.setAttribute('y1', y); ln.setAttribute('y2', y); svg.appendChild(ln);
    return svg;
  }
  function setLevel(n) { H.save({ practiceLevel: C.level(n), practicePass: 0 }); renderHome(); }

  /* ---------- a session ---------- */
  let session = null; // { mode, seq, text, i, errors, ms, last, typed, blockKeys }
  const rand = () => Math.random();
  function nextText() {
    const s = session;
    if (s.mode === 'lessons') {
      const kind = ['new', 'mix', 'words'][s.seq % 3];
      s.kind = kind;
      return C.makeBlock({ level: level(), kind, map, keys: keysOf(), words: WORDS[P().practiceLang === 'es' ? 'es' : 'en'], rand, length: 90 });
    }
    if (s.mode === 'own') {
      if (!s.pool || !s.pool.length) s.pool = shuffle(C.ownBlocks(H.chapterText()));
      return s.pool.pop() || null;
    }
    return s.fixed;
  }
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function startLessons() {
    session = { mode: 'lessons', seq: 0 };
    const lv = level();
    if (lv === 1 && !(P().practiceIntroSeen) && todaySec() === 0 && !Object.keys(logOf()).length) { H.save({ practiceIntroSeen: true }); return renderIntro(lv); }
    beginBlock();
  }
  function startOwn() {
    const blocks = C.ownBlocks(H.chapterText());
    if (!blocks.length) { H.toast('There is not enough text in this chapter yet. Write a few sentences and try again.'); return; }
    session = { mode: 'own', seq: 0, pool: shuffle(blocks) };
    beginBlock();
  }
  function startClassic(id) {
    const c = C.CLASSICS.find((x) => x.id === id) || C.CLASSICS[0];
    session = { mode: 'classic', seq: 0, fixed: c.text, name: c.name };
    beginBlock();
  }
  function renderIntro(lv, isNew) {
    view = 'intro';
    body.textContent = '';
    header(isNew ? 'New keys' : 'Getting started', null);
    const codes = C.newCodes(lv);
    const card = el('div', 'pr-card');
    if (!isNew) {
      card.appendChild(el('p', '', 'Rest the fingers of both hands on the middle row: left hand on A S D F, right hand on J K L ;. Your thumbs rest on the space bar. Feel for the small bars on F and J with your index fingers: they are your way back home.'));
      card.appendChild(el('p', '', 'Look at the text on the screen, never at your hands. Press the key that is lit, with the finger it is coloured for. A wrong key does not move on, so go slowly at first. Speed comes by itself.'));
    } else {
      const names = codes.map((c) => keyLabel(c) + ' with your ' + C.FINGER_NAMES[C.fingerOf(c)]);
      card.appendChild(el('p', '', lv <= C.KEY_LEVELS ? 'New keys: ' + names.join(' and ') + '. After each press, bring the finger back to its home key.' : lv === C.CAPS_LEVEL ? 'Capital letters: hold Shift with the little finger of the other hand, press the letter, and let go.' : 'Numbers: reach up from the home row with the same finger and come straight back.'));
    }
    const kb = buildKeyboard({ learned: isNew ? C.activeCodes(lv) : ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Space'] });
    codes.forEach((c) => { const k = kb.querySelector('[data-code=' + c + ']'); if (k) k.classList.add('next'); });
    card.appendChild(kb); card.appendChild(legend());
    body.appendChild(card);
    const a = el('div', 'pr-actions'); a.appendChild(btn('Start', beginBlock, true, 'prGo')); a.appendChild(btn('Back', renderHome)); body.appendChild(a);
    $('#prGo').focus();
  }
  function beginBlock() {
    const text = nextText();
    if (!text) { H.toast('There is nothing to practise on yet.'); return renderHome(); }
    const s = session;
    s.text = text; s.i = 0; s.errors = 0; s.ms = 0; s.last = 0; s.blockKeys = {}; s.partialSaved = 0;
    renderArena();
  }
  function renderArena() {
    view = 'arena';
    const s = session;
    body.textContent = '';
    header(s.mode === 'lessons' ? 'Practice' : s.mode === 'own' ? 'Your own text' : s.name, null, false);
    const meta = el('div', 'pr-meta');
    s.timeEl = el('span', '', ''); meta.appendChild(s.timeEl);
    meta.appendChild(el('span', 'grow'));
    meta.appendChild(el('span', '', 'Esc to stop'));
    body.appendChild(meta);
    const arena = el('div'); arena.id = 'prArena'; arena.tabIndex = -1; arena.setAttribute('role', 'group');
    arena.setAttribute('aria-label', 'Type the text you see. Escape stops.');
    const txt = el('div', 'pr-text'); txt.setAttribute('aria-hidden', 'true');
    s.chars = [...s.text].map((ch) => { const c = el('span', 'c', ch); txt.appendChild(c); return c; });
    arena.appendChild(txt);
    s.nextEl = el('div', 'pr-next'); s.nextEl.setAttribute('aria-hidden', 'true'); arena.appendChild(s.nextEl);
    s.kb = buildKeyboard({ learned: [] }); if (P().practiceHideKb) s.kb.classList.add('hide');
    arena.appendChild(s.kb);
    body.appendChild(arena);
    // a live line for screen readers: the next character, said once per press
    s.live = el('div', 'pr-vh'); s.live.setAttribute('role', 'status'); s.live.setAttribute('aria-live', 'polite'); body.appendChild(s.live);
    mark();
    tickTime();
    arena.focus();
  }
  function mark() {
    const s = session;
    s.chars.forEach((c, i) => { c.className = 'c' + (i < s.i ? ' done' : i === s.i ? ' cur' : ''); });
    s.kb.querySelectorAll('.next').forEach((k) => k.classList.remove('next'));
    const ch = s.text[s.i];
    if (ch == null) return;
    const k = keyFor(ch);
    let desc = ch === ' ' ? 'space' : ch;
    if (k) {
      const key = s.kb.querySelector('[data-code=' + k.code + ']');
      if (key) key.classList.add('next');
      if (k.shift) { const sh = s.kb.querySelector('[data-code=' + C.shiftFor(k.code) + ']'); if (sh) sh.classList.add('next'); }
      const f = C.fingerOf(k.code);
      desc = (ch === ' ' ? 'Space bar' : ch) + (f >= 0 ? ', ' + C.FINGER_NAMES[f] : '') + (k.shift ? ', with Shift' : '');
    }
    s.nextEl.textContent = '';
    s.nextEl.appendChild(document.createTextNode('Next: ')); s.nextEl.appendChild(el('b', '', desc));
    s.live.textContent = desc;
  }
  function tickTime() {
    const s = session; if (!s || !s.timeEl) return;
    const cur = todaySec() + s.ms / 1000 + (s.sessionMs || 0) / 1000;
    s.timeEl.textContent = 'Today ' + mmss(cur) + ' of ' + mmss(goalSec());
  }
  const IGNORE = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead', 'Process', 'Tab', 'Enter', 'ContextMenu', 'NumLock', 'ScrollLock']);
  function onKey(e) {
    if (!isOpen()) return;
    if (session && view === 'arena') {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finishPartial(); return; }
      if (e.isComposing || IGNORE.has(e.key) || /^F\d+$/.test(e.key) || (e.ctrlKey || e.metaKey) && !e.altKey) return;
      if (e.key.length !== 1) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      e.preventDefault(); e.stopImmediatePropagation();
      press(e.key);
      return;
    }
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation();
      if (view === 'home') close(); else renderHome();
      return;
    }
    // everything else stays inside the panel so the document behind it is never touched
    if (!/^(Tab|Enter| |Arrow\w+|Home|End)$/.test(e.key) && !e.ctrlKey && !e.metaKey && e.key.length === 1 && !/^(INPUT|SELECT|BUTTON)$/.test(e.target.tagName)) e.stopImmediatePropagation();
  }
  window.addEventListener('keydown', onKey, true);
  function press(key) {
    const s = session, now = performance.now();
    if (s.last) s.ms += Math.min(now - s.last, C.IDLE_CAP_MS);
    s.last = now;
    const want = s.text[s.i], low = want.toLowerCase();
    const st = s.blockKeys[low] || (s.blockKeys[low] = [0, 0, 0]);
    if (key === want) {
      st[0]++; s.i++;
      if (s.i >= s.text.length) return endBlock();
      mark();
    } else {
      s.errors++; st[1]++;
      const c = s.chars[s.i]; c.classList.remove('cur'); c.classList.add('err');
      s.kb.classList.add('peek'); clearTimeout(s.peekT); s.peekT = setTimeout(() => { if (s.kb) s.kb.classList.remove('peek'); if (session === s && view === 'arena') mark(); }, 900);
    }
    tickTime();
  }
  // add what was typed to the stored record
  function record(typed, errors, ms, wpmBlock, blockKeys) {
    const log = Object.assign({}, logOf()), k = today();
    const d = Object.assign({ sec: 0, chars: 0, errors: 0, best: 0 }, log[k]);
    d.sec = Math.round((d.sec + ms / 1000) * 10) / 10; d.chars += typed; d.errors += errors; if (wpmBlock > d.best) d.best = Math.round(wpmBlock * 10) / 10;
    log[k] = d;
    const keys = JSON.parse(JSON.stringify(keysOf()));
    Object.entries(blockKeys || {}).forEach(([ch, v]) => { const o = keys[ch] || [0, 0, 0]; o[0] += v[0]; o[1] += v[1]; o[2] += v[2]; keys[ch] = o; });
    // keep the stored list short: drop the keys seen least
    const entries = Object.entries(keys);
    if (entries.length > 120) { entries.sort((a, b) => b[1][0] - a[1][0]); entries.length = 120; }
    return { practiceLog: C.trimLog(log, 400), practiceKeys: Object.fromEntries(entries) };
  }
  function endBlock() {
    const s = session;
    const typed = s.text.length;
    const res = { typed, errors: s.errors, ms: s.ms, wpm: C.wpm(typed, s.ms), acc: C.accuracy(typed, s.errors) };
    const before = todaySec();
    const patch = record(typed, s.errors, s.ms, res.wpm, s.blockKeys);
    let levelUp = false;
    if (s.mode === 'lessons' && C.isPass(res)) {
      const pass = (+P().practicePass || 0) + 1;
      if (pass >= C.PASSES_NEEDED && level() < C.MAX_LEVEL) { patch.practiceLevel = level() + 1; patch.practicePass = 0; levelUp = true; }
      else patch.practicePass = pass;
      res.pass = pass;
    }
    H.save(patch);
    s.sessionMs = 0; s.seq++;
    res.goalJustMet = before < goalSec() && todaySec() >= goalSec();
    res.levelUp = levelUp;
    renderResult(res);
  }
  function finishPartial() {
    const s = session;
    if (s && s.i > 0) {
      const typed = s.i;
      H.save(record(typed, s.errors, s.ms, 0, s.blockKeys));
    }
    renderHome();
  }
  function stopSession(silent) {
    const s = session;
    if (s && view === 'arena' && s.i > 0) H.save(record(s.i, s.errors, s.ms, 0, s.blockKeys));
    session = null;
  }
  function renderResult(res) {
    view = 'result';
    const s = session;
    body.textContent = '';
    header(res.goalJustMet ? 'Today\'s goal is done' : 'Well done', null, false);
    const box = el('div', 'pr-card pr-result');
    box.appendChild(el('div', 'big', Math.round(res.wpm) + ' wpm'));
    box.appendChild(el('p', '', Math.round(res.acc * 100) + '% accuracy, ' + res.errors + (res.errors === 1 ? ' mistake' : ' mistakes') + ', ' + mmss(res.ms / 1000)));
    if (s.mode === 'lessons') {
      if (res.levelUp) box.appendChild(el('p', '', 'Three clean blocks in a row of keys. The next keys are unlocked.'));
      else if (res.pass) box.appendChild(el('p', 'pr-muted', 'Clean block ' + res.pass + ' of ' + C.PASSES_NEEDED + ' to unlock the next keys.'));
      else box.appendChild(el('p', 'pr-muted', 'A block counts when it is at least 95% accurate. Slow down a little if you are missing keys.'));
    }
    if (res.goalJustMet) box.appendChild(el('p', '', 'You reached your ' + Math.round(goalSec() / 60) + ' minutes for today. Keep going if you like, or practise on your own text.'));
    const a = el('div', 'pr-actions');
    a.appendChild(btn(res.levelUp ? 'See the new keys' : 'Keep going', () => { if (res.levelUp) renderIntro(level(), true); else beginBlock(); }, true, 'prNext'));
    if (res.goalJustMet || s.mode === 'lessons') a.appendChild(btn('Your own text', () => startOwn(), false, 'prOwn2'));
    a.appendChild(btn('Finish', () => { session = null; renderHome(); }, false, 'prFinish'));
    box.appendChild(a);
    body.appendChild(box);
    refreshButton();
    $('#prNext').focus();
  }

  /* ---------- the button in the menu, the reminder, and the settings ---------- */
  function refreshButton() {
    const b = $('#btnPractice'); if (!b) return;
    const on = !!P().practice;
    b.hidden = !on;
    b.classList.toggle('due', on && todaySec() < goalSec());
    b.title = on ? (todaySec() >= goalSec() ? 'Typing practice: today\'s goal is done' : 'Typing practice: ' + Math.max(1, Math.round((goalSec() - todaySec()) / 60)) + ' min left today') : '';
  }
  const btnP = $('#btnPractice');
  if (btnP) btnP.addEventListener('click', open);
  H.onPrefs(refreshButton);
  refreshButton();
  const reset = $('#practiceReset');
  if (reset) reset.addEventListener('click', async () => {
    const i = await window.api.confirm({ message: 'Erase all typing practice progress?', detail: 'This clears your level, your minutes and your streak. It cannot be undone.', buttons: ['Erase', 'Cancel'] });
    if (i === 0) { H.save({ practiceLevel: 1, practicePass: 0, practiceLog: {}, practiceKeys: {}, practiceIntroSeen: false }); H.toast('Typing practice progress erased'); refreshButton(); }
  });
  // one reminder a day, when Quire opens
  setTimeout(() => {
    const p = P();
    if (!p.practice || p.practiceRemind === false) return;
    if (p.practiceRemindDay === today() || todaySec() >= goalSec()) return;
    H.save({ practiceRemindDay: today() });
    H.toast('Typing practice today: ' + Math.round(goalSec() / 60) + ' minutes. Open Practice in the menu when you are ready.');
  }, 4000);
  window.QuirePractice = { open, close, isOpen };
})();
