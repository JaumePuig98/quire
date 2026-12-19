/* One short line per release, shown once after an update (nothing is shown for a version that has no line here).
   Keep it to a sentence or two. Works in the app and in Node (tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WhatsNew = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
    '1.4.0': 'New in 1.4: placeholders (type TK, jump with Ctrl+J), sprints, name suggestions, caret styles, a writing calendar, book templates and read aloud.',
    '1.4.1': 'New in 1.4.1: the status line counts the words you have selected, and About has a Report a problem link that fills in your version for you.',
    '1.5.0': 'New in 1.5: choose Book, Single text or Journal when you start. Journals get dated entries (Ctrl+Shift+E), a fresh entry each new day, your own date format, and exports that begin each entry with its date.',
    '1.5.1': 'New in 1.5.1: a Poem style (Ctrl+Shift+P) for verse. Enter ends a line, Enter on an empty line starts a stanza, and every export keeps the lines as you wrote them.',
    '1.6.1': 'New in 1.6: poems get stanza spacing, indented lines and a Poem button that joins lines into stanzas. Drag a chapter by its number to reorder it. The Chapters panel closes when you click the page.',
    '1.7.0': 'New in 1.7: a Notebook for your book. Press Ctrl+K to search and keep notes about places, people and customs in a panel beside your writing. Pages are never exported or counted.',
    '1.7.1': 'New in 1.7.1: pick which buttons show in the formatting bar, and use headings down to level 4 (Ctrl+3, Ctrl+4, ###) by choosing 3 or 4 levels in Settings. Quote, Poem and Scene break start hidden.',
    '1.8.0': 'New in 1.8: the chapter title now shows above your text, one name shared with the chapter menu, and every chapter can have a private note in the menu. Notes are never exported or counted.',
    '1.12.0': 'New in 1.12: plan the scenes of a book and see them as dots beside the page, click one to start writing it in its place. Journals get prompts for days you do not know where to begin.',
  '1.14.0': 'New: a short tour of Quire. Press F1, or open Settings, About, Take the tour. It never starts by itself and never changes your writing.',
  '1.14.1': 'Android: the tour now opens on the phone, a waiting update shows a dot on More and Settings, and the install carries on by itself after you allow it.',
  '1.13.2': 'Quieter by default: no shortcut hints on the formatting bar, a grouped General settings page, and a More menu in narrow windows.',
  '1.13.1': 'A tidier Chapters panel: clearer Add chapter, Scenes and Notebook buttons, and a bin icon to delete. Scene buttons are icons too, and the Export options line up.',
  '1.13.0': 'New in 1.13: Ctrl+M marks a paragraph as needs work, needs review or done, shown as a quiet bar in the margin. Ctrl+Shift+M finds the next one. Quire also reopens the last file you opened.',
    '1.12.1': 'Quire now reopens the last file you opened, not only the last one you saved, so switching between books sticks.',
    '1.11.1': 'New in 1.11.1: fixes the Android app, where opening and saving files, the version number and updates could not reach the phone. Nothing changes on Windows or Linux.',
    '1.11.0': 'New in 1.11: typing practice now runs as a daily session of 5 to 30 minutes: warm-up, lessons, your own text, free writing and a cool-down, with a different classic each day.',
    '1.10.1': 'New in 1.10.1: the typing practice dropdowns now follow the light and dark themes, so their text is readable in the dark theme.',
    '1.10.0': 'New in 1.10: an optional typing practice, off until you switch it on in Settings. Learn where your fingers go, a few keys at a time, then practise on your own text.',
    '1.9.0': 'New in 1.9: Quire for Android, as an APK on the releases page. Open and save files in place on Drive, OneDrive or Dropbox. The chapter title stays visible in Read mode.',
  };


});
