import {randomUUID} from 'node:crypto';
import {linesOf} from './reader.js';
import {WorkspaceError} from './workspace.js';

// What the system has learned about how one person likes things done. Everything here was agreed to out
// loud or by hand, is shown in plain words, and can be switched off or forgotten one by one.
const SEEN = [[/短|精简|简洁|啰嗦|太长/, '写得短一些'], [/正式|客气/, '口气正式一些'], [/口语|随意|轻松/, '口气轻松一些'], [/结论.{0,4}(?:前|先)|先说结论/, '先说结论，再说过程'], [/表格|列成表/, '能用表格就用表格']];
const ASK_AT = 3;

export class Habits {
  constructor({db, root, docs, clock = Date.now}) {
    Object.assign(this, {db, root, docs, clock});
    db.exec(`CREATE TABLE IF NOT EXISTS autos_habits(id TEXT PRIMARY KEY, root TEXT NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, source TEXT, active INTEGER NOT NULL DEFAULT 1, uses INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS habits_once ON autos_habits(root,kind,text);
      CREATE TRIGGER IF NOT EXISTS habits_withdraw AFTER INSERT ON canvas_denied BEGIN DELETE FROM autos_habits WHERE source=NEW.id; END;`);
  }
  list() {
    return this.db.prepare("SELECT id,kind,text,source,active,uses,at FROM autos_habits WHERE root=? AND kind<>'seen' ORDER BY at DESC").all(this.root)
      .map(h => ({...h, active: !!h.active, ...h.kind === 'style' ? {sample: this.#sample(h.source).slice(0, 3)} : {}}));
  }
  #put(kind, text, source = null) {
    this.db.prepare('INSERT INTO autos_habits(id,root,kind,text,source,at) VALUES(?,?,?,?,?,?) ON CONFLICT(root,kind,text) DO UPDATE SET active=1, source=excluded.source, at=excluded.at').run(randomUUID(), this.root, kind, text, source, this.clock());
  }
  rule(text) {
    const words = String(text).trim().slice(0, 60);
    if (words.length < 2 || /\p{Cc}/u.test(words)) throw new WorkspaceError('请说清楚要记住什么习惯');
    if (this.list().filter(h => h.kind === 'rule').length >= 12) throw new WorkspaceError('习惯最多记 12 条，请先忘掉一条');
    this.#put('rule', words);
  }
  find(name) {
    const words = name.replace(/[\s\p{P}]|的?(?:写法|口吻|风格|文风)$/gu, '');
    return words.length < 2 ? [] : this.docs().filter(d => !d.media).filter(d => { const base = d.name.split('/').at(-1).replace(/\.\w+$/, ''); return base.includes(words) || words.includes(base); });
  }
  style(id) {
    const doc = this.docs().find(d => d.id === id);
    if (!doc || linesOf(doc).length < 3) throw new WorkspaceError('这份资料太短，学不到写法');
    this.db.prepare("DELETE FROM autos_habits WHERE root=? AND kind='style'").run(this.root); // one voice at a time
    this.#put('style', doc.name, id);
  }
  // Read from the file each time: an edited sample teaches the new wording, a revoked one teaches nothing.
  #sample(id) { const doc = this.docs().find(d => d.id === id); return doc ? linesOf(doc).slice(0, 8).map(l => l.text.slice(0, 90)) : []; }
  forWork({goal, changes = []}) {
    const on = this.list().filter(h => h.active), style = on.find(h => h.kind === 'style'), voice = style ? this.#sample(style.source).join('\n') : '';
    const said = [goal, ...changes].join(' ');
    // Today's words win over last month's habit.
    const rules = on.filter(h => h.kind === 'rule' && !(/详细|展开|长一点/.test(said) && /短|简/.test(h.text))).map(h => h.text);
    if (on.length) this.db.prepare(`UPDATE autos_habits SET uses=uses+1 WHERE root=? AND active=1 AND kind<>'seen'`).run(this.root);
    return {rules, voice};
  }
  // The same correction three times is a habit. It is offered once and never assumed.
  notice(text) {
    const found = SEEN.find(([words]) => words.test(text))?.[1];
    if (!found || this.db.prepare("SELECT 1 FROM autos_habits WHERE root=? AND kind='rule' AND text=?").get(this.root, found)) return null;
    this.db.prepare("INSERT INTO autos_habits(id,root,kind,text,uses,at) VALUES(?,?,'seen',?,1,?) ON CONFLICT(root,kind,text) DO UPDATE SET uses=uses+1").run(randomUUID(), this.root, found, this.clock());
    return this.db.prepare("SELECT uses FROM autos_habits WHERE root=? AND kind='seen' AND text=?").get(this.root, found).uses === ASK_AT ? found : null;
  }
  command({action, id, text, active}) {
    if (action === 'rule') this.rule(text);
    else if (action === 'style') this.style(id);
    else if (action === 'forget') this.db.prepare('DELETE FROM autos_habits WHERE root=? AND id=?').run(this.root, String(id));
    else if (action === 'switch' && typeof active === 'boolean') this.db.prepare('UPDATE autos_habits SET active=? WHERE root=? AND id=?').run(Number(active), this.root, String(id));
    else throw new WorkspaceError('未知的习惯操作');
    return this.list();
  }
}
