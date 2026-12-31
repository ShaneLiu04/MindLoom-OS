import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {StreamAsr, streamReady} from './stream-asr.js';
import {Dialogue} from './talk-answer.js';
import {MediaSearch} from './talk-media.js';
import {urgent} from './urgent.js';
import {WorkspaceError} from './workspace.js';
import {TalkMemory} from './talk-memory.js';
import {reportFile} from './report-pptx.js';
import {workFile} from './works.js';

const check = (ok, message) => { if (!ok) throw new WorkspaceError(message); };
const IDLE = 5 * 60_000;

// One warm local voice. Sentences are synthesised separately so playback can stop between words.
export class Speaker {
  #child = null;
  #starting = null;
  #jobs = new Map();
  #next = 0;
  available = process.platform === 'win32';

  start() {
    if (this.#starting) return this.#starting;
    return this.#starting = new Promise((resolve, reject) => {
      const script = fileURLToPath(new URL('../media/speak.ps1', import.meta.url));
      const child = this.#child = urgent(spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script],
        {windowsHide: true, stdio: ['pipe', 'pipe', 'ignore']}));
      const timer = setTimeout(() => child.kill(), 15000);
      let buffer = '';
      child.stdin.on('error', () => {});
      child.stdout.setEncoding('utf8').on('data', chunk => {
        buffer += chunk;
        for (let at; (at = buffer.indexOf('\n')) >= 0; buffer = buffer.slice(at + 1)) {
          let message;
          try { message = JSON.parse(buffer.slice(0, at)); } catch { continue; }
          if (message.type === 'ready') { clearTimeout(timer); resolve(); continue; }
          const job = this.#jobs.get(message.req);
          this.#jobs.delete(message.req);
          if (message.wav) job?.resolve(Buffer.from(message.wav, 'base64'));
          else job?.reject(new WorkspaceError('本地朗读失败'));
        }
      });
      const gone = code => {
        clearTimeout(timer);
        if (this.#child !== child) return;
        this.#child = this.#starting = null;
        if (code === 3) this.available = false;
        const error = new WorkspaceError('本地朗读不可用');
        for (const job of this.#jobs.values()) job.reject(error);
        this.#jobs.clear();
        reject(error);
      };
      child.once('error', () => gone());
      child.once('exit', gone);
    });
  }
  async wav(text) {
    check(this.available, '当前系统没有可用的本地中文语音');
    await this.start();
    return new Promise((resolve, reject) => {
      const req = ++this.#next;
      this.#jobs.set(req, {resolve, reject});
      this.#child.stdin.write(JSON.stringify({req, text: Buffer.from(text).toString('base64')}) + '\n');
    });
  }
  close() { this.#child?.kill(); }
}

export class Talk {
  #session = null;
  #timer;
  #warmth;
  constructor(space, ask, {board, mind = null, apps = null, clock, asr = new StreamAsr(), speaker = new Speaker(), ready = streamReady} = {}) {
    this.space = space;
    this.asr = asr;
    this.speaker = speaker;
    this.ready = ready;
    this.mind = mind;
    this.dialogue = new Dialogue({mind, apps, ...clock ? {clock} : {}, memory: space.db ? new TalkMemory(space.db, space.root, clock) : null, ask, peek: name => space.peek(name), projects: () => space.projects || [],
      search: new MediaSearch(space), works: space.works, habits: space.habits, insight: space.insight,
      ...board ? {board: () => board.request()} : {},
      goals: () => space.goals?.snapshot() || {goals: []},
      sources: () => [...space.catalog?.values() || []].filter(s => s.allowed).map(({id, name}) => ({id, name})),
      valid: item => {
        if (String(item.id).startsWith('web-')) return true;
        if (!space.catalog.get(item.id)?.allowed) return false;
        const doc = space.docs.get(item.id);
        return doc ? doc.hash === item.hash : space.scanning ? undefined : false;
      },
      settled: () => Promise.race([space.scanning, new Promise(done => setTimeout(done, 4000).unref())])});
  }
  // Speech comes before understanding. If it cannot start beside the model, the model makes room.
  async #hearing() {
    try { return await this.asr.ensureReady(); }
    catch (error) {
      if (!this.mind?.local?.ready) throw error;
      this.mind.local.close();
      return this.asr.ensureReady();
    }
  }
  #current(id) {
    check(this.#session && this.#session.id === id, '语音会话已结束，请重新开始');
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.close(), IDLE);
    this.#timer.unref();
    return this.#session;
  }
  #end() {
    clearInterval(this.#warmth);
    if (!this.#session) return;
    this.asr.cancel(this.#session.id);
    this.space.compute?.voice(this.#session.id, false, 'voice');
    this.#session = null;
  }
  audio(id, bytes) {
    const session = this.#current(id);
    check(bytes.length && bytes.length % 2 === 0 && bytes.length <= 262144, '音频片段无效');
    if (!session.bytes) {
      this.space.compute?.voice(id, true, 'voice');
    }
    session.bytes += bytes.length;
    check(session.bytes <= 512000, '一句话太长了，请分开说');
    check(this.asr.audio(id, bytes), '本地语音识别已停止，请重新开始');
    this.mind?.hear?.(bytes, this.dialogue.view());
    return {ok: true};
  }
  async request(body) {
    const {action, id, text} = body;
    if (action === 'work') {
      const {works} = this.space;
      if (!works) return {works: []};
      const news = body.take === true ? this.dialogue.news() : null;
      return {version: works.version, works: works.list(4).map(w => works.view(w)), waiting: works.waiting, news};
    }
    this.space.insight?.touch();
    if (action === 'open-work') return {answer: this.dialogue.open(String(id))};
    if (action === 'halt') return {ok: !!this.space.works?.halt(String(id))};
    if (action === 'state') {
      void this.mind?.warm().then(() => this.space.works?.engine?.warm());
      return {starters: this.starters(), reader: this.space.works?.ready ? this.space.works.engine.name : null, listen: this.ready(), speak: this.speaker.available, mind: this.mind?.status() || null};
    }
    if (action === 'open') {
      check(this.ready(), '尚未准备本地语音模型，可以先用文字对话');
      this.#end();
      const [{engine}] = await Promise.all([this.#hearing(), this.speaker.available ? this.speaker.start().catch(() => {}) : null]);
      const session = this.#session = {id: randomUUID(), bytes: 0};
      const papers = [...this.space.docs?.values() || []].filter(d => !d.media && this.space.catalog?.get(d.id)?.allowed).map(d => d.name.split('/').at(-1).replace(/\.\w+$/, '').replace(/[\d\s_-]+$/, '')).filter(n => /^[\u4e00-\u9fff]{3,8}$/.test(n));
      this.asr.vocabulary?.([...this.space.projects || [], ...new Set(papers).values(), '记到画布', '写到画布'].slice(0, 80));
      this.asr.begin(session.id);
      this.space.compute?.voice(session.id, true, 'voice');
      this.dialogue.search.warm();
      this.#warmth = setInterval(() => this.dialogue.search.warm(), 20_000).unref();
      this.#current(session.id);
      void this.mind?.warm().then(() => this.dialogue.ready()); // the empty screen is read before the first word
      return {id: session.id, engine, speak: this.speaker.available};
    }
    if (action === 'preview') return {text: (this.#current(id), await this.asr.preview(id))};
    if (action === 'finish') {
      this.#current(id).bytes = 0;
      return {text: (await this.asr.finish(id)).trim().slice(0, 240)};
    }
    if (action === 'close') { if (this.#session?.id === id) this.#end(); return {ok: true}; }
    if (action === 'turn') { this.dialogue.turn(body.page); return {ok: true}; }
    if (action === 'stopped') {
      const said = body.say;
      check(Array.isArray(said) && said.length <= 20 && said.every(s => typeof s === 'string' && s.length <= 400), '无效的朗读位置');
      this.dialogue.stopped(said);
      return {ok: true};
    }
    // Reached only from a button on the page, never from a spoken word.
    if (action === 'keep') {
      const item = this.dialogue.shown(body.ref);
      check(item?.basis !== undefined, '这个片段已不在画面上');
      this.space.citeMedia({...item, basis: item.basis === 'subtitle' ? 'vision' : ['speech', 'similar'].includes(item.basis) ? 'vision' : item.basis});
      return {ok: true};
    }
    if (action === 'heard') { this.dialogue.heard(body.ref); return {ok: true}; }
    if (action === 'check') {
      check(typeof text === 'string' && text.trim() && text.length <= 4000 && text.isWellFormed() && !text.includes('\0'), '请选中不超过 4000 字的文字');
      return {answer: await this.dialogue.check(text.trim())};
    }
    check(typeof text === 'string' && text.trim() && text.length <= 240 && text.isWellFormed(), '请说一句 240 字以内的话');
    const extra = {selected: body.selected === true};
    // The person paused. If the sentence is over, the model has already been thinking about it.
    if (action === 'think') { void this.dialogue.think(text.trim(), extra); return {ok: true}; }
    if (action === 'prepare') return {answer: await this.dialogue.prepared(text.trim(), body.point)};
    check(action === 'answer', '未知的对话操作');
    return {answer: await this.dialogue.answer(text.trim(), body.point, extra)};
  }
  // The first screen offers things that work on this person's own material, not on ours.
  starters() {
    const {space} = this, [first, second] = space.projects || [], docs = [...space.docs?.values() || []].filter(d => space.catalog?.get(d.id)?.allowed), base = d => d.name.split('/').at(-1).replace(/\.\w+$/, '');
    const papers = docs.filter(d => !d.media && /\.(?:md|txt|docx|pdf|html)$/i.test(d.name) && d.text.length > 120).sort((a, b) => b.text.length - a.text.length), reads = space.works?.ready;
    const paper = papers.find(d => /纪要|会议|周报|记录|报告/.test(d.name)) || papers[0], trend = first && space.peek?.(first).sections.some(s => s.type === 'trend'), seen = space.insight?.captions()[0];
    return [trend ? `把${first}做成三页汇报` : first ? `${first}怎么样了` : '', reads && paper ? `${base(paper)}讲了什么` : '', reads && first && second ? `${first}和${second}哪个风险更大` : reads && first ? `${first}有哪些风险，写成一页` : '',
      seen ? `找一下${seen.text.replace(/[，。,.].*$/, '').slice(0, 14)}的画面` : docs.some(d => d.media) ? '有哪些照片和视频' : '', space.insight?.changes().length ? '有什么变化' : ''].filter(Boolean).slice(0, 4);
  }
  // The file is made from rows read again at this moment, not from what the page was showing.
  async file() {
    const work = this.dialogue.finished();
    if (work) {
      for (const {id, hash, name} of work.sources) { const doc = this.space.docs.get(id); check(doc && this.space.catalog.get(id)?.allowed && doc.hash === hash && await this.space.digest(doc.name) === hash, `“${name.split('/').at(-1)}”有变化，请先说“重做”再导出`); }
      return {file: await workFile(work), name: work.title, word: true};
    }
    const report = this.dialogue.report(), {space} = this;
    check(report, '现在没有可以导出的汇报');
    const verify = async () => {
      for (const item of new Map(report.sources.map(i => [i.id, i])).values()) {
        const doc = space.docs.get(item.id);
        check(doc && space.catalog.get(item.id)?.allowed && doc.hash === item.hash && await space.digest(doc.name) === item.hash, '资料或授权有变化，请让我重做一次再导出');
      }
    };
    await verify();
    const posters = new Map();
    for (const [id, item] of report.media) posters.set(id, await space.media.poster(space.mediaFile(item).file, item));
    const file = await reportFile({...report, posters});
    await verify();
    return {file, name: report.title};
  }
  close() {
    this.mind?.close();
    clearTimeout(this.#timer);
    this.#end();
    this.asr.close();
    this.speaker.close();
  }
}
