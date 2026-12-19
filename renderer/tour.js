// A walkthrough of Quire. Never starts on its own: Settings, About, "Take the tour" (or F1).
// The card floats at the bottom and does not block the page, so you can use the real buttons while it is open.
(function () {
  'use strict';
  const H = window.QuireHost;
  if (!H) return;
  const $ = (s) => document.querySelector(s);
  const isTouch = () => document.body.classList.contains('touch');

  // tiny drawings: shapes use the theme colours through CSS classes
  const svg = (inner) => '<svg viewBox="0 0 220 76" aria-hidden="true" focusable="false">' + inner + '</svg>';
  const R = (x, y, w, h, c, rx) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 3 : rx) + '" class="' + c + '"/>';
  const lines = (x, y, n, w, gap) => Array.from({ length: n }, (_, i) => R(x, y + i * (gap || 9), i === n - 1 ? w * 0.6 : w, 3, 'tl')).join('');
  const ART = {
    page: svg(R(0, 0, 220, 76, 'tbg', 8) + lines(44, 10, 2, 132) + R(30, 36, 160, 14, 'tglow', 7) + R(44, 40, 112, 4, 'ti', 2) + R(158, 38, 2, 8, 'tac', 1) + lines(44, 58, 1, 132)),
    bar: svg(R(0, 0, 220, 76, 'tbg', 8) + R(22, 10, 176, 18, 'tpan', 9) + [34, 66, 96, 124, 152].map((x) => R(x, 16, 22, 6, 'tl', 3)).join('') + lines(44, 44, 2, 132)),
    fmt: svg(R(0, 0, 220, 76, 'tbg', 8) + R(36, 24, 148, 28, 'tpan', 8) + ['B', 'I', 'U', 'H1', '"', '*'].map((t, i) => '<text x="' + (54 + i * 24) + '" y="43" class="tt" text-anchor="middle"' + (i === 0 ? ' font-weight="800"' : i === 1 ? ' font-style="italic"' : '') + '>' + t + '</text>').join('')),
    struct: svg(R(0, 0, 220, 76, 'tbg', 8) + R(14, 8, 68, 60, 'tpan', 8) + [0, 1, 2, 3].map((i) => R(22, 16 + i * 12, i === 1 ? 52 : 40, 6, i === 1 ? 'tac' : 'tl', 3)).join('') + lines(104, 16, 4, 92, 12) + [0, 1, 2].map((i) => '<circle cx="210" cy="' + (22 + i * 16) + '" r="3" class="tacf"/>').join('')),
    marks: svg(R(0, 0, 220, 76, 'tbg', 8) + lines(40, 12, 2, 130) + R(28, 10, 3, 12, 'tm1', 1) + lines(40, 36, 2, 130) + R(28, 34, 3, 12, 'tm2', 1) + lines(40, 60, 1, 130) + R(28, 58, 3, 6, 'tm3', 1) + '<circle cx="186" cy="14" r="5" class="tacf"/>'),
    move: svg(R(0, 0, 220, 76, 'tbg', 8) + R(24, 12, 172, 20, 'tpan', 10) + '<text x="40" y="26" class="tt">Find</text>' + R(108, 16, 40, 12, 'tglow', 4) + R(24, 42, 80, 22, 'tpan', 8) + '<text x="36" y="57" class="tt">TK</text>' + R(116, 42, 80, 22, 'tpan', 8) + '<text x="128" y="57" class="tt">25:00</text>'),
    look: svg(R(0, 0, 220, 76, 'tbg', 8) + R(16, 12, 56, 52, 'tl1', 8) + R(82, 12, 56, 52, 'td1', 8) + R(148, 12, 56, 52, 'te1', 8) + lines(24, 22, 3, 40, 8) + lines(90, 22, 3, 40, 8) + lines(156, 22, 3, 40, 8)),
    safe: svg(R(0, 0, 220, 76, 'tbg', 8) + R(40, 10, 140, 56, 'tpan', 8) + [0, 1, 2].map((i) => R(50, 18 + i * 16, i === 0 ? 60 : 90, 6, i === 0 ? 'tac' : 'tl', 3) + R(150, 18 + i * 16, 22, 6, 'tl', 3)).join('')),
    out: svg(R(0, 0, 220, 76, 'tbg', 8) + [0, 1, 2].map((i) => R(30 + i * 62, 14, 48, 48, 'tpan', 8) + '<text x="' + (54 + i * 62) + '" y="43" class="tt" text-anchor="middle">' + ['.docx', 'PDF', '.epub'][i] + '</text>').join('')),
  };

  // Each step: title, text (desktop), touch (optional replacement text for a phone), keys, try: [label, selector or function]
  const STEPS = [
    { id: 'hello', art: 'page', title: 'A short tour of Quire',
      text: 'This takes about three minutes. It never changes your writing: you can open menus and panels from here, and nothing is typed or deleted for you.\nIf you would like to try things freely, start a blank page first.',
      touch: 'This takes about three minutes. It never changes your writing.\nIf you would like to try things freely, start a blank page first.',
      keys: ['Ctrl+N new', 'Esc leave the tour'], tryLabel: 'Start a blank page', tryDo: () => $('#btnNew') && $('#btnNew').click() },
    { id: 'page', art: 'page', title: 'The page',
      text: 'The line you are typing stays in one place while the text slides under it, like paper in a typewriter. Moving around or editing older text never moves the page.\nYour work saves automatically, and a recovery copy is kept if the app closes unexpectedly. Press Ctrl+S once to give the file a name.',
      touch: 'Just type. Your work saves automatically. Use More, then Save, to give the file a name.',
      keys: ['Ctrl+S name the file', 'F11 full screen'] },
    { id: 'bar', art: 'bar', title: 'The top bar',
      text: 'Menus hide while you type. Move the mouse to the top of the window, or press F10, and they come back: Chapters, Open, Save, Mode, Find, Export, History and Settings.',
      touch: 'Menus hide while you type. Tap the top of the screen to bring them back. More holds Find, Export, History and Settings.',
      keys: ['F10 show the menu'],
      tryLabel: 'Show the top bar', tryDo: () => { document.dispatchEvent(new MouseEvent('mousemove', { clientX: 400, clientY: 3, bubbles: true })); document.body.classList.remove('idle'); } },
    { id: 'format', art: 'fmt', title: 'Formatting',
      text: 'Select text for bold, italic and underline. Headings, quotes, poems and scene breaks are one shortcut away.\nMarkdown works as you type: # at the start of a line makes a heading, and **bold** converts when you close it. Ctrl+Shift+V pastes as plain text.',
      touch: 'The bar above the keyboard has bold, italic, underline, headings and more. Select text first, then tap a button.',
      keys: ['Ctrl+B / I / U', 'Ctrl+1 to 4 headings', 'Ctrl+Shift+Q quote', 'Ctrl+Shift+P poem', 'Ctrl+Shift+Enter scene break', 'Ctrl+/ show or hide the bar'] },
    { id: 'structure', art: 'struct', title: 'Chapters, scenes and the notebook',
      text: 'Chapters opens a panel to add, rename, reorder and jump between chapters, and to set the title page.\nScenes (in a book) lets you plan what happens, each scene shown as a dot at the edge of the page. The notebook keeps the world you invent: places, people, anything. Search it with Ctrl+K.',
      touch: 'Chapters, under the top menu, adds, renames and reorders chapters and sets the title page. The notebook keeps notes about your world: places, people, anything.',
      keys: ['Ctrl+Shift+O chapters', 'Ctrl+PageDown next chapter', 'Ctrl+K notebook'],
      tryLabel: 'Open Chapters', tryDo: () => $('#btnChapters') && $('#btnChapters').click() },
    { id: 'marks', art: 'marks', title: 'Notes and paragraph marks',
      text: 'Select a passage and press Ctrl+Alt+M to leave yourself a note. It shows as a small icon in the margin.\nCtrl+M marks the paragraph you are in as needs work, needs review or done, shown as a quiet bar in the margin that steps aside while you type. Ctrl+Shift+M jumps to the next marked paragraph.',
      touch: 'Select a passage and tap the note button to leave yourself a note. The mark button colours a paragraph as needs work, needs review or done, shown as a bar in the margin.',
      keys: ['Ctrl+Alt+M note', 'Ctrl+M mark', 'Ctrl+Shift+M next marked'] },
    { id: 'move', art: 'move', title: 'Keep moving',
      text: 'Do not know a name or a fact? Type TK or [[what you need]], keep writing, and jump back with Ctrl+J.\nFind and replace is Ctrl+F and Ctrl+H. A sprint (Ctrl+Shift+T) gives you a timed burst with no countdown until the last minute.',
      touch: 'Do not know a name or a fact? Type TK or [[what you need]] and keep writing. Find and replace is under More.',
      keys: ['Ctrl+J next placeholder', 'Ctrl+F find', 'Ctrl+H replace', 'Ctrl+Shift+T sprint'],
      tryLabel: 'Open Find', tryDo: () => { const b = $('#btnFind'); if (b && (isTouch() || b.offsetParent)) b.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true })); } },
    { id: 'look', art: 'look', title: 'Make it yours, and read it back',
      text: 'Settings has light, dark and an Evening theme that turns dark at sunset, three fonts, and control over size, width and spacing.\nThe Mode menu switches between Writing, Review (typos and notes stand out) and Reading, which can read the chapter aloud with Listen. Hearing it is a good way to catch what your eyes skip.',
      touch: 'Settings has themes, fonts, size and spacing. The Mode menu switches between Writing, Review and Reading, which can read the chapter aloud with Listen.',
      keys: ['Ctrl+, settings'],
      tryLabel: 'Open Settings', tryDo: () => $('#btnSettings') && $('#btnSettings').click() },
    { id: 'safe', art: 'safe', title: 'Nothing gets lost',
      text: 'History keeps earlier versions of your work. Save a named one before a big change, such as Before the rewrite, and use Compare to see what changed: red words were in the old version, green words are new.',
      touch: 'History keeps earlier versions of your work. Save a named one before a big change, and use Compare to see what changed.',
      keys: [],
      tryLabel: 'Open History', tryDo: () => $('#btnVersions') && $('#btnVersions').click() },
    { id: 'out', art: 'out', title: 'Share it, and where to go next',
      text: 'Export (Ctrl+E) makes a Word file, PDF, e-book, Markdown or plain text. You choose the chapters, page size and whether to include the title page.\nSettings also has daily goals, typing practice, a journal mode and a Word copy that keeps your phone in step. Press F1 any time to see this tour again.',
      touch: 'Export, under More, makes a Word file, PDF, e-book, Markdown or plain text. Settings also has goals and a Word copy for sharing. You can find this tour again in Settings, under About.',
      keys: ['Ctrl+E export', 'F1 this tour'],
      tryLabel: 'Open Export', tryDo: () => { const b = $('#btnExport'); if (b) b.click(); } },
  ];

  let card, idx = 0, open = false;
  function build() {
    card = document.createElement('div');
    card.id = 'tour'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'false'); card.setAttribute('aria-labelledby', 'tourTitle'); card.hidden = true;
    card.innerHTML = '<div class="tour-art" id="tourArt"></div><div class="tour-body"><div class="tour-top"><span class="tour-step" id="tourStep"></span><button type="button" class="tour-x" id="tourClose" aria-label="Close the tour">Close</button></div>' +
      '<h2 id="tourTitle" tabindex="-1"></h2><div id="tourText"></div><p class="tour-keys" id="tourKeys"></p>' +
      '<div class="tour-bar"><span class="tour-prog" aria-hidden="true"><i id="tourProg"></i></span></div>' +
      '<div class="tour-actions"><button type="button" id="tourTry" class="tour-try"></button><span class="grow"></span><button type="button" id="tourBack">Back</button><button type="button" id="tourNext" class="primary">Next</button></div></div>';
    document.body.appendChild(card);
    $('#tourClose').addEventListener('click', () => close());
    $('#tourBack').addEventListener('click', () => go(idx - 1));
    $('#tourNext').addEventListener('click', () => (idx >= STEPS.length - 1 ? close() : go(idx + 1)));
    $('#tourTry').addEventListener('click', () => { const s = STEPS[idx]; if (s.tryDo) s.tryDo(); });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'ArrowRight' && e.target.tagName !== 'INPUT') { e.preventDefault(); if (idx < STEPS.length - 1) go(idx + 1); }
      else if (e.key === 'ArrowLeft' && e.target.tagName !== 'INPUT') { e.preventDefault(); if (idx > 0) go(idx - 1); }
    });
  }
  function show() {
    const s = STEPS[idx];
    $('#tourArt').innerHTML = ART[s.art] || '';
    $('#tourStep').textContent = 'Step ' + (idx + 1) + ' of ' + STEPS.length;
    $('#tourTitle').textContent = s.title;
    const t = $('#tourText'); t.textContent = '';
    (isTouch() && s.touch ? s.touch : s.text).split('\n').forEach((p) => { const el = document.createElement('p'); el.textContent = p; t.appendChild(el); });
    const k = $('#tourKeys'); k.textContent = ''; k.hidden = isTouch() || !s.keys.length;
    if (!isTouch()) s.keys.forEach((x) => { const sp = document.createElement('span'); sp.textContent = x; k.appendChild(sp); });
    $('#tourProg').style.width = Math.round(((idx + 1) / STEPS.length) * 100) + '%';
    const tr = $('#tourTry'); tr.hidden = !s.tryLabel; tr.textContent = s.tryLabel || '';
    $('#tourBack').disabled = idx === 0;
    $('#tourNext').textContent = idx === STEPS.length - 1 ? 'Done' : 'Next';
  }
  function go(i) { idx = Math.max(0, Math.min(STEPS.length - 1, i)); show(); $('#tourTitle').focus({ preventScroll: true }); }
  function start() {
    if (!card) build();
    if (open) return;
    const st = $('#settings'); if (st && !st.hidden && $('#btnSettings')) $('#btnSettings').click(); // the tour needs the page, not the Settings box
    const tt = $('#toast'); if (tt) tt.classList.remove('show'); open = true; idx = 0; card.hidden = false; document.body.classList.add('touring'); show();
    $('#tourTitle').focus({ preventScroll: true });
  }
  function close() {
    if (!open) return;
    open = false; card.hidden = true; document.body.classList.remove('touring');
    if (!H.reading() && $('#editor')) $('#editor').focus({ preventScroll: true });
  }
  window.QuireTour = { start, close, steps: STEPS.length, isOpen: () => open };

  const b = $('#tourBtn'); if (b) b.addEventListener('click', start);
  document.addEventListener('keydown', (e) => { if (e.key === 'F1') { e.preventDefault(); open ? close() : start(); } }, true);
})();
