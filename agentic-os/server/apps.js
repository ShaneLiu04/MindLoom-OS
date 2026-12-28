import {execFile, spawn} from 'node:child_process';

// Opening a program is the one thing done at once: it changes no file and closing it undoes it.
// Only entries the person already has in the Start menu can be opened, never a path or a command line.
const SKIP = /uninst|卸载|website|faq|documentation|readme|release notes/i;
const SAME = [[/^(?:excel|表格软件|电子表格)$/i, /^excel/i], [/^(?:ppt|powerpoint|幻灯片|演示文稿)$/i, /^powerpoint/i], [/^(?:word|文档软件)$/i, /^word/i],
  [/^(?:浏览器|网页|上网)$/, /^(?:google chrome|microsoft edge|firefox)$/i], [/^(?:记事本|notepad)$/i, /^(?:记事本|notepad)$/i],
  [/^(?:计算器|calculator)$/i, /^(?:计算器|calculator)$/i], [/^(?:画图|paint)$/i, /^(?:画图|paint)$/i], [/^(?:资源管理器|文件夹|文件管理器)$/, /^(?:文件资源管理器|file explorer)$/i]];
const plain = text => String(text).toLowerCase().replace(/[\s\p{P}]|(?:软件|程序|应用|microsoft|微软)/gu, '');

export class Apps {
  #list; #at = 0;
  constructor({read = installed, open = launch, clock = Date.now} = {}) { Object.assign(this, {read, open, clock}); }
  async list() {
    if (!this.#list || this.clock() - this.#at > 600_000) { this.#list = this.read(); this.#at = this.clock(); this.#list.catch(() => { this.#list = null; }); }
    return this.#list;
  }
  async find(name) {
    const apps = (await this.list()).filter(app => !SKIP.test(app.name) && !/^[a-z]+:\/\//i.test(app.id)), alias = SAME.find(([said]) => said.test(name.trim()))?.[1];
    const known = alias && apps.filter(app => alias.test(app.name)), wanted = plain(name);
    if (known?.length) return known[0];
    if (!wanted) return null;
    return apps.find(app => plain(app.name) === wanted) || apps.filter(app => plain(app.name).startsWith(wanted)).sort((a, b) => a.name.length - b.name.length)[0] || null;
  }
  async launch(name) {
    const app = await this.find(name);
    if (app) await this.open(app.id);
    return app;
  }
}
function installed() {
  if (process.platform !== 'win32') return Promise.resolve([]);
  const script = '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | Select-Object Name,AppID | ConvertTo-Json -Compress';
  return new Promise((resolve, reject) => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {windowsHide: true, timeout: 15_000, maxBuffer: 1048576, encoding: 'utf8'},
    (error, out) => { if (error) return reject(error); try { resolve([JSON.parse(out)].flat().map(({Name, AppID}) => ({name: String(Name), id: String(AppID)}))); } catch (bad) { reject(bad); } }));
}
function launch(id) {
  return new Promise((resolve, reject) => {
    const child = spawn('explorer.exe', [`shell:AppsFolder\\${id}`], {detached: true, stdio: 'ignore'});
    child.once('error', reject);
    child.once('spawn', () => { child.unref(); resolve(); });
  });
}
