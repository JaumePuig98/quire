// Quire on Android: gives the page the same window.api the desktop app has, using Android's own file picker for files
// (so Google Drive, OneDrive and Dropbox work in place), the browser's database for history and recovery, and
// GitHub releases for updates. Loaded by boot.js before the app itself.
(function () {
  'use strict';
  const Cap = window.Capacitor;
  const plugin = (n) => (Cap && Cap.registerPlugin ? Cap.registerPlugin(n) : null);
  const Files = plugin('QuireFiles');
  const AppPlugin = plugin('App');
  const REPO = 'JaumePuig98/quire';
  const Defaults = window.QuirePrefs || {};
  // the phone starts from the same settings, with a few of its own
  const MOBILE_DEFAULTS = { anchor: 35, size: 20, measure: 640, justify: false, fullscreen: false, companion: false, centerMode: 'off' };
  const PREF_KEY = 'quire.prefs', LAST_KEY = 'quire.last';
  const MAX_BYTES = 50 * 1024 * 1024;

  document.body.classList.add('touch');

  /* ---------- paths: "<content uri>#/<name>". The app takes the file name after the last slash, the plugin cuts the name off ---------- */
  const mkPath = (uri, name) => uri + '#/' + (name || 'Untitled').replace(/[\\/]/g, '-');
  const uriOf = (p) => { const i = String(p).indexOf('#/'); return i < 0 ? String(p) : String(p).slice(0, i); };
  const nameOf = (p) => { const i = String(p).indexOf('#/'); return i < 0 ? 'Untitled' : String(p).slice(i + 2); };

  /* ---------- small database for history and the unsaved-draft copy ---------- */
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('quire', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('versions'); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  const tx = async (store, mode, fn) => {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode), s = t.objectStore(store);
      const out = fn(s);
      t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  };
  const kvGet = (k) => tx('kv', 'readonly', (s) => s.get(k)).catch(() => undefined);
  const kvSet = (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k)).catch(() => {});
  const kvDel = (k) => tx('kv', 'readwrite', (s) => s.delete(k)).catch(() => {});

  /* ---------- hashes: to tell whether a file changed under us ---------- */
  async function hashOf(text) {
    try {
      const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 2166136261; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
      return 'f' + (h >>> 0).toString(16) + ':' + text.length;
    }
  }
  const known = new Map(); // path -> { hash, mtime, size }
  const noBom = (t) => (t.charCodeAt(0) === 0xfeff ? t.slice(1) : t);

  /* ---------- reading and writing ---------- */
  async function readText(p) {
    const r = await Files.read({ uri: uriOf(p) });
    if (r.size > MAX_BYTES) throw new Error(nameOf(p) + ' is too large to open (over 50 MB).');
    const text = noBom(r.text || '');
    known.set(p, { hash: await hashOf(text), mtime: r.mtime || 0, size: r.size || text.length });
    return text;
  }
  async function readDoc(p) {
    try { return { path: p, text: await readText(p) }; } catch (e) { return { path: p, error: 'Could not open ' + nameOf(p) + ': ' + (e && e.message ? e.message : e) }; }
  }
  async function diskChanged(p) {
    const k = known.get(p);
    if (!k) return false;
    try {
      const st = await Files.stat({ uri: uriOf(p) });
      if (!st.exists) return false;
      if (st.mtime === k.mtime && st.size === k.size) return false; // cheap check first: Drive-backed files can be slow to read
      const r = await Files.read({ uri: uriOf(p) });
      const h = await hashOf(noBom(r.text || ''));
      if (h === k.hash) { k.mtime = st.mtime; k.size = st.size; return false; }
      return true;
    } catch (e) { return false; }
  }
  async function writeText(p, text) {
    const r = await Files.write({ uri: uriOf(p), text });
    known.set(p, { hash: await hashOf(text), mtime: r.mtime || 0, size: r.size || text.length });
  }

  /* ---------- history ---------- */
  const SNAP_EVERY = 5 * 60 * 1000, SNAP_KEEP = 60;
  const lastSnap = new Map(), lastText = new Map();
  const idOf = (text) => { const m = /"id":\s*"([A-Za-z0-9_-]{1,40})"/.exec(String(text).slice(0, 600)); return m ? m[1] : null; };
  const cleanName = (n) => String(n || '').replace(/[\\/:*?"<>|.~\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  async function writeSnapshot(id, text, name) {
    try {
      const nm = cleanName(name);
      const file = id + '/' + new Date().toISOString().replace(/[:.]/g, '-') + (nm ? '~' + nm : '') + '.draft';
      await tx('versions', 'readwrite', (s) => s.put({ id, file, time: Date.now(), name: nm, text }, file));
      const all = await versionEntries(id);
      const auto = all.filter((v) => !v.name).sort((a, b) => a.time - b.time);
      for (const v of auto.slice(0, Math.max(0, auto.length - SNAP_KEEP))) await tx('versions', 'readwrite', (s) => s.delete(v.file));
      return true;
    } catch (e) { return false; }
  }
  async function versionEntries(id) {
    const d = await db();
    return new Promise((res) => {
      const out = [], range = IDBKeyRange.bound(id + '/', id + '/￿');
      const c = d.transaction('versions', 'readonly').objectStore('versions').openCursor(range);
      c.onsuccess = () => { const cur = c.result; if (cur) { out.push(cur.value); cur.continue(); } else res(out); };
      c.onerror = () => res(out);
    });
  }
  function snapshot(text, force) {
    const id = idOf(text);
    if (!id) return;
    const prev = lastText.get(id);
    if (prev && prev.length > 2000 && text.length < prev.length * 0.7) { writeSnapshot(id, prev); lastSnap.set(id, Date.now()); } // a save that shrinks the book a lot keeps what was there
    lastText.set(id, text);
    if (Date.now() - (lastSnap.get(id) || 0) < (force ? 60 * 1000 : SNAP_EVERY)) return;
    lastSnap.set(id, Date.now());
    writeSnapshot(id, text);
  }

  /* ---------- the person's settings ---------- */
  function loadPrefs() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(PREF_KEY)); } catch (e) { /* none */ }
    const p = Object.assign({}, Defaults, MOBILE_DEFAULTS, stored || {});
    p.companion = false;
    if (!stored) p.introSeen = false; // first run
    return p;
  }
  let prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) { /* storage full or blocked */ } };
  function addRecent(p) {
    prefs.lastPath = p;
    prefs.recent = [p].concat((prefs.recent || []).filter((x) => x !== p)).slice(0, 10);
    savePrefs();
  }

  // opening a file (not only saving) makes it the one Quire comes back to; Word imports are not a Quire file until saved
  function rememberOpened(r) { if (r && r.path && !r.error && !r.imported) addRecent(r.path); return r; }

  /* ---------- messages in the page: Android has no native dialog for these ---------- */
  function ask(message, detail, buttons) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.id = 'qDialog';
      wrap.setAttribute('role', 'alertdialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'qDlgMsg');
      wrap.style.cssText = 'position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
      const box = document.createElement('div');
      box.style.cssText = 'width:min(420px,100%);max-height:100%;overflow:auto;box-sizing:border-box;padding:18px;border-radius:14px;background:rgb(var(--panel));color:rgb(var(--ink));border:1px solid rgb(var(--line));font:15px/1.45 var(--sans)';
      const m = document.createElement('div'); m.id = 'qDlgMsg'; m.style.cssText = 'font-weight:600;margin-bottom:6px'; m.textContent = message;
      box.appendChild(m);
      if (detail) { const d = document.createElement('div'); d.style.cssText = 'color:rgb(var(--muted));font-size:14px;margin-bottom:12px'; d.textContent = detail; box.appendChild(d); }
      const row = document.createElement('div'); row.style.cssText = 'display:flex;flex-direction:column;gap:6px;margin-top:10px';
      const prev = document.activeElement;
      const done = (i) => { wrap.remove(); document.removeEventListener('keydown', onKey, true); if (prev && prev.focus) { try { prev.focus({ preventScroll: true }); } catch (e) { /* gone */ } } resolve(i); };
      buttons.forEach((label, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = label;
        b.style.cssText = 'min-height:46px;border-radius:10px;border:1px solid rgb(var(--line));background:' + (i === 0 ? 'rgb(var(--accent)/.22)' : 'transparent') + ';color:inherit;font:inherit;cursor:pointer';
        b.addEventListener('click', () => done(i));
        row.appendChild(b);
      });
      box.appendChild(row); wrap.appendChild(box); document.body.appendChild(wrap);
      const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(buttons.length - 1); } };
      document.addEventListener('keydown', onKey, true);
      row.firstChild.focus();
    });
  }

  /* ---------- export ---------- */
  const MIME = { draft: 'application/octet-stream', md: 'text/markdown', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', epub: 'application/epub+zip' };
  let exportLib = null;
  function loadExporters() {
    if (window.QuireExport) return Promise.resolve(window.QuireExport);
    if (exportLib) return exportLib;
    exportLib = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'exporters.bundle.js'; s.onload = () => res(window.QuireExport); s.onerror = () => rej(new Error('The export tools did not load.'));
      document.head.appendChild(s);
    });
    return exportLib;
  }
  const toBase64 = (u8) => { let s = ''; const CH = 0x8000; for (let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); };

  /* ---------- updates ---------- */
  let updateState = { status: 'idle' }, updateInfo = null, appVersion = '', updTimer = 0;
  const stateCbs = [], readyCbs = [];
  const push = (st) => { updateState = st; stateCbs.forEach((cb) => { try { cb(st); } catch (e) { /* a listener must not stop the others */ } }); };
  const semver = (v) => String(v).replace(/^v/, '').split('-')[0].split('.').map((n) => parseInt(n, 10) || 0);
  const newer = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
  async function checkUpdate(manual) {
    if (updateState.status === 'checking' || updateState.status === 'downloading') return updateState;
    if (updateState.status === 'ready') return updateState;
    push({ status: 'checking' });
    try {
      const res = await fetch('https://api.github.com/repos/' + REPO + '/releases?per_page=15', { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error('GitHub answered ' + res.status);
      const rels = await res.json();
      let found = null;
      for (const r of rels) {
        if (r.draft || r.prerelease) continue;
        const a = (r.assets || []).find((x) => /^Quire-.*\.apk$/i.test(x.name));
        if (a && /^https:\/\/github\.com\/JaumePuig98\/quire\/releases\/download\//.test(a.browser_download_url)) { found = { version: String(r.tag_name).replace(/^v/, ''), url: a.browser_download_url, size: a.size, sha256: String(a.digest || '').replace(/^sha256:/, '') }; break; }
      }
      localStorage.setItem('quire.updCheck', String(Date.now()));
      if (found && newer(found.version, appVersion)) {
        const fresh = !updateInfo || updateInfo.version !== found.version;
        updateInfo = found;
        push({ status: 'available', version: found.version, checked: Date.now() });
        if (fresh) readyCbs.forEach((cb) => cb(found.version));
      } else push({ status: 'current', checked: Date.now() });
    } catch (e) {
      push({ status: 'error', message: String((e && e.message) || e).slice(0, 120) });
    }
    return updateState;
  }
  async function installUpdate() {
    if (!updateInfo) return false;
    try {
      if (updateState.status !== 'ready') {
        push({ status: 'downloading', version: updateInfo.version, percent: 0 });
        const r = await Files.downloadUpdate({ url: updateInfo.url, size: updateInfo.size, sha256: updateInfo.sha256 });
        if (r && r.needsPermission) { push({ status: 'needsPermission', version: updateInfo.version }); return false; }
      }
      push({ status: 'ready', version: updateInfo.version });
      await Files.installUpdate();
      return true;
    } catch (e) {
      push({ status: 'error', stage: 'install', version: updateInfo.version, message: String((e && e.message) || e).slice(0, 120) });
      return false;
    }
  }
  // back from Android's "install unknown apps" screen with the switch on: carry on without another tap
  async function resumeAfterPermission() {
    if (updateState.status !== 'needsPermission' || !updateInfo) return;
    try { const r = await Files.canInstallUpdates(); if (r && r.allowed) installUpdate(); } catch (e) { /* an older build: the button still works */ }
  }

  /* ---------- the window.api the page expects ---------- */
  let initData = null;
  const api = {
    init: () => initData,
    setPrefs: (p) => { if (!p || typeof p !== 'object') return; for (const k of Object.keys(p)) if (k in Defaults) prefs[k] = p[k]; prefs.companion = false; savePrefs(); },
    openDialog: async () => { const p = await Files.pick({ mode: 'open' }); return p && p.uri ? rememberOpened(await readAny(mkPath(p.uri, p.name))) : null; },
    pickNative: null,
    fsList: async () => ({ dir: '', entries: [] }), fsMkdir: async () => ({ ok: false }), fsExists: async () => true, fsRemember: () => {},
    pathForFile: () => '',
    openPath: async (p) => rememberOpened(await readAny(p)),
    save: async ({ path, text, force }) => {
      try {
        if (!path) return null;
        if (!force && (await diskChanged(path))) return { conflict: true };
        await writeText(path, text);
        // a cloud app can accept a write and keep the old, longer file: read it back and say so
        try {
          const back = noBom((await Files.read({ uri: uriOf(path) })).text || '');
          if (back !== text) { await ask('Saved, but the file does not match', 'The app that holds this file (Drive, OneDrive or Dropbox) did not store exactly what Quire wrote. Use Save as to keep a copy somewhere else. Your text is still open here.', ['OK']); return null; }
        } catch (e) { /* cannot read back: trust the write */ }
        snapshot(text, true); addRecent(path); kvDel('recovery');
        return { path };
      } catch (e) {
        await ask('Could not save', (e && e.message ? e.message : String(e)) + ' Use Save as (More, Save as) to keep a copy somewhere else. Your text is kept safe in the meantime.', ['OK']);
        return null;
      }
    },
    docChanged: (p) => diskChanged(p),
    snapshotDoc: async ({ text, path }) => {
      try { const t = path ? await Files.read({ uri: uriOf(path) }).then((r) => r.text) : text; const id = idOf(t); if (id) await writeSnapshot(id, t); return true; } catch (e) { return false; }
    },
    autosave: async ({ path, text, force }) => {
      try {
        if (!force && (await diskChanged(path))) return { conflict: true };
        await writeText(path, text); snapshot(text); return { ok: true };
      } catch (e) { return { ok: false }; }
    },
    recoverySave: (text) => { kvSet('recovery', text); },
    recoveryClear: () => { kvDel('recovery'); },
    exportDoc: async ({ format, doc, opts, path: chosen }) => {
      try {
        if (!chosen) return { canceled: true };
        const D = window.DocFmt;
        D.validate(doc);
        let data;
        if (format === 'md') data = new TextEncoder().encode(D.toMarkdown(doc, opts));
        else if (format === 'txt') data = new TextEncoder().encode(D.toPlainText(doc, opts));
        else if (format === 'docx' || format === 'epub') {
          const X = await loadExporters();
          data = format === 'docx' ? await X.toDocx(doc, opts) : X.toEpub(doc, opts);
        } else return { error: 'PDF export is only in the desktop version for now. Export to Word or EPUB here, or print from the Word file.' };
        await Files.write({ uri: uriOf(chosen), base64: toBase64(data instanceof Uint8Array ? data : new Uint8Array(data)) });
        return { path: chosen };
      } catch (e) { return { error: (e && e.message) || String(e) }; }
    },
    companionCheck: async () => ({}), companionWrite: async () => ({ ok: false }), companionRead: async () => null, companionAccept: async () => false, openGdoc: async () => false,
    confirm: ({ message, detail, buttons }) => ask(message, detail, buttons && buttons.length ? buttons : ['OK']),
    error: (message) => ask(message, '', ['OK']).then(() => true),
    toggleFullscreen: async () => false, onFullscreen: () => {}, setTitle: () => {},
    close: () => { if (AppPlugin && AppPlugin.minimizeApp) AppPlugin.minimizeApp(); }, closeNow: () => {},
    showInFolder: () => {},
    diagnostics: async () => {
      const text = ['Quire ' + appVersion + ' (Android)', navigator.userAgent, 'Update state: ' + JSON.stringify(updateState)].join('\n');
      try { await navigator.clipboard.writeText(text); } catch (e) { /* no clipboard */ }
      return text.length;
    },
    appInfo: async () => ({ version: appVersion, kind: 'android', update: updateState }),
    updateCheck: () => checkUpdate(true),
    updateInstall: () => installUpdate(),
    onUpdateState: (cb) => stateCbs.push(cb),
    onUpdateReady: (cb) => readyCbs.push(cb),
    spellInfo: () => Promise.reject(new Error('The phone keyboard checks spelling.')), spellSet: async () => false,
    versionsList: async (id) => {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(id))) return [];
      return (await versionEntries(id)).sort((a, b) => (a.file < b.file ? 1 : -1)).map((v) => ({ file: v.file, time: v.time, name: v.name }));
    },
    versionsSave: async ({ id, text, name }) => { if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(id)) || typeof text !== 'string' || !cleanName(name)) return false; return writeSnapshot(id, text, name); },
    versionsDelete: async (f) => { try { if (!String(f).includes('~')) return false; await tx('versions', 'readwrite', (s) => s.delete(f)); return true; } catch (e) { return false; } },
    versionsRead: async (f) => { try { const v = await tx('versions', 'readonly', (s) => s.get(f)); return v ? v.text : null; } catch (e) { return null; } },
    onSystemTheme: (cb) => { const mq = window.matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', (e) => cb(e.matches)); },
    onFlush: () => {},
    onOpenFile: (cb) => { openCb = cb; if (pendingOpen) { const r = pendingOpen; pendingOpen = null; cb(r); } },
  };
  let openCb = null, pendingOpen = null;
  async function readAny(p) {
    if (/\.docx$/i.test(nameOf(p))) return { path: p, error: 'Word files open in the desktop version of Quire for now. Save it as Markdown or plain text from Word to bring it here.' };
    return readDoc(p);
  }
  async function openFromIntent(f) {
    if (!f || !f.uri) return;
    const r = await readAny(mkPath(f.uri, f.name));
    if (openCb) openCb(r); else pendingOpen = r;
  }

  /* ---------- Android's own file picker stands in for Quire's file browser ---------- */
  window.QuireFiles = {
    pick: async (o, hooks) => {
      if (hooks && hooks.before) hooks.before();
      try {
        const ext = (o.exts && o.exts[0]) || '.draft';
        const r = o.mode === 'save'
          ? await Files.pick({ mode: 'save', name: (o.name || 'Untitled') + ext, mime: MIME[ext.slice(1)] || 'application/octet-stream' })
          : await Files.pick({ mode: 'open' });
        return r && r.uri ? mkPath(r.uri, r.name || ((o.name || 'Untitled') + ext)) : null;
      } catch (e) { return null; } finally { if (hooks && hooks.after) hooks.after(); }
    },
  };
  window.api = api;

  /* ---------- start-up: everything the page asks for synchronously is fetched first ---------- */
  async function ready() {
    try { const i = await Files.appInfo(); appVersion = (i && i.version) || ''; } catch (e) { /* version unknown */ }
    let open = null, recovery = null;
    try {
      const launch = await Files.launchFile();
      if (launch && launch.uri) open = await readAny(mkPath(launch.uri, launch.name));
    } catch (e) { /* no file was handed to us */ }
    if (!open) {
      recovery = (await kvGet('recovery')) || null;
      if (!recovery && prefs.lastPath) { const r = await readDoc(prefs.lastPath); if (r && !r.error) open = r; }
    }
    initData = { version: appVersion, prefs, defaults: Object.assign({}, Defaults, MOBILE_DEFAULTS), systemDark: window.matchMedia('(prefers-color-scheme: dark)').matches, chooser: true, open, recovery, fullscreen: false };
    // tidy the settings that make no sense here
    const hide = () => { ['[data-pref=companion]', '#spellA', '#spellB', '[data-pref=fullscreen]', '#btnFull'].forEach((s) => { const e = document.querySelector(s); const row = e && (e.closest('label,.row') || e); if (row) row.hidden = true; }); };
    window.addEventListener('quire:ready', hide, { once: true });
    if (AppPlugin) {
      AppPlugin.addListener('backButton', () => {
        // Back closes what is open, step by step, and only then tucks the app away
        const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        const open = document.querySelector('#qDialog,#outline:not([hidden]),#notebook:not([hidden]),#settings:not([hidden]),#exportMenu:not([hidden]),#modal:not([hidden]),#findbar:not([hidden]),#tplDlg:not([hidden]),#notePop:not([hidden])');
        if (open || document.body.classList.contains('moreOpen')) { document.body.classList.remove('moreOpen'); document.dispatchEvent(esc); return; }
        if (document.body.classList.contains('reading')) { const b = document.querySelector('#readBack'); if (b) { b.click(); return; } }
        if (AppPlugin.minimizeApp) AppPlugin.minimizeApp();
      });
    }
    // the status and navigation bars take the colour of the page, in light and in dark
    const bars = () => { try { const c = (/(\d+)\D+(\d+)\D+(\d+)/.exec(getComputedStyle(document.body).backgroundColor) || []).slice(1, 4).map((n) => (+n).toString(16).padStart(2, '0')).join(''); if (c.length === 6) Files.setBars({ color: '#' + c, dark: document.body.classList.contains('dark') }); } catch (e) { /* the default bars stay */ } };
    new MutationObserver(bars).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('quire:ready', () => setTimeout(bars, 300), { once: true });
    try { Files.addListener('openFile', (f) => openFromIntent(f)); } catch (e) { /* no listener support */ }
    try { Files.addListener('updateProgress', (p) => { if (updateState.status === 'downloading') push({ status: 'downloading', version: updateState.version, percent: p.percent }); }); } catch (e) { /* no listener support */ }
    const toBackground = () => { try { const a = window.__app; if (a && a.dirty) a.autosave(); } catch (e) { /* nothing to save */ } };
    document.addEventListener('visibilitychange', () => { if (document.hidden) toBackground(); else { window.dispatchEvent(new Event('focus')); resumeAfterPermission(); } }); // leaving: save; back in the app: look for changes made elsewhere
    window.addEventListener('pagehide', toBackground);
    if (AppPlugin) AppPlugin.addListener('appStateChange', (st) => { if (st && st.isActive === false) toBackground(); });
    setTimeout(() => { if (prefs.autoUpdate !== false) checkUpdate(false); }, 8000);
    updTimer = setInterval(() => { if (prefs.autoUpdate !== false && Date.now() - Number(localStorage.getItem('quire.updCheck') || 0) > 6 * 3600 * 1000) checkUpdate(false); }, 30 * 60 * 1000);
  }
  window.QuirePlatform = { ready: ready(), _api: api, _test: { mkPath, uriOf, nameOf, newer, semver } };
})();
