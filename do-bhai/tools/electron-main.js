const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
Menu.setApplicationMenu(null);
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 1440, height: 900, backgroundColor: '#16120e', title: 'Do Bhai — The Invisible City', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true } });
  win.maximize();
  win.loadFile(path.join(__dirname, 'game', 'index.html'));
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
});
app.on('window-all-closed', () => app.quit());
