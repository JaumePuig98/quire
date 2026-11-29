// Opens the Android build (www/) in a phone-sized window with a pretend Capacitor, for test/mobile.js.
const { app, BrowserWindow } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('no-sandbox');
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 390, height: 780, show: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: false, nodeIntegration: false } });
  win.loadFile(path.join(__dirname, '..', '..', 'www', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
