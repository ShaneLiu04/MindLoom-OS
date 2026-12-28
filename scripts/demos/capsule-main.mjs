// The real native desktop with one addition: a line on a local socket runs in the capsule page, so a synthetic voice can speak.
import {app, BrowserWindow} from 'electron';
import {createInterface} from 'node:readline';
import net from 'node:net';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

process.argv.push('--system', '--native');
app.setPath('userData', path.join(process.env.AUTOS_DESKTOP_HOME, 'profile'));
app.whenReady().then(async () => {
  let page;
  while (!page) {
    await delay(150);
    page = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().includes('/talk.html') && w.isAlwaysOnTop())?.webContents;
  }
  while (page.isLoading()) await delay(100);
  const pill = BrowserWindow.fromWebContents(page);
  for (const win of BrowserWindow.getAllWindows()) if (win !== pill) { win.hide(); win.on('show', () => win.hide()); }
  // Electron has no usable stdin on Windows.
  net.createServer(socket => {
    const reply = value => socket.write(JSON.stringify(value) + '\n');
    createInterface({input: socket}).on('line', async line => {
    const {js, state} = JSON.parse(line);
    try { reply({value: state ? {focused: pill.isFocused(), visible: pill.isVisible()} : await page.executeJavaScript(js, true) ?? null}); }
    catch (error) { reply({error: error.message}); }
    }).on('close', () => app.quit());
  }).listen(Number(process.env.CAPSULE_PORT), '127.0.0.1');
});
await import('../../agentic-os/desktop/main.js');
