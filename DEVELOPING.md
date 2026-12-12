# Developing Quire

Notes for working on the app itself. For using it, see [README.md](README.md).

## Run from source

```
npm install
npm start
```

Needs [Node.js](https://nodejs.org) 20 or newer.

## Tests

* `npm test`: quick tests (format, export).
* `npm run test:e2e`: starts the real app and drives it like a person. On Linux without a screen: `xvfb-run -a npm run test:e2e`.
* `npx electron test/pdf-test.js --no-sandbox`: PDF check.

Both `npm test` and the end-to-end tests run on every push and pull request (`.github/workflows/test.yml`).

## Release a new version

1. Change `version` in `package.json` (for example `1.0.1`), commit and push to `main`. The tag in step 2 must be the same number with a `v` in front; the tests fail early with a clear message if it is not.
2. Tag and push the tag:

```
git tag v1.0.1
git push origin v1.0.1
```

The workflow in `.github/workflows/build-windows.yml` runs on any tag starting with `v`. It runs the tests, builds the installers with `npm run dist`, then creates the release and uploads the five files with the `gh` command (the setup, its `.blockmap`, `latest.yml` and the two portables). The upload is a separate step because electron-builder's own publisher can race itself and leave a release half empty. The step fails if fewer than five files end up in the release. Installed copies pick the release up on their own.

Things that must be true for this to work:

* The tag was pushed (`git ls-remote --tags origin` lists it).
* The repository is **public**, otherwise nobody else can download or auto-update.
* Settings, Actions, General, Workflow permissions is set to **Read and write permissions**, so the workflow can create the release.
* The run under the **Actions** tab is green. If it is red, open it and read the failing step.

Auto-update reads the releases of this repository.

## Renaming

The product name and the file extension are separate things on purpose.

* Name shown to the user: `productName` in `package.json` (twice), `<title>` in `renderer/index.html`, `title` in `main.js` and the window title in `renderer/app.js`.
* Keep `appId` (`app.writingapp.editor`) unchanged so the installer treats new versions as an update. Electron stores settings in a folder named after `productName` (`%APPDATA%\Quire`); if you rename the app later, add `app.setName('Quire')` at the top of `main.js` to keep using that folder.
* The icon is `build/icon.svg` (source), `build/icon.ico` (installer and taskbar) and `renderer/icon.png` (window).
* The repository can be renamed at any time; GitHub redirects the old address. Update `repository` and the `publish` section in `package.json` if you do.

## Project layout

```
main.js            window, files, autosave, history, updates, export dialogs
preload.js         the safe bridge between the window and main.js
exporters.js       Word and PDF export
docx-import.js     reads Word files into the document model
shared/doc.js      the .draft format, validation, Markdown and plain-text conversion
renderer/          the writing interface (index.html, style.css, app.js, filebrowser.js, fonts/)
test/run.js        quick tests (format, export):  npm test
test/e2e.js        drives the real app:  npm run test:e2e
test/pdf-test.js   PDF check
exporter-fonts/    static copies of the fonts, embedded into Word files
docs/              screenshots used by the README
to_delete/         (ignored by git) things waiting to be deleted by hand
scratch/           (ignored by git) local scratch files
```

## Format notes

* `.draft` is JSON with one paragraph per line, so Git diffs stay clean. Every file starts with `"format": "draft"` and a version number so newer versions can open older files. Damaged files are repaired as far as possible on open.
* History belongs to the document id, not the file path, so it survives renaming or moving the file. Named versions are stored as `<iso>~<name>.draft` and are never pruned.
* Exports use their own standard spacing, independent of the on-screen spacing settings.
* Chromium ignores `counter-reset: page`, so the PDF title page is printed separately and merged with `pdf-lib`.

## Scenes and journal prompts

`shared/scenes.js` holds the outline logic (templates, where a scene is started, the scene at the caret; unit tested). A planned scene is `{id, title, note, ch}` in `doc.scenes`; the place it begins is a block carrying `sc: <scene id>`, which `domToBlocks` keeps only while that scene exists and only on the first block that has it (Enter copies attributes). `validate` drops marks that point nowhere and `serializeDraft` writes them. `renderer/scenes.js` is the panel and the dot rail and talks to the app through `window.QuireHost`. `shared/journal-prompts.js` and `renderer/prompts.js` are the prompts. The Android build leaves the scene panel and prompts out (`mobile/build-web.js`), but keeps the marks in the data.


## Paragraph marks

A block can carry `st` 1, 2 or 3 (needs work, needs review, done). `validate` accepts only those values and `serializeDraft` writes them through `blockOut`. In the page the mark is a `data-st` attribute: `domToBlocks` reads it, `blocksToHtml` writes it, and `drawMarks` draws a bar (`.smark`) in the `#noteMarks` layer at the left of each marked block, so the bars are never clipped by the line-focus masks. Enter copies attributes onto the new paragraph, so `fixSplitMark` runs after every `insertParagraph` and leaves the mark on the original only. `body.mk-typing` (set on keydown, cleared 1.4 s after the last key) hides the bars while writing. Marks are undone with the text because they are part of the block JSON the history stores. Exports ignore `st`. The code lives in `app.js` (not a module) so Android gets the Mark button and the bars too.

## Typing practice

Optional desktop module, hidden until `practice` is on in Settings. Logic is in `shared/practice-core.js` (levels, block generation, stats, streaks; unit tested) with word lists in `shared/practice-words.js`; the panel is `renderer/practice.js` and `practice.css`. It talks to the app only through `window.QuireHost` (prefs, save, toast, chapter text). Keys are matched by `KeyboardEvent.code` so any layout works; labels come from `navigator.keyboard.getLayoutMap()` with a US fallback. The Android build leaves the module out (`mobile/build-web.js`).

## Android

The phone app is the same page (`renderer/`) wrapped with Capacitor, plus a small native plugin for files and updates.

* `npm run android:web` builds `www/` from `renderer/` and `shared/` (`mobile/build-web.js`), adding `mobile/platform.js`, which gives the page the same `window.api` the desktop app has.
* `npm run android:sync` does that and copies it into `android/`. The Java plugin is `android/app/src/main/java/io/github/jaumepuig98/quire/QuireFilesPlugin.java`.
* `xvfb-run -a node test/mobile.js` runs the page in a phone-sized window with a pretend Capacitor (after `npm run android:web`).
* The CI job `android` builds and signs the APK on every version tag and adds it to the release. Add these repository secrets (Settings, Secrets and variables, Actions): `ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Without them the APK is signed with a debug key and cannot update an APK signed with the real key. Keep a backup of the keystore: if it is lost, nobody can update the app in place.
* Version code is major*10000 + minor*100 + patch, so 1.9.0 is 10900.

## Design and wording

Colours, type, spacing and the voice rules (sentence case, no em dashes, plain verbs) are in [DESIGN.md](DESIGN.md). Icon variants are in `build/` (`icon.svg` dark tile, `icon-light.svg`, `icon-mono.svg`).
