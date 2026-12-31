import {randomUUID} from 'node:crypto';
import {gather, material, PLAN, planGrammar, READ, readGrammar, readPlan, request, verify, wordsOf} from './reader.js';
import {WorkspaceError} from './workspace.js';

// Something the person asked to have done. It goes on while they talk about other things, can be steered
// halfway, survives a restart, and only ever reads: writing its result anywhere is a separate, confirmed act.
const ACTIVE = new Set(['waiting', 'planning', 'finding', 'thinking', 'writing']);
const NAMES = {waiting: '排队', planning: '想清楚要做什么', finding: '找资料', thinking: '边读边判断', writing: '写成品'};
const KEEP = 40;
// A change to the wording alone: what was found and what was concluded still stand.
const WORDING = /短|长|简|详细|正式|客气|口气|语气|口语|轻松|硬|委婉|开头|标题|先说|顺序|分点|感叹号/, CONTENT = /重点|别管|不管|不看|加上|算进|多写点|补充|去掉|删/;
export const refOf = line => ({key: `${line.id}:${line.line}`, id: line.id, hash: line.hash, line: line.line, source: line.source, date: line.date || '', label: line.label});

export class Works {
  #runs = new Map(); #turn = Promise.resolve(); #news = []; #live = new Map();
  constructor({db, root, engine, docs, projects = () => [], habits = null, loop = null, compute = null, clock = Date.now, settled = async () => {}}) {
    Object.assign(this, {db, root, engine, docs, projects, habits, loop, compute, clock, settled});
    this.version = 0;
    db.exec(`CREATE TABLE IF NOT EXISTS autos_works(id TEXT PRIMARY KEY, root TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS works_recent ON autos_works(root,at);
      CREATE TABLE IF NOT EXISTS autos_work_sources(work TEXT NOT NULL, source TEXT NOT NULL, PRIMARY KEY(work,source));
      CREATE TRIGGER IF NOT EXISTS works_cleanup AFTER DELETE ON autos_works BEGIN DELETE FROM autos_work_sources WHERE work=OLD.id; END;
      CREATE TRIGGER IF NOT EXISTS works_withdraw AFTER INSERT ON canvas_denied
        BEGIN DELETE FROM autos_works WHERE id IN (SELECT work FROM autos_work_sources WHERE source=NEW.id); END;`);
  }
  get ready() { return !!this.engine?.available; }
  get busy() { return this.#runs.size > 0; }
  #stored(id) { const row = this.db.prepare('SELECT data FROM autos_works WHERE root=? AND id=?').get(this.root, id); return row ? JSON.parse(row.data) : null; }
  get(id) {
    const live = this.#live.get(id);
    if (live) return live;
    const work = this.#stored(id);
    return work && this.#sound(work);
  }
  list(limit = 12) {
    const saved = this.db.prepare('SELECT id FROM autos_works WHERE root=? ORDER BY at DESC LIMIT ?').all(this.root, limit).map(({id}) => this.get(id));
    return saved.filter(Boolean);
  }
  get current() { return [...this.#live.values()].at(-1) || null; }
  // A result is only as current as the papers under it.
  #sound(work) {
    if (work.status !== 'done') return work;
    const docs = new Map(this.docs().map(d => [d.id, d]));
    const changed = work.sources.filter(s => docs.get(s.id) && docs.get(s.id).hash !== s.hash), gone = work.sources.filter(s => !docs.has(s.id));
    return changed.length || gone.length ? {...work, stale: [...changed, ...gone].map(s => s.name)} : work;
  }
  #save(work) {
    this.version++;
    this.db.exec('SAVEPOINT work_save');
    try {
      this.db.prepare('INSERT INTO autos_works VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET at=excluded.at, data=excluded.data').run(work.id, this.root, work.at, JSON.stringify(work));
      this.db.prepare('DELETE FROM autos_work_sources WHERE work=?').run(work.id);
      const add = this.db.prepare('INSERT OR IGNORE INTO autos_work_sources VALUES(?,?)');
      for (const {id} of [...work.sources, ...work.before?.sources || []]) add.run(work.id, id);
      this.db.prepare('DELETE FROM autos_works WHERE root=? AND id NOT IN (SELECT id FROM autos_works WHERE root=? ORDER BY at DESC LIMIT ?)').run(this.root, this.root, KEEP);
      this.db.exec('RELEASE work_save');
    } catch (error) { this.db.exec('ROLLBACK TO work_save'); this.db.exec('RELEASE work_save'); throw error; }
  }
  begin(goal) {
    if (!this.ready) throw new WorkspaceError('还没有安装阅读模型');
    const work = {id: randomUUID(), goal: goal.slice(0, 240), changes: [], at: this.clock(), status: 'waiting', title: '', lines: [], dropped: 0, sources: [], steps: []};
    this.#start(work);
    return work;
  }
  // A change of mind replaces what is running. What was finished before stays one "撤销" away.
  steer(id, change) {
    const now = this.get(id);
    if (!now) return null;
    this.#stop(id);
    const {stale, ...work} = now;
    if (work.status === 'done') work.before = {title: work.title, lines: work.lines, sources: work.sources, changes: work.changes, at: work.at};
    work.quick = !!change && !!work.plan?.form && work.status === 'done' && !work.stale && WORDING.test(change) && !CONTENT.test(change);
    if (change) work.changes = [...work.changes, change.slice(0, 120)].slice(-8);
    Object.assign(work, {at: this.clock(), status: 'waiting', steps: [], news: null});
    this.#start(work);
    return work;
  }
  back(id) {
    const work = this.get(id);
    if (!work?.before) return null;
    this.#stop(id);
    const {before, stale, ...rest} = work, old = {...rest, ...before, status: 'done', steps: []};
    this.#save(old);
    return old;
  }
  #stop(id) { this.#runs.get(id)?.abort(); this.#runs.delete(id); this.#live.delete(id); this.#news = this.#news.filter(n => n.id !== id); }
  halt(id) {
    const work = this.get(id);
    if (!work) return null;
    const running = ACTIVE.has(work.status);
    this.#stop(id);
    if (running) { Object.assign(work, {status: 'stopped', at: this.clock()}); if (work.process) this.loop?.cancel(work.process); this.#save(work); }
    return running ? work : null;
  }
  remove(id) { this.#stop(id); this.db.prepare('DELETE FROM autos_works WHERE root=? AND id=?').run(this.root, id); this.version++; }
  // Reading has no side effects, so unfinished reading simply goes on after a restart.
  recover() {
    if (!this.ready) return 0;
    const open = this.list(KEEP).filter(w => ACTIVE.has(w.status));
    for (const work of open) this.#start({...work, resumed: true});
    return open.length;
  }
  #start(work) {
    const abort = new AbortController();
    this.#runs.set(work.id, abort);
    this.#live.set(work.id, work);
    this.#save(work);
    this.#turn = this.#turn.then(async () => {
      if (abort.signal.aborted) return;
      const run = () => this.#run(work, abort.signal);
      try { await (this.compute ? this.compute.interactive('reading', run) : run()); }
      catch (error) {
        if (abort.signal.aborted) return;
        Object.assign(work, {status: 'failed', error: error.message});
        this.#end(work, ['这件事没有办成。', `${error.message}。`]);
      } finally {
        if (this.#runs.get(work.id) === abort) { this.#runs.delete(work.id); this.#live.delete(work.id); }
      }
    });
  }
  #step(work, status, detail = '') {
    const last = work.steps.at(-1);
    if (last && last.status === status) last.detail = detail || last.detail;
    else { if (last) last.done = true; work.steps.push({status, name: NAMES[status], detail, done: false}); }
    work.status = status;
    this.#save(work);
  }
  #end(work, say) {
    for (const step of work.steps) step.done = true;
    work.at = this.clock();
    this.#save(work);
    this.#news.push({id: work.id, status: work.status, say});
  }
  async #run(work, signal) {
    const began = this.clock(), {engine} = this;
    if (engine.crowded) throw new Error('内存不足，阅读模型载入不了');
    await this.settled();
    if (engine.loading || !engine.resident) this.#step(work, 'waiting', '阅读模型正在载入');
    await engine.start();
    signal.throwIfAborted();
    const quick = work.quick && work.basis;
    delete work.quick;
    if (!quick) this.#step(work, 'planning');
    const habits = this.habits?.forWork(work) || {rules: [], voice: ''}, goal = [work.goal, ...work.changes].join(' ');
    const plan = quick ? {...work.plan} : readPlan((await engine.complete({system: PLAN, ask: `要办: ${work.goal}${work.changes.map(c => `\n补充: ${c}`).join('')}\n`, grammar: planGrammar, most: 140, signal})).text);
    // Setting something aside takes the person's own word for it.
    plan.avoid = plan.avoid.filter(word => goal.includes(word));
    plan.focus = plan.focus.filter(word => goal.includes(word));
    work.plan = plan;
    if (!quick) this.#step(work, 'finding', plan.look.slice(0, 4).join('、'));
    const lines = gather(this.docs(), {goal, ...plan, projects: this.projects()}).lines;
    signal.throwIfAborted();
    if (!lines.length) {
      const what = wordsOf(plan.look[0] || work.goal)[0] || '这件事';
      Object.assign(work, {status: 'missing', lines: [], sources: [], missing: what});
      return this.#end(work, [`授权的资料里没有找到和“${what}”有关的内容，这件事我没有做。`, '把资料放进工作区，再说一次就行。']);
    }
    work.sources = [...new Map(lines.map(l => [l.id, {id: l.id, hash: l.hash, name: l.source}])).values()];
    if (!quick) this.#step(work, 'finding', `${work.sources.length} 份资料，${lines.length} 行`);
    work.process ??= this.loop?.begin({kind: 'work', origin: 'talk', goal: work.goal, scope: {workId: work.id}}).id;
    const ask = {goal: work.goal, changes: [...work.changes, ...habits.rules.map(r => `习惯：${r}`)], ...plan, voice: habits.voice, brief: /短|精简|简洁|太长|啰嗦|几句话/.test([...work.changes, ...habits.rules].join()) && !/详细|展开|长一点/.test(work.changes.at(-1) || '')};
    const pass = async (kind, status) => {
      this.#step(work, status);
      const kept = [], seen = new Set();
      let title = '', at = 0, dropped = 0;
      const take = raw => {
        const head = /^标题 (.{2,30})$/.exec(raw.trim());
        if (head) { title = head[1].trim(); return; }
        const line = verify(raw, lines, goal);
        if (!line) return;
        if (line.dropped) { work.dropped = ++dropped; return; }
        const key = line.text.replace(/[\s\p{P}]/gu, '');
        if (seen.has(key)) return;
        seen.add(key);
        kept.push(line);
        Object.assign(work, {lines: kept.map(({text, sure, at: from}) => ({text, sure, refs: from.map(n => refOf(lines[n]))})), title: title || work.title, dropped});
        this.version++;
      };
      const {text} = await engine.complete({system: READ, context: material(lines), ask: request(kind, {...ask, done: work.found || []}), grammar: readGrammar(lines.length, {most: ask.brief ? 3 : kind === 'write' ? 6 : 5, title: kind === 'write', brief: ask.brief}), most: 460, signal,
        // Each finished sentence is checked and shown while the next one is being written.
        onText: all => { const rows = all.split('\n'); for (; at < rows.length - 1; at++) take(rows[at]); }});
      const rows = text.split('\n');
      for (; at < rows.length; at++) take(rows[at]);
      return {kept, title};
    };
    work.found = [];
    let out = null;
    const trail = lines.map(l => `${l.id}:${l.line}:${l.hash}`).join();
    if (quick && work.basis.trail === trail) work.found = work.basis.kept;
    else if (plan.judge || !plan.form) { out = await pass(plan.judge ? 'judge' : 'sort', 'thinking'); work.found = out.kept; }
    work.basis = {trail, kept: work.found};
    if (plan.form) out = await pass('write', 'writing');
    delete work.found;
    signal.throwIfAborted();
    // The papers may have moved while they were being read.
    const now = new Map(this.docs().map(d => [d.id, d.hash]));
    if (work.sources.some(s => now.get(s.id) !== s.hash)) {
      if (work.again) throw new Error('资料一直在变，请等保存完再说一次');
      return this.#run(Object.assign(work, {again: true, steps: []}), signal);
    }
    delete work.again;
    const used = new Set(out.kept.flatMap(l => l.at.map(n => lines[n].id)));
    work.sources = work.sources.filter(s => used.has(s.id));
    if (!out.kept.length) { Object.assign(work, {status: 'missing', lines: [], sources: []}); return this.#end(work, ['资料读过了，但没有一句能对上原文，我没有采用。']); }
    Object.assign(work, {status: 'done', ms: this.clock() - began, title: out.title || work.goal.replace(/^(?:请|帮我|麻烦)+/, '').slice(0, 30), form: plan.form});
    if (work.process) {
      this.loop.refs(work.process, out.kept.flatMap(l => l.at.map(n => ({kind: 'document', sourceId: lines[n].id, name: lines[n].source, hash: lines[n].hash, line: lines[n].line, label: lines[n].label}))));
      this.loop.complete(work.process, {summary: `${out.kept.length} 句，${work.sources.length} 份资料`, output: {type: 'work', workId: work.id}});
    }
    this.#end(work, null);
  }
  // Handed over once, when the listener says there is room for it.
  take() { return this.#news.shift() || null; }
  get waiting() { return this.#news.length; }
  view(work) {
    if (!work) return null;
    const {id, goal, changes, status, steps, title, lines, error, stale, missing, resumed} = work;
    return {id, goal, changes, status, active: ACTIVE.has(status), steps, title, lines: lines.length, last: lines.at(-1)?.text || '', draft: ACTIVE.has(status) ? lines : [], error, stale, missing, resumed: !!resumed};
  }
  close() { for (const abort of this.#runs.values()) abort.abort(); this.#runs.clear(); this.engine?.close(); }
}

export async function workFile({title, lines, goal}) {
  const {Document, Packer, Paragraph, TextRun} = await import('docx'), font = 'Microsoft YaHei', clean = v => String(v).replace(/[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu, ' ');
  const cited = [...new Map(lines.flatMap(l => l.refs).map(r => [r.key, r])).values()], mark = r => cited.indexOf(cited.find(c => c.key === r.key)) + 1;
  const run = (text, options = {}) => new TextRun({text: clean(text), font, ...options});
  return Packer.toBuffer(new Document({title: clean(title), creator: 'MindLoom OS', sections: [{children: [
    new Paragraph({spacing: {after: 240}, children: [run(title, {bold: true, size: 36})]}),
    ...lines.map(l => new Paragraph({spacing: {after: 160, line: 360}, children: [run(l.text, {size: 23}), ...l.sure ? [] : [run('（推断）', {size: 18, color: '6E6E73'})], run(` [${l.refs.map(mark).join(', ')}]`, {size: 18, color: '0066D6'})]})),
    new Paragraph({spacing: {before: 360, after: 100}, children: [run('依据', {bold: true, size: 22})]}),
    ...cited.map((r, i) => new Paragraph({spacing: {after: 60}, children: [run(`[${i + 1}] ${r.source} 第 ${r.line} 行：${r.label}`, {size: 18, color: '6E6E73'})]})),
    new Paragraph({spacing: {before: 200}, children: [run(`由灵犀 OS 根据“${goal.slice(0, 80)}”整理。标“推断”的句子不是原文直接写明的。`, {size: 16, color: '86868B'})]})
  ]}]}));
}
