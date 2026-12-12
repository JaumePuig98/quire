// Scenes: plan the scenes of a book, see them as dots beside the page, and jump to (or start writing) each one in its place.
(function () {
  'use strict';
  const H = window.QuireHost, S = window.Scenes, D = window.DocFmt;
  if (!H || !S || !D) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const rail = $('#sceneRail'), tip = $('#sceneTip'), panel = $('#scenes'), list = $('#scList'), opener = $('#scOpen');
  let current = '';

  const isBook = () => { const d = H.doc(); return !!d && H.kind() === 'book'; };
  const scenes = () => (isBook() && H.doc().scenes) || [];
  const whereIs = (a, sc) => { const pos = a.get(sc.id); if (pos) return H.doc().chapters[pos.ci].id; return sc.ch; };
  function chapterLabel(id) {
    const i = H.doc().chapters.findIndex((c) => c.id === id);
    return i < 0 ? '' : H.chapterName(i);
  }

  /* ---------- the dots ---------- */
  function drawRail() {
    rail.textContent = ''; hideTip();
    const on = isBook() && H.prefs().sceneRail !== false && scenes().length > 0 && !H.reading();
    rail.hidden = !on;
    if (!on) return;
    const a = S.anchors(H.doc());
    rail.style.height = Math.min(Math.round(innerHeight * 0.7), scenes().length * 21 + 16) + 'px';
    let last = null;
    scenes().forEach((sc, i) => {
      const ch = whereIs(a, sc), b = el('button', 'dot'); b.type = 'button'; b.dataset.id = sc.id;
      if (i > 0 && ch !== last) b.classList.add('gap');
      last = ch;
      if (a.has(sc.id)) b.classList.add('started');
      if (sc.id === current) b.classList.add('now');
      b.setAttribute('aria-label', 'Scene ' + (i + 1) + ': ' + (sc.title.trim() || 'Untitled') + (a.has(sc.id) ? ', started' : ', not written yet'));
      b.addEventListener('click', () => goTo(sc.id));
      b.addEventListener('mouseenter', () => showTip(b, sc, i, ch));
      b.addEventListener('focus', () => showTip(b, sc, i, ch));
      b.addEventListener('mouseleave', hideTip);
      b.addEventListener('blur', hideTip);
      rail.appendChild(b);
    });
  }
  function showTip(b, sc, i, ch) {
    tip.textContent = '';
    tip.appendChild(el('b', '', (i + 1) + '. ' + (sc.title.trim() || 'Untitled scene')));
    const name = ch ? chapterLabel(ch) : '';
    tip.appendChild(el('span', 'sub', name ? name : 'Not placed in a chapter yet'));
    if (sc.note.trim()) tip.appendChild(el('span', 'note', sc.note.trim().length > 160 ? sc.note.trim().slice(0, 157) + '...' : sc.note.trim()));
    tip.hidden = false;
    const r = b.getBoundingClientRect();
    tip.style.right = Math.round(innerWidth - r.left + 12) + 'px'; tip.style.left = 'auto';
    tip.style.top = Math.round(r.top + r.height / 2) + 'px';
  }
  function hideTip() { tip.hidden = true; }
  function markCurrent() {
    const d = H.doc();
    if (!d || !scenes().length) return;
    const bi = H.caretBlock();
    if (bi < 0) return;
    const now = S.sceneAt(d, H.cur(), bi);
    if (now === current) return;
    current = now;
    rail.querySelectorAll('.dot').forEach((b) => b.classList.toggle('now', b.dataset.id === current));
    list.querySelectorAll('.sc-row').forEach((r) => r.classList.toggle('now', r.dataset.id === current));
  }
  let selTimer = 0;
  document.addEventListener('selectionchange', () => { clearTimeout(selTimer); selTimer = setTimeout(markCurrent, 150); });

  // go to the place where a scene begins; a scene that is not in the text yet is started in its place
  function goTo(id) {
    const d = H.doc(); if (!d) return;
    H.snapshot();
    const found = S.anchors(d).get(id);
    if (found) { if (found.ci !== H.cur()) H.selectChapter(found.ci); H.openBlock(found.bi); return; }
    const sc = d.scenes[S.find(d, id)]; if (!sc) return;
    let ci = sc.ch ? d.chapters.findIndex((c) => c.id === sc.ch) : -1;
    if (ci < 0) { ci = H.cur(); sc.ch = d.chapters[ci].id; }
    if (ci !== H.cur()) H.selectChapter(ci);
    H.snapshot();
    const bi = S.place(d, id, ci);
    H.markDirty(); H.redraw(bi);
    current = id;
  }

  /* ---------- the panel ---------- */
  let draw = 0;
  function updateOpener() { if (opener) opener.textContent = scenes().length ? 'Scenes (' + scenes().length + ')' : 'Scenes'; }
  function changed(redrawList) { updateOpener(); H.markDirty(); clearTimeout(draw); draw = setTimeout(drawRail, 250); if (redrawList) render(); }
  function render(focusId) {
    list.textContent = '';
    if (!isBook()) return;
    const d = H.doc(), a = S.anchors(d);
    scenes().forEach((sc, i) => {
      const placed = a.get(sc.id);
      if (placed) sc.ch = d.chapters[placed.ci].id; // the text decides where a started scene is
      const row = el('div', 'sc-row'); row.dataset.id = sc.id; if (sc.id === current) row.classList.add('now');
      const top = el('div', 'sc-top');
      top.appendChild(el('span', 'sc-mark' + (placed ? ' started' : '')));
      const title = el('input'); title.type = 'text'; title.maxLength = 300; title.value = sc.title; title.placeholder = 'Scene ' + (i + 1);
      title.setAttribute('aria-label', 'Title of scene ' + (i + 1)); title.className = 'sc-title';
      title.addEventListener('input', () => { sc.title = title.value; changed(false); });
      top.appendChild(title);
      const go = el('button', '', placed ? 'Go' : 'Start'); go.type = 'button';
      go.title = placed ? 'Go to this scene in the text' : 'Start writing this scene in its place';
      go.setAttribute('aria-label', (placed ? 'Go to scene ' : 'Start writing scene ') + (i + 1));
      go.addEventListener('click', () => { goTo(sc.id); render(); });
      top.appendChild(go);
      row.appendChild(top);
      const note = el('textarea'); note.maxLength = 2000; note.value = sc.note; note.placeholder = 'What happens here';
      note.setAttribute('aria-label', 'Note for scene ' + (i + 1));
      note.addEventListener('input', () => { sc.note = note.value; changed(false); });
      row.appendChild(note);
      const bot = el('div', 'sc-bot');
      const sel = el('select'); sel.setAttribute('aria-label', 'Chapter of scene ' + (i + 1));
      const none = el('option', '', 'No chapter yet'); none.value = ''; sel.appendChild(none);
      d.chapters.forEach((c, ci) => { const o = el('option', '', H.chapterName(ci)); o.value = c.id; sel.appendChild(o); });
      sel.value = sc.ch || ''; sel.disabled = !!placed;
      if (placed) sel.title = 'This scene is already written in this chapter';
      sel.addEventListener('change', () => { sc.ch = sel.value; changed(true); });
      bot.appendChild(sel);
      const up = el('button', 'ic'), dn = el('button', 'ic'), del = el('button', 'ic del');
      const ico = (b, d, tip) => { b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>'; b.title = tip; };
      ico(up, 'M8 13V3M3.6 7.4L8 3l4.4 4.4', 'Move scene up'); ico(dn, 'M8 3v10M3.6 8.6L8 13l4.4-4.4', 'Move scene down');
      ico(del, 'M2.8 4.4h10.4M6.1 4.4V3h3.8v1.4M4.1 4.4l.6 8.1a1 1 0 0 0 1 .9h4.6a1 1 0 0 0 1-.9l.6-8.1M6.8 7v4M9.2 7v4', 'Delete scene');
      [up, dn, del].forEach((b) => { b.type = 'button'; });
      up.disabled = i === 0; dn.disabled = i === scenes().length - 1;
      up.setAttribute('aria-label', 'Move scene ' + (i + 1) + ' up'); dn.setAttribute('aria-label', 'Move scene ' + (i + 1) + ' down'); del.setAttribute('aria-label', 'Delete scene ' + (i + 1));
      up.addEventListener('click', () => { H.snapshot(); if (S.move(d, sc.id, -1)) { changed(true); } });
      dn.addEventListener('click', () => { H.snapshot(); if (S.move(d, sc.id, 1)) { changed(true); } });
      del.addEventListener('click', async () => {
        H.snapshot();
        if (sc.title.trim() || sc.note.trim() || placed) {
          const r = await window.api.confirm({ message: 'Delete the scene “' + (sc.title.trim() || 'Scene ' + (i + 1)) + '”?', detail: placed ? 'The text you wrote stays in your chapter. Only the scene is removed from the outline.' : 'It is removed from the outline.', buttons: ['Delete', 'Cancel'] });
          if (r !== 0) return;
        }
        S.remove(d, sc.id); if (current === sc.id) current = '';
        changed(true);
      });
      bot.append(up, dn, del);
      row.appendChild(bot);
      list.appendChild(row);
    });
    if (!scenes().length) list.appendChild(el('p', 'small', 'No scenes yet. Add one, or start from an outline below.'));
    if (focusId) { const t = list.querySelector('.sc-row[data-id="' + focusId + '"] .sc-title'); if (t) { t.focus(); t.scrollIntoView({ block: 'nearest' }); } }
    $('#scTplDesc').textContent = (S.TEMPLATES.find((t) => t.id === $('#scTplSel').value) || {}).desc || '';
  }
  function showPanel() { if (!isBook()) return; panel.hidden = false; render(); const t = list.querySelector('.sc-title') || $('#scAdd'); t.focus(); }
  function hidePanel() { panel.hidden = true; if (!H.reading()) H.focusEditor(); }

  S.TEMPLATES.forEach((t) => { const o = el('option', '', t.name); o.value = t.id; $('#scTplSel').appendChild(o); });
  $('#scTplSel').addEventListener('change', () => { $('#scTplDesc').textContent = (S.TEMPLATES.find((t) => t.id === $('#scTplSel').value) || {}).desc || ''; });
  $('#scAdd').addEventListener('click', () => {
    const d = H.doc(); H.snapshot();
    const sc = D.newScene(); (d.scenes || (d.scenes = [])).push(sc);
    changed(false); render(sc.id); drawRail();
  });
  $('#scTplGo').addEventListener('click', () => {
    const d = H.doc(); H.snapshot();
    const n = S.addTemplate(d, $('#scTplSel').value);
    if (n) { changed(false); render(); drawRail(); H.toast(n + ' scenes added. Rename them, move them, delete what you do not need.'); }
  });
  $('#scClose').addEventListener('click', hidePanel);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hidePanel(); } });
  if (opener) opener.addEventListener('click', () => { if (panel.hidden) showPanel(); else hidePanel(); });

  // keep everything in step with the book that is open
  H.onRender(() => {
    const book = isBook();
    if (opener) { opener.hidden = !book; updateOpener(); }
    if (!book && !panel.hidden) panel.hidden = true;
    if (!panel.hidden) render();
    drawRail();
    markCurrent();
  });
  H.onPrefs(drawRail);
  window.addEventListener('resize', () => { clearTimeout(draw); draw = setTimeout(drawRail, 150); });
  window.QuireScenes = { goTo, open: showPanel, close: hidePanel };
})();
