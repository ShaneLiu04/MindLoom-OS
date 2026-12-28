import {BrowserWindow, ipcMain, screen} from 'electron';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const directory = path.dirname(fileURLToPath(import.meta.url));
// The gap leaves room for an input-method bar, which usually sits in this corner.
const GAP = 58, WIDTH = 476, REST = 84, MOST = 680;

// One conversation, reachable from any program. The pill is shown without taking focus, so what was
// selected stays selected; it is read only when a question is about it.
export function capsule({origin, focus}) {
  const url = `${origin}/talk.html`;
  let height = REST;
  const win = new BrowserWindow({width: WIDTH, height, show: false, frame: false, transparent: true, resizable: false, maximizable: false, fullscreenable: false,
    alwaysOnTop: true, skipTaskbar: true, hasShadow: false, title: '灵犀 OS · 对话',
    webPreferences: {preload: path.join(directory, 'capsule-preload.cjs'), partition: `autos-${new URL(origin).port}`, contextIsolation: true, nodeIntegration: false, sandbox: true,
      autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false}});
  const {webContents: page} = win, mine = event => event.sender === page && event.senderFrame === page.mainFrame && page.getURL().split('#')[0] === url;
  win.setAlwaysOnTop(true, 'floating');
  win.removeMenu();
  page.setWindowOpenHandler(() => ({action: 'deny'}));
  for (const event of ['will-navigate', 'will-redirect']) page.on(event, (e, next) => { if (next.split('#')[0] !== url) e.preventDefault(); });
  const place = () => {
    const {workArea: area} = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    win.setBounds({x: area.x + area.width - WIDTH - 14, y: area.y + area.height - height - GAP, width: WIDTH, height});
  };
  const read = async event => {
    if (!mine(event) || !win.isVisible()) return '';
    if (!win.isFocused()) focus.capture();
    return focus.selection().catch(() => '');
  };
  const fit = (event, next) => {
    if (!mine(event) || !Number.isFinite(next)) return;
    const wanted = Math.min(MOST, Math.max(REST, Math.ceil(next) + 16));
    if (wanted === height) return;
    height = wanted;
    place();
  };
  const hide = event => { if (mine(event)) win.hide(); };
  ipcMain.handle('capsule-selection', read);
  ipcMain.on('capsule-size', fit);
  ipcMain.on('capsule-hide', hide);
  win.on('closed', () => { ipcMain.removeHandler('capsule-selection'); ipcMain.off('capsule-size', fit); ipcMain.off('capsule-hide', hide); });
  const ready = win.loadURL(url);
  return {win, permits: (wc, details) => wc === page && win.isVisible() && details.isMainFrame && details.mediaTypes?.every(type => type === 'audio') && page.getURL().split('#')[0] === url,
    async toggle() {
      await ready;
      if (!win.isFocused()) focus.capture();
      place();
      if (!win.isVisible()) win.showInactive();
      page.send('capsule-toggle');
    }, close() { if (!win.isDestroyed()) win.destroy(); }};
}
