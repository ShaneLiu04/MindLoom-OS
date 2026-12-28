// Native window: Talk may open a focused microphone, never a camera, and lets go of it on leave.
import {app, BrowserWindow} from 'electron';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'autos-talk-'));
process.argv.push('--system', '--native');
Object.assign(process.env, {AUTOS_DESKTOP_HOME: root, AUTOS_HOTKEY: 'Ctrl+Alt+Shift+F11'});
app.setPath('userData', path.join(root, 'profile'));
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
setTimeout(() => { console.error('timed out'); app.exit(1); }, 60000);

async function wait(test, label) {
  for (let i = 0; i < 300; i++) {
    const value = await test();
    if (value) return value;
    await delay(100);
  }
  throw new Error('Waiting for ' + label);
}
app.whenReady().then(async () => {
  let code = 1;
  try {
    const win = await wait(() => BrowserWindow.getAllWindows().find(w => w.isVisible() && w.webContents.getURL().startsWith('http://127.0.0.1:')), 'workspace');
    const page = win.webContents, run = js => page.executeJavaScript(js, true);
    const ask = wanted => run(`navigator.mediaDevices.getUserMedia(${wanted}).then(s=>{s.getTracks().forEach(t=>t.stop());return 'granted'},e=>e.name)`);
    win.focus();
    assert.equal(await ask('{audio:true}'), 'NotAllowedError', 'home has no microphone');
    await run(`document.querySelector('#autos-dock a[href="/talk.html"]').click()`);
    await wait(async () => !page.isLoading() && await run(`!!document.querySelector('#starters button')`), 'talk page');
    win.focus();
    assert.equal(await ask('{video:true}'), 'NotAllowedError', 'no camera');
    await run(`document.querySelector('#orb').click()`);
    await wait(() => run(`document.querySelector('#orb').getAttribute('aria-label')==='结束聆听'`), 'listening');
    await run(`document.querySelector('#autos-dock a[href="/loop.html"]').click()`);
    await wait(async () => page.getURL().endsWith('/loop.html') && !page.isLoading() && await run(`!!document.querySelector('#stats b')`), 'closed loop page');
    assert.equal(await ask('{audio:true}'), 'NotAllowedError', 'microphone stays with Talk');
    console.log('Native talk PASS: focused audio only, no camera, closed on leave, loop page reachable');
    code = 0;
  } catch (error) { console.error(error); }
  app.exit(code);
});
await import('../agentic-os/desktop/main.js');
