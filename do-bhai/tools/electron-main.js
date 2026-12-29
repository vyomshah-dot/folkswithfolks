const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
Menu.setApplicationMenu(null);
app.commandLine.appendSwitch('force_high_performance_gpu');   // laptops: use the real graphics card
if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#16120e', title: 'Do Bhai — The Invisible City', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true } });
  win.maximize();
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
  win.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') win.reload(); });   // autosave brings the player back
  app.on('second-instance', () => { if (win.isMinimized()) win.restore(); win.focus(); });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
});
app.on('window-all-closed', () => app.quit());
