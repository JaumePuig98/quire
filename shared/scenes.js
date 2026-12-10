/* Planned scenes: an outline for a book that lives next to the text. Each scene is {id, title, note, ch} in doc.scenes (in story order);
   the place where a scene begins in the text is a block that carries sc: <scene id>. Works in the app and in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./doc.js'));
  else root.Scenes = factory(root.DocFmt);
})(typeof self !== 'undefined' ? self : this, function (D) {
  'use strict';

  // Well known ways to shape a story, each as a list of [title, what happens here]. Described in plain words, to be changed freely.
  const TEMPLATES = [
    { id: 'three-act', name: 'Three acts', desc: 'Setup, confrontation and resolution.', scenes: [
      ['Opening hook', 'Show the main character in their normal world and give the reader a reason to keep reading.'],
      ['Setup', 'Who they are, what they want, what is missing or wrong in their life.'],
      ['Inciting incident', 'Something happens that cannot be ignored and starts the story.'],
      ['First turning point', 'The character commits. There is no going back to the old life.'],
      ['Rising action', 'Obstacles grow. Allies and enemies show up, plans are made and fail.'],
      ['Midpoint', 'A discovery or reversal that changes what the character thinks the story is about.'],
      ['Lowest point', 'Everything seems lost. The cost of the goal is clear.'],
      ['Second turning point', 'A new idea or decision that points the way to the end.'],
      ['Climax', 'The final confrontation. The character is tested with everything they have learned.'],
      ['Resolution', 'The new normal, and what has changed.'],
    ] },
    { id: 'hero', name: 'Hero\'s journey', desc: 'Twelve stages of leaving home, being tested and coming back changed.', scenes: [
      ['The ordinary world', 'Life as it is before the adventure.'],
      ['The call', 'A problem, a chance or a challenge arrives.'],
      ['Refusing the call', 'Fear or doubt. Why not go?'],
      ['The mentor', 'Someone or something gives advice, a tool or the courage to begin.'],
      ['Crossing the threshold', 'The hero enters the new world.'],
      ['Tests, allies and enemies', 'Learning the rules of the new world. Who can be trusted?'],
      ['Approaching the hardest place', 'Preparing for the central danger.'],
      ['The ordeal', 'The biggest crisis so far. Something dies, literally or not.'],
      ['The reward', 'What is won or learned by surviving.'],
      ['The road back', 'The return begins, and the stakes rise again.'],
      ['The last test', 'A final trial that proves the hero has changed.'],
      ['Returning with something', 'Home again, with something that helps others.'],
    ] },
    { id: 'beats', name: 'Fifteen beats', desc: 'A tight modern structure, beat by beat.', scenes: [
      ['Opening image', 'A picture of the world and the character before anything changes.'],
      ['Theme', 'A hint of what the story is really about.'],
      ['Setup', 'The people, places and problems of the starting world.'],
      ['Catalyst', 'The event that upends everything.'],
      ['Debate', 'Doubt. Should they act? What is at stake?'],
      ['Into the new world', 'A choice that takes them out of the old life.'],
      ['The second story', 'A relationship or subplot that carries the theme.'],
      ['Promise of the premise', 'The part of the story the reader came for.'],
      ['Midpoint', 'A high or a low that raises the stakes.'],
      ['Pressure builds', 'Opposition tightens, mistakes cost more, the team cracks.'],
      ['All is lost', 'The worst moment. Something is taken away.'],
      ['Dark night', 'Grief and doubt before the final push.'],
      ['Into the last act', 'A new insight and a new plan.'],
      ['Finale', 'The plan is carried out and the world is changed.'],
      ['Closing image', 'A mirror of the opening that shows how far things have come.'],
    ] },
  ];

  const find = (doc, id) => (doc.scenes || []).findIndex((s) => s.id === id);

  // Where every scene begins: Map of scene id -> {ci, bi}
  function anchors(doc) {
    const m = new Map();
    doc.chapters.forEach((c, ci) => c.blocks.forEach((b, bi) => { if (b.sc && !m.has(b.sc)) m.set(b.sc, { ci, bi }); }));
    return m;
  }
  // Takes the mark off every block of a scene (the text stays)
  function clearAnchor(doc, id) { for (const c of doc.chapters) for (const b of c.blocks) if (b.sc === id) delete b.sc; }

  // The block position a scene should be written at inside chapter ci, so the scenes keep the outline's order:
  // just before the first scene that comes later in the outline and already begins in this chapter, or at the end.
  function insertIndex(doc, id, ci) {
    const order = (doc.scenes || []).map((s) => s.id), me = order.indexOf(id), a = anchors(doc);
    let best = -1;
    for (const [sid, pos] of a) {
      if (pos.ci !== ci || sid === id) continue;
      const o = order.indexOf(sid);
      if (o > me && (best < 0 || pos.bi < best)) best = pos.bi;
    }
    return best >= 0 ? best : doc.chapters[ci].blocks.length;
  }
  // Puts the scene's mark in chapter ci. An empty last paragraph is reused. Returns the index of the marked block.
  function place(doc, id, ci) {
    clearAnchor(doc, id);
    const blocks = doc.chapters[ci].blocks, at = insertIndex(doc, id, ci);
    const prev = blocks[at - 1] || null;
    const empty = (b) => b && b.t === 'p' && !b.sc && b.runs.every((r) => !r.text);
    if (at === blocks.length && empty(prev)) { prev.sc = id; return at - 1; }
    blocks.splice(at, 0, { t: 'p', runs: [], sc: id });
    return at;
  }
  // The scene the caret is in: the last mark at or before the position (in reading order across the book)
  function sceneAt(doc, ci, bi) {
    let found = '';
    doc.chapters.forEach((c, i) => c.blocks.forEach((b, j) => { if (b.sc && (i < ci || (i === ci && j <= bi))) found = b.sc; }));
    return found;
  }
  function addTemplate(doc, tid) {
    const t = TEMPLATES.find((x) => x.id === tid);
    if (!t) return 0;
    const list = doc.scenes || (doc.scenes = []);
    for (const [title, note] of t.scenes) list.push(D.newScene(title, note));
    return t.scenes.length;
  }
  function remove(doc, id) {
    const i = find(doc, id);
    if (i < 0) return;
    clearAnchor(doc, id);
    doc.scenes.splice(i, 1);
    if (!doc.scenes.length) delete doc.scenes;
  }
  function move(doc, id, d) {
    const i = find(doc, id), j = i + d;
    if (i < 0 || j < 0 || j >= doc.scenes.length) return false;
    const t = doc.scenes[i]; doc.scenes[i] = doc.scenes[j]; doc.scenes[j] = t;
    return true;
  }
  return { TEMPLATES, find, anchors, clearAnchor, insertIndex, place, sceneAt, addTemplate, remove, move };
});
