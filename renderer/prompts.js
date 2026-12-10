// Journal prompts: a starting point for an entry, offered on request.
(function () {
  'use strict';
  const H = window.QuireHost, J = window.JournalPrompts;
  if (!H || !J) return;
  const $ = (s) => document.querySelector(s);
  const btn = $('#btnPrompt'), pop = $('#promptPop'), text = $('#promptText');
  if (!btn || !pop) return;
  let seen = [], current = '';
  function next() { current = J.pick(seen); seen.push(current); if (seen.length >= J.all.length) seen = [current]; text.textContent = current; }
  function place() {
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.round(r.bottom + 8) + 'px';
    pop.style.left = Math.max(12, Math.min(innerWidth - pop.offsetWidth - 12, Math.round(r.left))) + 'px';
  }
  function open() { if (!pop.hidden) return close(); next(); pop.hidden = false; place(); $('#promptUse').focus(); }
  function close(noFocus) { pop.hidden = true; if (!noFocus && !H.reading()) H.focusEditor(); }
  // the prompt becomes the first line of the entry, in italics, with the caret on the line below it
  function use() {
    const d = H.doc(); if (!d || !current) return;
    H.snapshot();
    const blocks = d.chapters[H.cur()].blocks;
    const empty = (b) => b.runs.every((r) => !r.text);
    const line = { t: 'p', runs: [{ text: current, i: 1 }] };
    let bi;
    if (blocks.length === 1 && empty(blocks[0])) { blocks[0] = line; blocks.push({ t: 'p', runs: [] }); bi = 1; }
    else { blocks.unshift(line, { t: 'p', runs: [] }); bi = 1; }
    H.markDirty(); H.redraw(bi); close(true);
  }
  btn.addEventListener('click', open);
  $('#promptAnother').addEventListener('click', () => { next(); place(); });
  $('#promptUse').addEventListener('click', use);
  $('#promptClose').addEventListener('click', () => close());
  pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } });
  document.addEventListener('mousedown', (e) => { if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) close(true); });
  H.onRender(() => { btn.hidden = H.kind() !== 'journal'; if (btn.hidden && !pop.hidden) pop.hidden = true; });
})();
