// The Word and EPUB writers, bundled for the phone (the same code the desktop app uses).
const { toDocx } = require('../exporters.js');
const { toEpub } = require('../epub.js');
window.QuireExport = { toDocx, toEpub };
