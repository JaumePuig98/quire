// Phone behaviour that is not about looks: the visible area (keyboard), the menu from the top edge, the second menu row,
// undo and redo buttons, and Find. Does nothing outside the Android app (body.touch).
(function () {
  'use strict';
  const body = document.body;
  if (!body.classList.contains('touch')) return;
  const $ = (s) => document.querySelector(s);
  const root = document.documentElement;
  const vv = window.visualViewport;

  // the visible area: --vvh is its height, --uvh one percent of it, --kb the part the keyboard covers when it floats over the page
  function metrics() {
    const h = vv ? vv.height : innerHeight;
    const kb = vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
    root.style.setProperty('--vvh', h + 'px');
    root.style.setProperty('--uvh', h / 100 + 'px');
    root.style.setProperty('--kb', kb + 'px');
  }
  metrics();
  if (vv) { vv.addEventListener('resize', metrics); vv.addEventListener('scroll', metrics); }
  window.addEventListener('resize', metrics);
  window.addEventListener('orientationchange', () => setTimeout(metrics, 250));

  // the formatting strip shows while you are writing
  const editor = $('#editor');
  const sync = () => body.classList.toggle('kb', document.activeElement === editor && !body.classList.contains('reading'));
  document.addEventListener('focusin', sync);
  document.addEventListener('focusout', () => setTimeout(sync, 0));
  new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['class'] });
  sync();

  // tapping the top edge brings the menu back; it tucks itself away again
  let hideTimer = 0;
  const panelOpen = () => !!document.querySelector('#outline:not([hidden]),#notebook:not([hidden]),#settings:not([hidden]),#exportMenu:not([hidden]),#modal:not([hidden]),#findbar:not([hidden]),#tplDlg:not([hidden]),#notePop:not([hidden])') && (
    ['#outline', '#notebook', '#settings', '#exportMenu', '#modal', '#findbar', '#tplDlg', '#notePop'].some((s) => { const e = $(s); return e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.offsetParent !== null; }));
  function showMenu() {
    body.classList.remove('idle');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function again() {
      if (panelOpen() || $('#topbar').contains(document.activeElement)) { hideTimer = setTimeout(again, 3000); return; }
      body.classList.remove('moreOpen'); $('#btnMore').setAttribute('aria-expanded', 'false');
      body.classList.add('idle');
    }, 5000);
  }
  let t0 = null;
  document.addEventListener('pointerdown', (e) => { t0 = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  document.addEventListener('pointerup', (e) => {
    if (!t0) return;
    const d = Math.abs(e.clientX - t0.x) + Math.abs(e.clientY - t0.y), top = $('#topbar').getBoundingClientRect().bottom;
    const edge = Math.max(56, top);
    if (d < 12 && Date.now() - t0.t < 400 && t0.y < Math.min(edge, 96) && !panelOpen()) showMenu();
    t0 = null;
  }, true);
  $('#topbar').addEventListener('click', () => { if (!body.classList.contains('idle')) showMenu(); });

  // More: the second row (New, Find, Export, History, Settings)
  const more = $('#btnMore');
  more.addEventListener('click', () => {
    const on = !body.classList.contains('moreOpen');
    body.classList.toggle('moreOpen', on); more.setAttribute('aria-expanded', String(on));
  });
  ['btnNew', 'btnExport', 'btnVersions', 'btnSettings', 'btnFind', 'btnOpen'].forEach((id) => $('#' + id).addEventListener('click', () => { body.classList.remove('moreOpen'); more.setAttribute('aria-expanded', 'false'); }));

  // keys that a phone does not have: the app listens for the shortcut, so the buttons send it
  const press = (key, extra) => document.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ key, ctrlKey: true, bubbles: true, cancelable: true }, extra)));
  $('#btnFind').addEventListener('click', () => press('f'));
  ['tUndo', 'tRedo'].forEach((id) => {
    const b = $('#' + id);
    b.addEventListener('mousedown', (e) => e.preventDefault()); // the keyboard stays up
    b.addEventListener('click', () => { editor.focus(); id === 'tUndo' ? press('z') : press('z', { shiftKey: true }); });
  });
  $('#fmtbar').addEventListener('mousedown', (e) => e.preventDefault());
})();
