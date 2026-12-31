import {fork} from 'node:child_process';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {urgent} from './urgent.js';
import {WorkspaceError} from './workspace.js';
import {accept, REWRITE, settle, situation, SYSTEM} from './intent-ops.js';
import {canSeal, seal, unseal} from './secret.js';

const check = (ok, message) => { if (!ok) throw new WorkspaceError(message); };
const folder = fileURLToPath(new URL('../build/planner/', import.meta.url));
// Q5_K_M rather than Q4: the engine keeps a second, rearranged copy of Q4 weights in private memory. This one
// stays mapped from the file, 0.6 GB instead of 2.3, and speech keeps the room it needs.
const MODELS = [['Qwen3-4B-Q5_K_M.gguf', 'Qwen3 4B'], ['Qwen3-1.7B-Q4_K_M.gguf', 'Qwen3 1.7B']];
const IDLE = 5 * 60_000, ROOM = 1.4 * 2 ** 30;
const COMPOUND = /然后|并且|顺便|同时|接着再|，再|完了/;

// ---- a model on this computer
export class LocalMind {
  #child = null; #jobs = new Map(); #next = 0; #idle; #warm = null; #turn = Promise.resolve();
  remote = false;
  ready = false;
  crowded = false;
  free = null; // set by the service: how much this computer can still promise
  constructor({state = folder, file = MODELS.map(([name]) => path.join(folder, name)).find(name => fs.existsSync(name))} = {}) {
    this.file = file;
    // Kept beside the weights: it holds our own instructions and nothing the person said.
    // The evaluated instructions belong to one exact model file. A different one must not read them.
    this.state = state && file ? path.join(state, `mind-${path.basename(file, '.gguf')}-${fs.statSync(file).size}-${createHash('sha256').update(SYSTEM + REWRITE).digest('hex').slice(0, 10)}.state`) : '';
  }
  get available() { return !!this.file; }
  get name() { return this.file ? MODELS.find(([name]) => name === path.basename(this.file))?.[1] || path.basename(this.file, '.gguf') : null; }
  #send(message, limit = 20_000) {
    clearTimeout(this.#idle);
    if (!this.#child) {
      const child = this.#child = urgent(fork(fileURLToPath(new URL('./mind-worker.js', import.meta.url)), [this.file, '4', this.state],
        {stdio: ['ignore', 'ignore', 'inherit', 'ipc'], windowsHide: true, execArgv: []}));
      const gone = () => { if (this.#child === child) this.close(); };
      child.on('error', gone);
      child.on('exit', gone);
      child.on('message', ({id, error, ...rest}) => {
        const job = this.#jobs.get(id);
        this.#jobs.delete(id);
        if (error) job?.reject(new Error('本地理解模型没有完成'));
        else job?.resolve(rest);
      });
    }
    this.#idle = setTimeout(() => this.close(), IDLE);
    this.#idle.unref();
    return new Promise((resolve, reject) => {
      const id = ++this.#next, timer = setTimeout(() => { this.#jobs.delete(id); reject(new Error('本地理解模型超时')); }, limit);
      this.#jobs.set(id, {resolve: value => { clearTimeout(timer); resolve(value); }, reject: error => { clearTimeout(timer); reject(error); }});
      this.#child.send({id, ...message});
    });
  }
  warm() {
    if (!this.available) return Promise.resolve(false);
    // Speech comes first. Without room for both, the fixed phrases answer and the page says why.
    if (!this.#child && (this.crowded = !!this.free && this.free() < ROOM)) return Promise.resolve(false);
    return this.#warm ??= this.#send({op: 'warm'}, 120_000).then(() => this.ready = true, () => { this.#warm = null; return false; });
  }
  // One sentence at a time. An overtaken guess is dropped before it starts.
  complete(message, signal) {
    const run = () => { signal?.throwIfAborted(); return this.#send(message); };
    return this.#turn = this.#turn.then(run, run);
  }
  // Only when nothing is waiting: reading ahead must never delay a question.
  read(user) { if (this.ready && !this.#jobs.size) void this.#send({op: 'read', user}).catch(() => {}); }
  async plan(user, {names, most, signal}) { return (await this.complete({op: 'plan', user, names, most}, signal)).text; }
  async rewrite(user) { return (await this.complete({op: 'write', user})).text; }
  close() {
    clearTimeout(this.#idle);
    const child = this.#child;
    this.#child = this.#warm = null;
    this.ready = false;
    for (const job of this.#jobs.values()) job.reject(new Error('本地理解模型已停止'));
    this.#jobs.clear();
    child?.kill();
  }
}

// ---- any service that speaks the common chat-completions format
export class ApiMind {
  remote = true; ready = true; available = true;
  constructor({url, model, key = '', fetch: send = fetch}) { Object.assign(this, {url, model, key, send}); }
  get name() { return this.model; }
  warm() { return Promise.resolve(true); }
  async #chat(system, user, tokens, signal) {
    const ask = body => this.send(`${this.url}/chat/completions`, {method: 'POST', redirect: 'error',
      headers: {'content-type': 'application/json', ...this.key ? {authorization: `Bearer ${this.key}`} : {}},
      signal: AbortSignal.any([AbortSignal.timeout(12_000), ...signal ? [signal] : []]),
      body: JSON.stringify({model: this.model, messages: [{role: 'system', content: system}, {role: 'user', content: user}], ...body})});
    let res = await ask({temperature: 0, max_tokens: tokens});
    // Newer reasoning models refuse these two fields and name the replacement.
    if (res.status === 400) res = await ask({max_completion_tokens: tokens * 8});
    if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? '模型服务拒绝了密钥' : res.status === 404 ? '模型服务上没有这个地址或模型' : `模型服务返回 ${res.status}`);
    const text = (await res.json())?.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || text.length > 4000) throw new Error('模型服务没有返回文字');
    return text;
  }
  plan(user, {signal}) { return this.#chat(SYSTEM, user, 120, signal); }
  rewrite(user) { return this.#chat(REWRITE, user, 160); }
  close() {}
}

// ---- MiniCPM-o realtime service, turn-based mode. Its full-duplex mode streams speech only: it returns no
// transcript and calls no tools, so it cannot be tied to evidence. Here it is asked for operations like any other.
export class MiniCpmMind extends ApiMind {
  constructor(options) { super(options); this.Socket = options.socket || WebSocket; }
  get name() { return this.model || 'MiniCPM-o'; }
  #ask(system, user, tokens, signal) {
    return new Promise((resolve, reject) => {
      const socket = new this.Socket(`${this.url.replace(/^http/, 'ws')}/v1/realtime?mode=chat`), send = value => socket.send(JSON.stringify(value));
      let text = '';
      const end = (error, value) => { clearTimeout(timer); signal?.removeEventListener('abort', stop); try { socket.close(); } catch { /* already closed */ } error ? reject(error) : resolve(value); };
      const stop = () => end(new Error('已取消')), timer = setTimeout(() => end(new Error('模型服务超时')), 12_000);
      signal?.addEventListener('abort', stop, {once: true});
      socket.onerror = () => end(new Error('连不上模型服务'));
      socket.onclose = () => end(new Error('模型服务断开了连接'));
      socket.onmessage = ({data}) => {
        let event;
        try { event = JSON.parse(data); } catch { return end(new Error('模型服务返回了无法识别的内容')); }
        if (event.type === 'session.queue_done') send({type: 'session.init', payload: {}});
        else if (event.type === 'session.created') send({type: 'input.append', input: {messages: [{role: 'system', content: system}, {role: 'user', content: user}],
          streaming: true, generation: {max_new_tokens: tokens}, tts: {enabled: false}}});
        else if (event.type === 'response.output.delta' && event.kind === 'text') text = (text + event.text).slice(0, 4000);
        else if (event.type === 'response.done') end(null, event.text || text);
        else if (event.type === 'error') end(new Error(`模型服务：${String(event.error?.code || '错误').slice(0, 60)}`));
      };
    });
  }
  plan(user, {signal}) { return this.#ask(SYSTEM, user, 80, signal); }
  rewrite(user) { return this.#ask(REWRITE, user, 160); }
}

// ---- MiniCPM-o 5.5 through llama-omni-server. It listens to the sound itself, keeps listening while tools run, and
// decides when the person has finished. It is given one tool, whose argument is a line in the same language every
// other model speaks here, checked by the same gate. Its own voice stays off: spoken facts come from the files.
const TOOL = {type: 'function', function: {name: 'act', description: '把用户刚说完的一句话变成一行操作。每句话只调用一次；附和、停顿和自言自语不要调用。',
  parameters: {type: 'object', properties: {operation: {type: 'string', description: '按系统说明写的一行操作'}, said: {type: 'string', description: '用户的原话'}}, required: ['operation', 'said']}}};
const UNIT = 16_000;
export class OmniMind extends ApiMind {
  hears = true; #socket = null; #open = null; #left = new Float32Array(0); #calls = []; #waiting = []; #unit = 0; #told = ''; #idle;
  constructor(options) { super(options); this.Socket = options.socket || WebSocket; this.patience = options.patience ?? 4000; }
  get name() { return this.model || 'MiniCPM-o 5.5'; }
  #connect() {
    return this.#open ??= new Promise((resolve, reject) => {
      const socket = this.#socket = new this.Socket(`${this.url.replace(/^http/, 'ws')}/backend`), timer = setTimeout(() => fail('模型服务超时'), 20_000);
      const fail = words => { clearTimeout(timer); if (this.#socket === socket) this.#drop(new Error(words)); reject(new Error(words)); };
      socket.onopen = () => socket.send(JSON.stringify({type: 'session.init', payload: {mode: 'full_duplex', fc_duplex: true, input_mode: 'audio', generate_audio: false, config: {decode_mode: 'greedy', decoding_policy: 'constrained_decoding'},
        system: {segments: [{kind: 'text', text: SYSTEM}], tools: [TOOL]}}}));
      socket.onerror = () => fail('连不上模型服务');
      socket.onclose = () => fail('模型服务断开了连接');
      socket.onmessage = ({data}) => {
        let event;
        try { event = JSON.parse(data); } catch { return fail('模型服务返回了无法识别的内容'); }
        if (event.type === 'session.created') { clearTimeout(timer); resolve(socket); }
        else if (event.type === 'session.closed') fail(`模型服务：${String(event.reason || '已结束').slice(0, 60)}`);
        else if (event.type === 'response.tool_call.done') this.#called(event);
      };
    });
  }
  #drop(error) { const socket = this.#socket; this.#socket = this.#open = null; this.#left = new Float32Array(0); this.#told = ''; for (const w of this.#waiting.splice(0)) w.reject(error); try { socket?.close(); } catch { /* already closed */ } }
  #called({call = {}, tool_call_id: outer}) {
    const id = call.id || call.tool_call_id || outer, body = call.function || call;
    let args = body.arguments ?? body.args ?? {};
    try { if (typeof args === 'string') args = JSON.parse(args); } catch { args = {}; }
    // The result says only that it was received. What the person sees and hears comes from this system.
    if (id) this.#socket?.send(JSON.stringify({type: 'input.tool_result', tool_call_id: id, content: {status: 'ok'}}));
    if (body.name !== 'act' || typeof args.operation !== 'string') return;
    const text = args.operation.slice(0, 400), waiting = this.#waiting.shift();
    if (waiting) waiting.resolve(text); else this.#calls = [...this.#calls, {text, at: performance.now()}].slice(-4);
  }
  // Sound arrives in pieces of any size and leaves in units of exactly one second.
  hear(bytes, scene = '') {
    clearTimeout(this.#idle);
    this.#idle = setTimeout(() => this.close(), 60_000).unref?.();
    const pcm = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)), joined = new Float32Array(this.#left.length + pcm.length);
    joined.set(this.#left);
    for (let i = 0; i < pcm.length; i++) joined[this.#left.length + i] = pcm[i] / 32768;
    let at = 0;
    for (; joined.length - at >= UNIT; at += UNIT) this.#push(joined.slice(at, at + UNIT), scene);
    this.#left = joined.slice(at);
  }
  #push(unit, scene) {
    const n = this.#unit++;
    void this.#connect().then(socket => {
      if (scene && scene !== this.#told) { this.#told = scene; socket.send(JSON.stringify({type: 'input.standalone_event', event_id: `screen_${n}`, content: scene})); }
      socket.send(JSON.stringify({type: 'input.append', input: {input_id: `unit_${n}`, audio: Buffer.from(unit.buffer).toString('base64')}}));
    }).catch(() => {});
  }
  // The person has stopped. A second of quiet lets the model be sure, then its call is the plan.
  plan(user, {signal} = {}) {
    const early = this.#calls.filter(c => performance.now() - c.at < 8000).pop();
    this.#calls = [];
    if (early) return Promise.resolve(early.text);
    if (!this.#open) return Promise.reject(new Error('全双工模型没有听到声音')); // typed: another model reads it
    this.#push(Float32Array.from({length: UNIT}, (_, i) => this.#left[i] || 0), '');
    this.#left = new Float32Array(0);
    return new Promise((resolve, reject) => {
      const entry = {resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); }}, leave = words => { this.#waiting = this.#waiting.filter(w => w !== entry); entry.reject(new Error(words)); };
      const timer = setTimeout(() => leave('全双工模型没有给出操作'), this.patience);
      signal?.addEventListener('abort', () => leave('已取消'), {once: true});
      this.#waiting.push(entry);
    });
  }
  rewrite() { return Promise.reject(new Error('改写由本机模型完成')); }
  close() { clearTimeout(this.#idle); if (this.#open) this.#drop(new Error('已停止')); }
}

function address(value) {
  let url;
  try { url = new URL(String(value).trim()); } catch { throw new WorkspaceError('请填写完整的服务地址'); }
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  check(url.protocol === 'https:' || url.protocol === 'http:' && local, '外部服务必须使用 https，本机服务可以用 http');
  check(!url.username && !url.password && !url.search && !url.hash, '服务地址里不要包含账号、密钥或参数');
  return url.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
}

// The one place that decides which model hears a sentence. Rules answer only when none can.
export class Mind {
  #known = new Map(); #flight = null; #settings = {mode: 'local'}; #key = '';
  error = ''; last = null;
  constructor({dir = null, local = new LocalMind(), fetch: send, socket, env = process.env} = {}) {
    Object.assign(this, {local, send, socket, file: dir && path.join(dir, 'mind.json')});
    try { if (this.file) this.#settings = {...this.#settings, ...JSON.parse(fs.readFileSync(this.file, 'utf8'))}; } catch { /* first run */ }
    if (this.#settings.sealed) this.#key = unseal(this.#settings.sealed);
    else if (env.AUTOS_MODEL_URL && env.AUTOS_MODEL_NAME) {
      this.#settings = {mode: 'api', kind: ['minicpm-o', 'minicpm-o5'].includes(env.AUTOS_MODEL_KIND) ? env.AUTOS_MODEL_KIND : 'openai', url: address(env.AUTOS_MODEL_URL), model: env.AUTOS_MODEL_NAME};
      this.#key = env.AUTOS_MODEL_KEY || '';
    }
    this.#connect();
  }
  #connect() {
    const {mode, kind, url, model} = this.#settings, Remote = {'minicpm-o': MiniCpmMind, 'minicpm-o5': OmniMind}[kind] || ApiMind;
    this.api?.close();
    this.api = mode === 'api' && url ? new Remote({url, model, key: this.#key, ...this.send ? {fetch: this.send} : {}, socket: this.socket}) : null;
    this.#flight = null;
    this.#known.clear();
  }
  get active() { return this.#settings.mode === 'off' ? null : this.api || (this.local?.available ? this.local : null); }
  get ready() { return !!this.active?.ready; }
  status() {
    const {mode, kind = 'openai', url = '', model = ''} = this.#settings;
    return {mode, kind, url, model, keySaved: !!this.#key, canSeal, local: this.local?.name || null, name: this.active?.name || null,
      remote: !!this.active?.remote, ready: this.ready, crowded: !!this.active?.crowded, error: this.error, last: this.last};
  }
  async warm() {
    const active = this.active;
    if (active?.hears) void this.local?.warm(); // it answers what is typed, and whatever the listener misses
    if (active) await active.warm();
    return this.ready;
  }
  hear(bytes, view) { if (this.active?.hears) this.active.hear(bytes, situation(view, '').replace(/\n用户: $/, '')); }
  configure({mode, kind = 'openai', url, model, key}) {
    check(['local', 'api', 'off'].includes(mode), '请选择理解模型');
    if (mode === 'api') {
      check(['openai', 'minicpm-o', 'minicpm-o5'].includes(kind), '不支持这种接口');
      const next = address(url);
      check(typeof model === 'string' && (kind.startsWith('minicpm-o') || model.trim()) && model.length <= 120 && !/\p{Cc}/u.test(model), '请填写模型名称');
      check(key === undefined || typeof key === 'string' && key.length <= 4000 && !/[\s\p{Cc}]/u.test(key), '密钥格式无效');
      // A saved key is never carried over to a different service.
      if (key !== undefined) this.#key = key;
      else if (next !== this.#settings.url) this.#key = '';
      this.#settings = {mode, kind, url: next, model: model.trim()};
    } else this.#settings = {...this.#settings, mode};
    if (mode !== 'local') this.local?.close();
    this.error = '';
    this.#connect();
    if (this.file) {
      const {sealed, ...rest} = this.#settings;
      fs.writeFileSync(this.file, JSON.stringify({...rest, ...this.#key && canSeal ? {sealed: seal(this.#key)} : {}}), {mode: 0o600});
    }
    return this.status();
  }
  forget() {
    this.#key = '';
    this.#settings = {mode: 'local'};
    this.#connect();
    if (this.file) fs.rmSync(this.file, {force: true});
    return this.status();
  }
  async test() {
    if (this.active?.hears) { this.active.hear(new Uint8Array(UNIT * 2)); await this.active.plan('').catch(error => check(/没有给出操作/.test(error.message), error.message)); return {...this.status(), sample: null}; }
    const plan = await this.plan({projects: ['示例']}, '示例项目怎么样了');
    check(plan, this.error || '模型没有给出可用的操作');
    return {...this.status(), sample: plan};
  }
  listen(view, said = '') {
    if (this.active === this.local && this.ready) this.local.read?.(situation(view, said.replace(/[\s\p{P}]+$/u, '')));
  }
  // The same words over the same screen are asked once, so a guess made during the pause is the answer after it.
  plan(view, said, {guess = false} = {}) {
    const words = said.replace(/[\s\p{P}]+$/u, ''), key = JSON.stringify([view, words.replace(/[\s\p{P}]/gu, '')]);
    if (this.#flight?.key === key) return this.#flight.result;
    // Said before over the same screen: the meaning has not changed.
    const known = this.#known.get(key);
    if (known) return Promise.resolve(this.last = {...known, ms: 0});
    if (guess && this.#flight?.busy) return this.#flight.result;
    this.#flight?.abort.abort();
    const flight = this.#flight = {key, abort: new AbortController(), busy: true};
    flight.result = this.#plan(view, words, flight.abort.signal).then(plan => {
      if (plan) this.#known.set(key, plan);
      if (this.#known.size > 200) this.#known.delete(this.#known.keys().next().value);
      return plan;
    }).finally(() => { flight.busy = false; });
    return flight.result;
  }
  async #plan(view, said, signal) {
    const began = performance.now();
    for (const mind of new Set([this.active, this.active && this.local?.ready ? this.local : null])) {
      if (!mind?.ready) continue;
      try {
        const names = view.projects || [], ops = accept(await mind.plan(situation(view, said), {names, most: COMPOUND.test(said) ? 2 : 1, signal}), names);
        if (!ops) { this.error = '模型给出的操作不合规，没有执行'; continue; }
        if (mind === this.active) this.error = '';
        return this.last = {ops: settle(ops, said, view), by: mind.name, remote: mind.remote, ms: Math.round(performance.now() - began)};
      } catch (error) {
        if (signal.aborted) return null;
        this.error = error.name === 'TimeoutError' ? '模型服务超时' : error.cause ? '连不上模型服务' : error.message;
      }
    }
    return null;
  }
  async rewrite(sentence, how) {
    if (!this.ready) return null;
    const brief = /短|精简|简洁|简单|啰嗦|太长/.test(how), limit = brief ? `，${Math.max(10, Math.round(sentence.length * .55))} 字以内` : '';
    try {
      const text = (await (this.active.hears ? this.local : this.active).rewrite(`要求: ${how || '更短'}${limit}\n原句: ${sentence}`)).replace(/<think>[\s\S]*?<\/think>/g, '').trim().split(/\n/)[0]
        .replace(/^(?:改写后|改好的句子|原句)?[：:]?\s*[“"「]?/, '').replace(/[”"」]$/, '').trim();
      return faithful(sentence, text, how) ? text : null;
    } catch (error) { this.error = error.message; return null; }
  }
  close() { this.api?.close(); this.local?.close(); }
}

// A rewritten sentence may lose detail. It may not gain a figure, turn a rise into a fall, or invent a cause.
const CLAIMS = [/升|涨|增|提高|提升|上扬|改善/, /降|跌|减|回落|下滑|恶化/, /最高|峰值|顶/, /最低|谷底/, /因为|由于|导致|因此|所以|得益/, /将会?|预计|有望|即将/, /不|没|未|无/];
export const figures = text => new Set([...text.matchAll(/\d+(?:\.\d+)?/g)].map(([n]) => String(Number(n))));
const spoken = text => new Set([...text.matchAll(/[二三四五六七八九十百千万两]+(?=[月日倍个成页次]|百分)/g)].map(([n]) => n));
const WORD = {一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12};
// What each figure is said to be: which way it moved, and in which month.
export function bound(text) {
  return text.split(/[，。；,;]/).flatMap(clause => {
    const months = [...clause.matchAll(/(\d{1,2}|[一二三四五六七八九十]{1,2})\s*月/g)].map(([, m]) => Number(m) || WORD[m]);
    let from = 0;
    return [...clause.matchAll(/\d+(?:\.\d+)?(?!\s*月|\.?\d)/g)].map(m => {
      const lead = clause.slice(from, m.index);
      from = m.index + m[0].length;
      const up = Math.max(...[...'升涨增高'].map(c => lead.lastIndexOf(c))), down = Math.max(...[...'降跌减落低'].map(c => lead.lastIndexOf(c)));
      return {value: Number(m[0]), way: up < 0 && down < 0 ? 0 : up > down ? 1 : -1, months};
    });
  });
}
export function faithful(before, after, how = '') {
  if (!after || after.length > before.length * (/短|精简|简洁|简单|啰嗦|长/.test(how) ? 1 : 1.8) + 2 || after === before || /[\p{Cc}]/u.test(after)) return false;
  const had = figures(before), said = spoken(before), months = new Set([...figures(before)].map(Number));
  const was = bound(before);
  if (bound(after).some(({value, way, months: at}) => {
    const same = was.filter(w => w.value === value);
    return same.length && (way && !same.some(w => w.way === way) || at.length && !same.some(w => at.every(m => w.months.includes(m))));
  })) return false;
  return [...figures(after)].every(n => had.has(n)) && [...spoken(after)].every(n => said.has(n) || months.has(WORD[n])) &&
    CLAIMS.every(claim => !claim.test(after) || claim.test(before));
}
