// Checks the Android build in a phone-sized window with a pretend Capacitor.   xvfb-run -a node test/mobile.js   (after npm run android:web)
const { _electron: electron } = require('playwright-core');
const path = require('path');
const D = require('../shared/doc.js');
let failed = 0;
const ok = (c, m) => { if (c) console.log('ok   ' + m); else { failed++; console.log('FAIL ' + m); } };
(async () => {
  const app = await electron.launch({ args: [path.join(__dirname, 'mobile', 'main.js'), '--no-sandbox', '--disable-gpu', '--user-data-dir=' + require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'quire-mob-'))] });
  const page = await app.firstWindow();
  page.on('console', (m) => { if (process.env.V) console.log('  console:', m.text()); });
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.waitForSelector('#editor', { timeout: 15000 });
  await page.waitForFunction(() => window.__app && document.body.classList.contains('touch'));
  try {
    await page.click('text=Not now', { timeout: 8000 });
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.body.classList.contains('touch')), 'phone layout is on');
    ok(await page.evaluate(() => window.api.appInfo().then((i) => i.kind === 'android')), 'app reports Android');
    // the tour works on the phone, with the phone wording and no shortcut chips
    ok(await page.evaluate(() => !!window.QuireTour && window.QuireTour.steps === 10), 'the tour is loaded on the phone');
    await page.evaluate(() => window.QuireTour.start()); await page.waitForTimeout(200);
    ok(await page.evaluate(() => !document.querySelector('#tour').hidden && document.querySelector('#tourKeys').hidden), 'the tour opens without shortcut chips');
    await page.evaluate(() => { for (let k = 0; k < 2; k++) document.querySelector('#tourNext').click(); });
    ok(await page.evaluate(() => /Tap the top of the screen/.test(document.querySelector('#tourText').textContent)), 'the phone wording is used');
    await page.evaluate(() => window.QuireTour.close());

    // open a file from "Drive", edit it, save in place
    const d = D.newDoc(); d.chapters[0].blocks = [{ t: 'p', runs: [{ text: 'Hello from the cloud.' }] }];
    const text = D.serializeDraft(d);
    await page.evaluate((t) => { __mock.files['content://drive/1'] = { text: t, mtime: 1000 }; __mock.state.nextPick = { uri: 'content://drive/1', name: 'Book.draft' }; }, text);
    await page.click('#btnOpen', { force: true }).catch(async () => { await page.evaluate(() => document.querySelector('#btnOpen').click()); });
    await page.waitForFunction(() => /Hello from the cloud/.test(document.querySelector('#editor').innerText), null, { timeout: 8000 });
    ok(true, 'opened a file through the picker');
    await page.evaluate(() => { document.querySelector('#editor').focus(); });
    ok(await page.evaluate(() => document.body.classList.contains('kb')), 'formatting strip shows while writing');
    await page.keyboard.press('Control+End');
    await page.keyboard.type(' More words.');
    await page.waitForTimeout(3600);
    const w = await page.evaluate(() => __mock.state.writes.length);
    ok(w >= 1, 'autosave wrote back to the same file');
    ok(await page.evaluate(() => /More words/.test(__mock.files['content://drive/1'].text)), 'the cloud copy has the new text');
    ok(await page.evaluate(() => Object.keys(__mock.files).length === 1), 'no stray copies were made');

    // changed elsewhere: asks before overwriting
    await page.evaluate(() => { const f = __mock.files['content://drive/1']; f.text = f.text.replace('More words.', 'Edited elsewhere.'); f.mtime += 5000; });
    ok(await page.evaluate(() => window.api.docChanged('content://drive/1#/Book.draft')), 'detects a change made elsewhere');

    // a download address that is not this project's releases is ignored
    await page.evaluate(() => { __release.assets[0].browser_download_url = 'https://evil.example/Quire-9.9.9.apk'; __release.tag_name = 'v9.9.9'; });
    const bad = await page.evaluate(() => window.api.updateCheck());
    ok(bad.status === 'current', 'a release asset from another address is not offered');
    await page.evaluate(() => { __release.assets[0].browser_download_url = 'https://github.com/JaumePuig98/quire/releases/download/v1.2.0/Quire-1.2.0.apk'; __release.tag_name = 'v1.2.0'; });

    // update flow
    const st = await page.evaluate(() => window.api.updateCheck());
    ok(st.status === 'available' && st.version === '1.2.0', 'finds the newer release');
    // a failed download says so and can be tried again
    await page.evaluate(() => { __mock.state.failDownload = true; });
    await page.evaluate(() => window.api.updateInstall());
    const failed1 = await page.evaluate(() => window.api.appInfo().then((i) => i.update));
    ok(failed1.status === 'error' && failed1.stage === 'install' && /503/.test(failed1.message), 'a failed download is reported as a download problem');
    await page.evaluate(() => { __mock.state.failDownload = false; __mock.state.permission = false; });
    await page.evaluate(() => window.api.updateInstall());
    ok((await page.evaluate(() => window.api.appInfo().then((i) => i.update.status))) === 'needsPermission', 'asks for the install permission first');
    // back from Android's settings with the switch on: it carries on by itself
    await page.evaluate(() => { __mock.state.permission = true; document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForFunction(() => __mock.state.installs >= 1, null, { timeout: 5000 });
    ok(await page.evaluate(() => __mock.state.downloads === 1 && __mock.state.installs === 1), 'coming back with the permission on downloads and opens the installer without another tap');
    await page.evaluate(() => window.api.updateInstall());
    ok(await page.evaluate(() => __mock.state.downloads === 1 && __mock.state.installs >= 1), 'a downloaded update is not downloaded twice');
    await page.evaluate(() => { __mock.state.permission = false; });
    const again = await page.evaluate(async () => { const a = await window.api.updateCheck(); return a; });
    ok(again.status === 'available' || again.status === 'ready', 'update stays offered');


    // leaving the app saves at once
    await page.evaluate(() => window.api.openPath('content://drive/1#/Book.draft')); // the outside change is accepted for this check
    const w0 = await page.evaluate(() => __mock.state.writes.length);
    await page.evaluate(() => { document.querySelector('#editor').focus(); });
    await page.keyboard.press('Control+End'); await page.keyboard.type(' leaving');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(900);
    ok(await page.evaluate((n) => __mock.state.writes.length > n && /leaving/.test(__mock.files['content://drive/1'].text), w0), 'going to the background saves straight away');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); });

    // a cloud app that stores something different is reported
    await page.evaluate(() => { __mock.state.corrupt = true; });
    const sv = page.evaluate(() => window.api.save({ path: 'content://drive/1#/Book.draft', text: window.__mock.files['content://drive/1'].text, force: true }));
    await page.waitForSelector('#qDialog', { timeout: 5000 });
    ok(true, 'a save that does not read back the same is reported');
    await page.click('#qDialog button');
    ok((await sv) === null, 'and is not counted as saved');
    await page.evaluate(() => { __mock.state.corrupt = false; });

    // menu from the top edge, More row
    await page.evaluate(() => document.body.classList.add('idle'));
    await page.evaluate(() => { const o = { bubbles: true, pointerType: 'touch', clientX: 100, clientY: 10 }; document.dispatchEvent(new PointerEvent('pointerdown', o)); document.dispatchEvent(new PointerEvent('pointerup', o)); });
    ok(await page.evaluate(() => !document.body.classList.contains('idle')), 'tapping the top edge brings the menu back');
    await page.evaluate(() => document.querySelector('#btnMore').click());
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('#btnSettings')).display !== 'none'), 'More shows the extra buttons');
    ok(await page.evaluate(() => { const y = (id) => document.querySelector(id).getBoundingClientRect().top; return y('#btnChapters') === y('#btnOpen') && y('#btnOpen') === y('#btnSave') && y('#btnSave') === y('#btnMore') && y('#btnNew') > y('#btnMore'); }), 'the main buttons share the first row, the extras the second');
    await page.evaluate(() => document.querySelector('#btnMore').click());
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('#btnSettings')).display === 'none'), 'More hides them again');


    // Word export through the pretend picker, history, back button
    const x = await page.evaluate(async () => { __mock.files['content://out/1'] = { text: '', mtime: 1 }; return window.api.exportDoc({ format: 'docx', doc: window.__app.doc, opts: {}, path: 'content://out/1#/Book.docx' }); });
    ok(x && x.path && !x.error && await page.evaluate(() => /binary/.test(__mock.files['content://out/1'].text)), 'Word export writes through the picker');
    const e2 = await page.evaluate(() => window.api.exportDoc({ format: 'epub', doc: window.__app.doc, opts: {}, path: 'content://out/1#/Book.epub' }));
    ok(e2 && !e2.error, 'EPUB export works');
    const pdf = await page.evaluate(() => window.api.exportDoc({ format: 'pdf', doc: window.__app.doc, opts: {}, path: 'content://out/1#/Book.pdf' }));
    ok(pdf && /desktop/.test(pdf.error || ''), 'PDF says it is desktop only');
    ok(await page.evaluate(async () => { const id = window.__app.doc.id; await window.api.versionsSave({ id, text: 'x', name: 'Mine' }); const l = await window.api.versionsList(id); return l.some((v) => v.name === 'Mine'); }), 'named history versions are kept');
    await page.evaluate(() => document.querySelector('#editor').focus());
    await page.evaluate(() => { __mock.listeners['app:backButton'].forEach((cb) => cb()); });
    ok(await page.evaluate(() => __mock.state.minimized >= 1), 'back with nothing open tucks the app away');

    // soft keyboard: Enter arrives as beforeinput only
    await page.evaluate(() => { const ed = document.querySelector('#editor'); ed.focus(); });
    await page.keyboard.press('Control+End'); await page.keyboard.press('Enter');
    await page.keyboard.type('> A quoted line');
    await page.waitForTimeout(200);
    await page.evaluate(() => { const ed = document.querySelector('#editor'); ed.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertParagraph', bubbles: true, cancelable: true })); });
    await page.keyboard.type('second line');
    await page.waitForTimeout(300);
    const qt = await page.evaluate(() => { window.__app.syncFromDom(); const c = window.__app.doc.chapters[window.__app.cur]; return c.blocks.slice(-2).map((b) => b.t + ':' + b.runs.map((r) => r.text).join('')); });
    ok(qt.length === 2 && qt.every((t) => t.startsWith('quote:')), 'Enter from a phone keyboard stays inside a quote (' + qt.join(' | ') + ')');
    ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors[0] : ''));
  } catch (e) { failed++; console.log('FAIL exception ' + e.message); }
  await app.close();
  console.log(failed ? failed + ' failed' : 'all passed');
  process.exit(failed ? 1 : 0);
})();
