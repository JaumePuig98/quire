// Packs the writing page for the Android app into www/. Run: node mobile/build-web.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const www = path.join(root, 'www');
fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, 'shared'), { recursive: true });
const cp = (a, b) => fs.cpSync(path.join(root, a), path.join(www, b), { recursive: true });

for (const f of ['app.js', 'style.css', 'touch.css', 'touch.js', 'tour.js', 'tour.css', 'icon.png']) cp('renderer/' + f, f);
cp('renderer/fonts', 'fonts');
for (const f of fs.readdirSync(path.join(root, 'shared'))) if (!/^practice-/.test(f)) cp('shared/' + f, 'shared/' + f); // the typing practice is a desktop keyboard thing
cp('mobile/platform.js', 'platform.js');
// Capacitor's own script: it is what turns the phone's native plugins into objects the page can call
fs.copyFileSync(path.join(root, 'node_modules/@capacitor/core/dist/capacitor.js'), path.join(www, 'capacitor.js'));

let html = fs.readFileSync(path.join(root, 'renderer/index.html'), 'utf8');
html = html.replace(/\.\.\/shared\//g, 'shared/');
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '<meta http-equiv="Content-Security-Policy" content="default-src \'self\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: blob:; font-src \'self\'; connect-src \'self\' https://api.github.com">');
html = html.replace('<script src="filebrowser.js"></script>\n', '');
html = html.replace('<script src="app.js"></script>\n', '');
html = html.replace('<script src="touch.js"></script>', '').replace('<script src="tour.js"></script>\n', '').replace('<script src="tour.js"></script>', '');
html = html.replace(/<link rel="stylesheet" href="scenes.css">\n?/, '').replace(/<script src="scenes.js"><\/script>\n?/, '').replace(/<script src="prompts.js"><\/script>\n?/, '');
html = html.replace(/<link rel="stylesheet" href="practice.css">\n?/, '').replace(/<script src="(\.\.\/|)(shared\/)?practice[^"]*"><\/script>\n?/g, '');
const boot = [
  '<script src="shared/prefs.js"></script>',
  '<script src="capacitor.js"></script>',
  '<script src="platform.js"></script>',
  '<script src="boot.js"></script>',
].join('\n');
html = html.replace('</body>', boot + '\n</body>');
fs.writeFileSync(path.join(www, 'index.html'), html);
// the app starts only after the platform has read its files and settings (the page asks for them synchronously)
fs.writeFileSync(path.join(www, 'boot.js'), `(function(){
  var load = function (src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error(src)); }; document.body.appendChild(s); }); };
  window.QuirePlatform.ready.then(function () { return load('app.js'); }).then(function () { return load('tour.js'); }).then(function () { return load('touch.js'); }).then(function () { window.dispatchEvent(new Event('quire:ready')); })
    .catch(function (e) { document.body.insertAdjacentHTML('beforeend', '<pre style="padding:20px;white-space:pre-wrap">Quire could not start: ' + String(e && e.message || e).replace(/</g, '&lt;') + '</pre>'); });
})();
`);

// Word and EPUB writers
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'export-entry.js')], bundle: true, minify: true, platform: 'browser', format: 'iife',
  outfile: path.join(www, 'exporters.bundle.js'), logLevel: 'error', target: 'chrome100',
  define: { 'process.env.NODE_ENV': '"production"', global: 'window' },
  alias: { fs: path.join(__dirname, 'stubs/empty.js'), path: path.join(__dirname, 'stubs/empty.js'), url: path.join(__dirname, 'stubs/empty.js'), os: path.join(__dirname, 'stubs/empty.js'), electron: path.join(__dirname, 'stubs/empty.js'), zlib: path.join(__dirname, 'stubs/zlib.js'), crypto: path.join(__dirname, 'stubs/crypto.js') },
  inject: [path.join(__dirname, 'stubs/buffer-inject.js')],
});
console.log('www ready');
