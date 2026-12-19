// A pretend Capacitor with a pretend QuireFiles plugin: files live in memory, so the test can see what the app saved.
const files = {};      // uri -> { text, mtime }
const state = { nextPick: null, writes: [], reads: 0, installs: 0, downloads: 0, permission: true, corrupt: false, launch: null, minimized: 0 };
const listeners = {};
const plugins = {
  QuireFiles: {
    pick: async () => { const p = state.nextPick; state.nextPick = null; return p || {}; },
    read: async ({ uri }) => { state.reads++; const f = files[uri]; if (!f) throw new Error('missing'); return { text: f.text, size: new TextEncoder().encode(f.text).length, mtime: f.mtime }; },
    stat: async ({ uri }) => { const f = files[uri]; return f ? { exists: true, mtime: f.mtime, size: new TextEncoder().encode(f.text).length } : { exists: false }; },
    write: async ({ uri, text, base64 }) => { const f = files[uri] || (files[uri] = { text: '', mtime: 0 }); f.text = text !== undefined ? text + (state.corrupt ? 'X' : '') : '[binary ' + base64.length + ']'; f.mtime = Date.now() + state.writes.length; state.writes.push(uri); return { mtime: f.mtime, size: new TextEncoder().encode(f.text).length }; },
    setBars: async () => {},
    launchFile: async () => { const l = state.launch; state.launch = null; return l || {}; },
    appInfo: async () => ({ version: '1.0.0' }),
    downloadUpdate: async () => { if (state.failDownload) throw new Error('The download failed (503).'); if (!state.permission) return { needsPermission: true }; state.downloads++; (listeners.updateProgress || []).forEach((cb) => cb({ percent: 50 })); return { ok: true }; },
    installUpdate: async () => { state.installs++; },
    canInstallUpdates: async () => ({ allowed: !!state.permission }),
    addListener: (n, cb) => { (listeners[n] = listeners[n] || []).push(cb); },
  },
  App: { addListener: (n, cb) => { (listeners['app:' + n] = listeners['app:' + n] || []).push(cb); }, minimizeApp: async () => { state.minimized++; } },
};
// the real capacitor.js is loaded by the page too and would replace this, so the pretend one stays put
const pretendCap = {};
for (const [k, v] of Object.entries({ registerPlugin: (n) => plugins[n], isNativePlatform: () => true })) Object.defineProperty(pretendCap, k, { get: () => v, set: () => {}, configurable: true, enumerable: true });
Object.defineProperty(window, 'Capacitor', { get: () => pretendCap, set: () => {}, configurable: true });
window.__mock = { files, state, listeners };
// a pretend GitHub
window.__release = { tag_name: 'v1.2.0', draft: false, prerelease: false, assets: [{ name: 'Quire-1.2.0.apk', browser_download_url: 'https://github.com/JaumePuig98/quire/releases/download/v1.2.0/Quire-1.2.0.apk', size: 1000, digest: 'sha256:abc' }] };
window.fetch = async (url) => ({ ok: true, status: 200, json: async () => [window.__release] });
