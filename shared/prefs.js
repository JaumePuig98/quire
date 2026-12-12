// The settings every copy of Quire starts from (the desktop app and the Android app share them).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QuirePrefs = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
  theme: 'system', // system | light | dark | evening (light by day, dark between sunset and sunrise)
  font: 'serif', // serif | sans
  size: 22, weight: 400,
  lineHeight: 1.7, paraGap: 0.6, indent: 0, headBefore: 0.9, headAfter: 0.4, quoteGap: 0.9, // spacing
  measure: 680,
  anchor: 68, // % of the window height where the writing line sits
  typewriter: true,
  fade: true,
  finishBy: '', lastVersion: '', // finish date (YYYY-MM-DD) for the daily pace; the version whose release note was last shown
  journalAuto: true, journalDayStart: 0, journalDate: 'long', journalTime: '24', // journals: a new entry on a new day; how dates are written (the open journal keeps its own choice)
  startWith: 'resume', // when Quire opens: resume (the last document) or new (ask what to start)
  introSeen: true, // set to false only on a first install (no settings file yet), so updates never show the first-run hint
  caret: 'bar', caretBlink: true, fadeReach: 100, names: true, sprintMin: 20, // caret: bar | block | underline; fadeReach in % of the default fade; names: Tab completes names
  glow: true, glowStrength: 100, glowColor: 'accent', // strength in % of the default; color: accent (follows the accent color), a color name or white
  markBars: true, // the thin status bars in the margin of marked paragraphs
  sceneRail: true, // the column of scene dots beside the page, when a book has planned scenes
  practice: false, // typing practice, off until it is switched on
  practiceMinutes: 10, practiceRemind: true, practiceLang: 'en', practiceHideKb: false,
  practiceLevel: 1, practicePass: 0, practiceIntroSeen: false, practiceRemindDay: '',
  practiceLog: {}, practiceKeys: {},
  goal: 0, // daily word goal, 0 = off
  fullscreen: true,
  readScope: 'chapter', centerMode: 'strict', justify: true, fmtbar: true, fmtHints: false, headingDepth: 2, titleLine: true, fmtHide: ['quote', 'poem', 'break'], bookGoal: 0, autoUpdate: true, // text slides sideways so the caret stays in the middle
  accent: 'amber', titlePage: null, // null = not chosen yet, the title page is ticked
  showSession: false, richPaste: true, pageNumbers: true, focus: 'off', streak: { last: '', count: 0, best: 0 },
  pageSize: null, margins: 'normal', // export page: null = Letter in Canada and the US, A4 elsewhere
  notesMode: 'comments', // export notes: off | comments | footnotes
  smartQuotes: 'off', friendly: true, companion: false, // off | en | es | de: curly quotes and a proper ellipsis while typing
  recent: [],
  lastPath: null,
};
}));
