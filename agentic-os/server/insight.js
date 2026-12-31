import {linesOf, material, READ, readGrammar, request, verify} from './reader.js';
import {refOf} from './works.js';

// Time nobody is using. New papers are read and new pictures looked at, one at a time, and the work stops
// between two of them as soon as somebody speaks. What is learned belongs to one version of one source.
const QUIET = 20_000, LINES = 240;
const file = name => name.split('/').at(-1).replace(/\.\w+$/, '');
const LOOK = '用一句中文描述画面里能看到的人、物、场景和天气，30 字以内。只写看得见的，不猜地点、姓名和原因。';

export class Insight {
  #busy = null; #last = Date.now(); #abort = null; #tried = new Map();
  constructor({db, root, docs, engine = null, eyes = null, poster = null, compute = null, works = null, clock = Date.now}) {
    Object.assign(this, {db, root, docs, engine, eyes, poster, compute, works, clock});
    db.exec(`CREATE TABLE IF NOT EXISTS autos_notes(root TEXT NOT NULL, source TEXT NOT NULL, part TEXT NOT NULL, hash TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(root,source,part));
      CREATE TABLE IF NOT EXISTS autos_seen(root TEXT NOT NULL, source TEXT NOT NULL, hash TEXT NOT NULL, name TEXT NOT NULL, lines TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(root,source));
      CREATE TRIGGER IF NOT EXISTS notes_withdraw AFTER INSERT ON canvas_denied BEGIN DELETE FROM autos_notes WHERE source=NEW.id; DELETE FROM autos_seen WHERE source=NEW.id; END;`);
  }
  touch() { this.#last = Date.now(); this.#abort?.abort(); }
  get reading() { return this.#busy; }
  #note(source, part, hash) { const row = this.db.prepare('SELECT body FROM autos_notes WHERE root=? AND source=? AND part=? AND hash=?').get(this.root, source, part, hash); return row ? JSON.parse(row.body) : null; }
  #put(source, part, hash, body) { this.db.prepare('INSERT OR REPLACE INTO autos_notes VALUES(?,?,?,?,?,?)').run(this.root, source, part, hash, JSON.stringify(body), this.clock()); }
  digest(doc) { return this.#note(doc.id, 'digest', doc.hash); }
  caption(item) { return this.#note(item.id, `@${item.start}`, item.hash)?.text || ''; }
  captions() {
    const now = new Map(this.docs().filter(d => d.media).map(d => [d.id, d.hash]));
    return this.db.prepare("SELECT source,part,hash,body FROM autos_notes WHERE root=? AND part LIKE '@%'").all(this.root).filter(n => now.get(n.source) === n.hash).map(n => ({id: n.source, hash: n.hash, start: Number(n.part.slice(1)), text: JSON.parse(n.body).text}));
  }
  #next() {
    const fresh = key => (this.#tried.get(key) || 0) < 2;
    if (this.engine?.available && !this.engine.crowded) for (const doc of this.docs()) {
      const key = doc.id + doc.hash;
      if (!doc.media && fresh(key) && linesOf(doc).length >= 5 && !/\.[ct]sv$/i.test(doc.name) && !this.digest(doc)) return {key, name: doc.name, run: signal => this.#read(doc, signal)};
    }
    if (this.eyes?.available && !this.eyes.crowded && this.poster) for (const doc of this.docs()) for (const scene of doc.media?.scenes || []) {
      const item = {id: doc.id, hash: doc.hash, start: scene.start, kind: doc.media.kind, name: doc.name}, key = doc.id + doc.hash + scene.start;
      if (fresh(key) && !this.caption(item)) return {key, name: doc.name, run: signal => this.#see(item, signal)};
    }
    return null;
  }
  async #read(doc, signal) {
    const lines = linesOf(doc).slice(0, 60), ask = {goal: `了解《${file(doc.name)}》最重要的三件事`};
    const {text} = await this.engine.complete({system: READ, context: material(lines), ask: request('sort', ask), grammar: readGrammar(lines.length, {most: 3}), most: 240, signal});
    const kept = text.split('\n').map(raw => verify(raw, lines)).filter(l => l && !l.dropped).map(({text, sure, at}) => ({text, sure, refs: at.map(n => refOf(lines[n]))}));
    if (kept.length) this.#put(doc.id, 'digest', doc.hash, {lines: kept, by: this.engine.name});
  }
  async #see(item, signal) {
    const {jpeg} = await this.poster(item);
    const text = (await this.eyes.look({jpeg, ask: LOOK, signal})).split('\n')[0].replace(/^(?:画面|图片|图)(?:里|中|上)?(?:是|有|显示)?[：:，]?/, '').trim().slice(0, 60);
    if (text.length >= 4 && !/\p{Cc}/u.test(text)) this.#put(item.id, `@${item.start}`, item.hash, {text, by: this.eyes.name});
  }
  // One piece at a time. Returns what it worked on, or null when it should not or need not.
  async tick(force = false) {
    if (this.#busy || this.works?.busy || !force && (Date.now() - this.#last < QUIET || this.compute && !this.compute.canStart())) return null;
    const job = this.#next();
    if (!job) return null;
    this.#busy = job.name;
    this.#abort = new AbortController();
    try {
      const run = () => job.run(this.#abort.signal);
      await (this.compute ? this.compute.background('insight', run) : run());
      this.#tried.set(job.key, (this.#tried.get(job.key) || 0) + 1);
    } catch { if (!this.#abort.signal.aborted) this.#tried.set(job.key, (this.#tried.get(job.key) || 0) + 1); }
    finally { this.#busy = this.#abort = null; }
    return job.name;
  }
  progress() {
    const docs = this.docs().filter(d => !d.media && linesOf(d).length >= 5 && !/\.[ct]sv$/i.test(d.name)), shots = this.docs().filter(d => d.media).reduce((n, d) => n + d.media.scenes.length, 0);
    return {papers: docs.length, read: docs.filter(d => this.digest(d)).length, shots, seen: this.captions().length, now: this.#busy};
  }

  // ---- what is different since the person last looked
  #seen() { return new Map(this.db.prepare('SELECT source,hash,name,lines FROM autos_seen WHERE root=?').all(this.root).map(s => [s.source, {...s, lines: JSON.parse(s.lines)}])); }
  mark() {
    const put = this.db.prepare('INSERT OR REPLACE INTO autos_seen VALUES(?,?,?,?,?,?)'), docs = this.docs();
    this.db.prepare(`DELETE FROM autos_seen WHERE root=?`).run(this.root);
    for (const d of docs) put.run(this.root, d.id, d.hash, d.name, JSON.stringify(linesOf(d).slice(0, LINES).map(l => l.text)), this.clock());
  }
  // The first visit has nothing to compare with. Everything is taken as known from there.
  baseline() { if (!this.db.prepare('SELECT 1 FROM autos_seen WHERE root=?').get(this.root) && this.docs().length) this.mark(); }
  changes() {
    const seen = this.#seen(), out = [];
    if (!seen.size) return out;
    for (const doc of this.docs()) {
      const old = seen.get(doc.id);
      if (old?.hash === doc.hash) continue;
      const lines = linesOf(doc), had = new Set(old?.lines || []);
      if (!old) { out.push({kind: 'new', name: doc.name, id: doc.id, lines: (this.digest(doc)?.lines || lines.slice(0, 2).map(l => ({text: l.text, sure: true, refs: [refOf(l)]}))).slice(0, 2)}); continue; }
      const now = new Set(lines.map(l => l.text)), gone = old.lines.filter(t => !now.has(t)), came = lines.filter(l => !had.has(l.text));
      if (!came.length && !gone.length) continue;
      // The same row with another figure is one change, not a loss and a gain.
      const same = (a, b) => { const key = t => t.replace(/\d+(?:\.\d+)?/g, '#'); return key(a) === key(b); };
      out.push({kind: 'changed', name: doc.name, id: doc.id, gone: gone.length, lines: came.slice(0, 4).map(l => {
        const near = gone.filter(t => same(t, l.text)).map(t => ({t, n: [...t].filter((c, i) => c === l.text[i]).length})).sort((a, b) => b.n - a.n)[0]?.t;
        return {text: l.text, before: near || '', sure: true, refs: [refOf(l)]};
      })});
    }
    for (const [id, old] of seen) if (!this.docs().some(d => d.id === id)) out.push({kind: 'gone', name: old.name, id, lines: []});
    return out;
  }
  close() { this.#abort?.abort(); this.eyes?.close(); }
}
