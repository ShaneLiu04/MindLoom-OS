import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const build = fileURLToPath(new URL('../build/', import.meta.url));
const IDLE = 10 * 60_000;
const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer().once('error', reject).listen(0, '127.0.0.1', () => { const {port} = probe.address(); probe.close(() => resolve(port)); });
});

// A model too large to answer while someone waits, kept in its own process below everything else in priority.
// It listens on the loopback address only, behind a key that exists for the life of the process.
export class Engine {
  #child = null; #starting = null; #idle; #address = ''; #key = ''; #turn = Promise.resolve(); #busy = 0;
  constructor({name, file, vision = null, context = 8192, room = 0, binary = path.join(build, 'engine', process.platform === 'win32' ? 'llama-server.exe' : 'llama-server')}) {
    Object.assign(this, {name, file, vision, context, room, binary});
    this.free = null; // set by the service: how much this computer can still promise
  }
  get available() { return [this.binary, this.file, ...this.vision ? [this.vision] : []].every(name => fs.existsSync(name)); }
  get resident() { return !!this.#child; }
  get busy() { return this.#busy > 0; }
  // The weights are mapped from the file, so they count against memory that is free now, not against the commit limit.
  get crowded() { return !this.#child && this.room > 0 && os.freemem() < this.room; }
  start() {
    return this.#starting ??= this.#start().catch(error => { this.close(); throw error; });
  }
  async #start() {
    if (!this.available) throw new Error('没有安装阅读模型');
    if (this.crowded) throw new Error('内存不足，阅读模型没有载入');
    await this.#fetch();
    const port = await freePort();
    this.#key = randomBytes(24).toString('hex');
    this.#address = `http://127.0.0.1:${port}`;
    // Small batches, because a cancelled request is only let go between two of them. No prompt archive in memory.
    // --no-repack: a rearranged copy of the weights would double the memory, and reads slower on this kind of model.
    const child = this.#child = spawn(this.binary, ['-m', this.file, ...this.vision ? ['--mmproj', this.vision, '--image-max-tokens', '256'] : [], '--host', '127.0.0.1', '--port', String(port),
      '-t', String(Math.max(2, Math.min(8, os.availableParallelism() >> 1))), '-c', String(this.context), '-np', '1', '-b', '256', '-ub', '256', '--cache-ram', '0', '--no-repack', '--offline', '--no-ui'],
      {windowsHide: true, stdio: 'ignore', cwd: path.dirname(this.binary), env: {...process.env, LLAMA_API_KEY: this.#key}});
    try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not permitted here: speech still runs above it */ }
    let gone = false;
    const end = () => { gone = true; if (this.#child === child) { this.#child = this.#starting = null; } };
    child.once('error', end);
    child.once('exit', end);
    for (const until = Date.now() + 180_000; Date.now() < until;) {
      if (gone) throw new Error('阅读模型没有启动');
      if (await fetch(this.#address + '/health', {signal: AbortSignal.timeout(2000)}).then(r => r.ok, () => false)) return;
      await new Promise(done => setTimeout(done, 250));
    }
    throw new Error('阅读模型启动超时');
  }
  // The weights are mapped, so a cold start would fetch them from disk in small pieces, in the order the model
  // happens to want them. Reading the file once from front to back takes seconds instead of minutes.
  async #fetch() {
    if (this.room < 5 * 2 ** 30) return;
    this.loading = true;
    const file = await fs.promises.open(this.file), block = Buffer.allocUnsafe(8 * 2 ** 20);
    try { while ((await file.read(block, 0, block.length)).bytesRead) { /* the operating system keeps the pages */ } }
    finally { this.loading = false; await file.close(); }
  }
  // Called when a conversation opens: by the time something is asked for, the model is in memory.
  warm() { if (this.available && !this.#child && !this.crowded) void this.#once(async () => {}).catch(() => {}); }
  #rest() {
    clearTimeout(this.#idle);
    if (this.#busy) return;
    this.#idle = setTimeout(() => this.close(), IDLE);
    this.#idle.unref();
  }
  // One request at a time. Whatever the last prompt shared with this one is not read again.
  #once(run) {
    const next = this.#turn.then(async () => {
      this.#busy++;
      clearTimeout(this.#idle);
      try { await this.start(); return await run(); } finally { this.#busy--; this.#rest(); }
    });
    this.#turn = next.catch(() => {});
    return next;
  }
  async #events(route, body, signal, each) {
    const res = await fetch(this.#address + route, {method: 'POST', headers: {'content-type': 'application/json', authorization: `Bearer ${this.#key}`}, body: JSON.stringify({...body, stream: true}),
      signal: AbortSignal.any([AbortSignal.timeout(240_000), ...signal ? [signal] : []])});
    if (!res.ok) throw new Error(`阅读模型返回 ${res.status}`);
    let rest = '';
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
      rest += chunk;
      for (let at; (at = rest.indexOf('\n')) >= 0; rest = rest.slice(at + 1)) {
        const line = rest.slice(0, at).trim();
        if (line.startsWith('data: {')) each(JSON.parse(line.slice(6)));
      }
    }
  }
  // `system` and `context` stay in front, so several questions over the same material read it once.
  complete({system, context = '', ask, grammar = undefined, most = 400, signal, onText = () => {}}) {
    return this.#once(async () => {
      signal?.throwIfAborted();
      const prompt = `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${context}${ask}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
      let text = '', timings = null;
      await this.#events('/completion', {prompt, grammar, n_predict: most, temperature: 0, min_p: 0, cache_prompt: true}, signal, event => {
        if (event.content) onText(text += event.content);
        timings = event.timings || timings;
      });
      return {text: text.trim(), read: timings?.prompt_n ?? 0, reused: timings?.cache_n ?? 0, wrote: timings?.predicted_n ?? 0, ms: Math.round((timings?.prompt_ms ?? 0) + (timings?.predicted_ms ?? 0))};
    });
  }
  look({jpeg, ask, most = 120, signal}) {
    return this.#once(async () => {
      signal?.throwIfAborted();
      let text = '';
      await this.#events('/v1/chat/completions', {temperature: 0, max_tokens: most, chat_template_kwargs: {enable_thinking: false},
        messages: [{role: 'user', content: [{type: 'image_url', image_url: {url: `data:image/jpeg;base64,${jpeg}`}}, {type: 'text', text: ask}]}]}, signal,
        event => { text += event.choices?.[0]?.delta?.content || ''; });
      return text.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    });
  }
  close() {
    clearTimeout(this.#idle);
    const child = this.#child;
    this.#child = this.#starting = null;
    child?.kill();
  }
}

export const readerEngine = () => new Engine({name: 'MiniCPM5 15B', file: process.env.AUTOS_READER_MODEL || path.join(build, 'reader', 'MiniCPM5-15B-A2.5B-Q4_K_M.gguf'), room: 7 * 2 ** 30});
export const eyesEngine = () => new Engine({name: 'MiniCPM-V 4.7', file: path.join(build, 'eyes', 'MiniCPM-V-4_7-1B-Q4_K_M.gguf'), vision: path.join(build, 'eyes', 'mmproj-model-f16.gguf'), context: 4096, room: 3 * 2 ** 30});
