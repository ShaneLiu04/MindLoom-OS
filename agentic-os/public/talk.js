import {Gate, Turns, instructionText} from './duplex.js';
import {Surface, place} from './surface.js';
import {parseGoal} from './goal-intent.js';

// The same page, twice: a full window, or a pill at the edge of the screen while another program is in front.
const pill = window.capsule || null;
if (pill) document.documentElement.classList.add('capsule');

const $ = id => document.getElementById(id);
const thread = $('thread'), orb = $('orb'), field = $('intent');
const el = (tag, text = '', cls = '') => { const node = document.createElement(tag); node.textContent = text; if (cls) node.className = cls; return node; };
const button = (text, run, cls = '') => { const node = el('button', text, cls); node.type = 'button'; node.onclick = run; return node; };
const headers = type => ({'content-type': type,
  'x-matrix-csrf': document.cookie.split(/;\s*/).find(v => v.startsWith('autos_system_csrf='))?.split('=')[1] || ''});

async function api(body, signal) {
  const res = await fetch('/api/talk', {method: 'POST', cache: 'no-store', headers: headers('application/json'), body: JSON.stringify(body), signal});
  if (body.action === 'say' && res.ok) return res.arrayBuffer();
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '本地对话服务不可用');
  return data;
}

let choices = [];
let canSpeak = false, mic = null, opening = false, turn = 0;
let captionTimer;
function caption(text = '', linger = 0) {
  clearTimeout(captionTimer);
  $('caption').textContent = text;
  $('caption').hidden = !text;
  if (linger) captionTimer = setTimeout(idle, linger);
}
function idle() { caption(player.active ? '' : mic ? '在听' : ''); }
const follow = () => thread.scrollTo({top: thread.scrollHeight, behavior: 'smooth'});

// ---- the surface, and what the person is pointing at
let point = null, pointTimer, committed = null;
const surface = new Surface($('surface'), (ref, held) => {
  point = ref;
  surface.mark('data-pointed', ref);
  $('pointing').hidden = false;
  $('pointing').firstElementChild.textContent = `指着 ${ref.media ? place(ref) : (ref.name ? ref.name + ' ' : '') + ref.label.slice(0, 26)}`;
  $('pointing').lastElementChild.textContent = ref.media ? '放原声' : '看原文';
  $('pointing').lastElementChild.hidden = ref.media === 'image';
  clearTimeout(pointTimer);
  // A glance expires. A click stays until something else is pointed at.
  if (!held) pointTimer = setTimeout(unpoint, 9000);
});
surface.onPage = page => void api({action: 'turn', page}).catch(() => {});
function unpoint() {
  clearTimeout(pointTimer);
  point = null;
  surface.mark('data-pointed', null);
  $('pointing').hidden = true;
}
$('pointing').lastElementChild.onclick = () => point && original(point);
function stage(spec, draft = false) {
  if (!spec) return;
  $('intro')?.remove();
  $('surface').hidden = thread.hidden = false;
  if (!draft) { committed = spec; drafting = false; }
  surface.render(spec, draft);
  surface.mark('data-pointed', point);
}
// The sentence turned out differently: put back what was there.
function unstage() {
  if (!$('surface').hasAttribute('data-draft')) return;
  if (committed) stage(committed);
  else { $('surface').replaceChildren(); $('surface').removeAttribute('data-draft'); }
}
const light = ref => surface.mark('data-now', ref);
async function original(ref) {
  if (ref.media) return void listenTo(ref);
  $('original-title').textContent = `${ref.source} · 第 ${ref.line} 行`;
  const pre = document.querySelector('#original pre');
  pre.textContent = '正在读取原文…';
  if (!$('original').open) $('original').showModal();
  try {
    const res = await fetch('/api/canvas/evidence?' + new URLSearchParams({id: ref.id, hash: ref.hash, line: ref.line}));
    const data = await res.json();
    if (!res.ok) throw new Error();
    const lines = data.text.split(/\r?\n/), mark = el('mark', lines[data.line - 1]);
    pre.replaceChildren(lines.slice(0, data.line - 1).map(l => l + '\n').join(''), mark, lines.slice(data.line).map(l => '\n' + l).join(''));
    mark.scrollIntoView({block: 'center'});
  } catch { pre.textContent = '原文已变化或授权已撤销。'; }
}

// ---- speech output: one gain node, sentence by sentence, so it can be lowered or cut at any sample
class Player {
  context = null;
  #run = null;
  get active() { return !!this.#run; }
  get spoken() { const r = this.#run; return r ? r.answer.say.slice(Math.max(0, r.index - 1), r.index + 1).map(s => s.text).join('') : ''; }
  audio() {
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.connect(this.context.destination);
    }
    return this.context;
  }
  #fade(value, seconds) {
    const {currentTime} = this.context;
    this.gain.gain.cancelScheduledValues(currentTime);
    this.gain.gain.setTargetAtTime(value, currentTime, seconds);
  }
  // Film sound goes through the same gain as speech: one place to lower it, one place to stop it.
  #wired = new WeakSet();
  #connect(video) {
    if (this.#wired.has(video)) return;
    this.#wired.add(video);
    this.context.createMediaElementSource(video).connect(this.gain);
  }
  duck() { if (this.#run) this.#fade(.16, .02); }
  restore() { if (this.#run) this.#fade(1, .08); }
  async play(answer, from = 0) {
    this.stop();
    const run = this.#run = {answer, index: from, abort: new AbortController(), source: null};
    const context = this.audio();
    this.gain.gain.cancelScheduledValues(0);
    this.gain.gain.value = 1;
    document.body.dataset.phase = 'speaking';
    $('hush').hidden = false;
    caption();
    const load = i => i < answer.say.length && canSpeak && !answer.say[i].clip ? ((i === 0 && answer.voice) || api({action: 'say', text: answer.say[i].text}, run.abort.signal))
      .then(wav => context.decodeAudioData(wav.slice(0))) : null;
    try {
      await context.resume();
      let next = load(from);
      for (; run.index < answer.say.length; run.index++) {
        const buffer = await next, {clip, ref} = answer.say[run.index];
        if (this.#run !== run) return;
        next = load(run.index + 1);
        next?.catch(() => {});
        answer.mark(run.index, 'now');
        if (clip) {
          performance.mark('talk:original');
          const film = run.source = surface.holds(ref) ? surface.clip(clip, video => this.#connect(video)) : null;
          await film?.done;
          if (this.#run !== run) return;
          answer.mark(run.index, 'said');
          continue;
        }
        if (!buffer) { answer.mark(run.index, 'said'); continue; }
        const source = run.source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(this.gain);
        performance.mark('talk:voice');
        await new Promise(done => { source.onended = done; source.start(); });
        if (this.#run !== run) return;
        answer.mark(run.index, 'said');
      }
    } catch (error) {
      if (this.#run !== run) return;
      answer.reveal();
      caption(error.message, 4000);
    }
    this.#done();
  }
  #done() {
    this.#run = null;
    delete document.body.dataset.phase;
    $('hush').hidden = true;
    light(null);
    if (!$('caption').textContent) idle();
  }
  // Returns where the voice was, so the same answer can continue later.
  stop() {
    const run = this.#run;
    if (!run) return null;
    run.abort.abort();
    try { run.source?.stop(); } catch { /* not started */ }
    this.#done();
    return {answer: run.answer, index: run.index};
  }
}
const player = new Player();
let paused = null;
// A click on a quoted moment plays that moment.
function listenTo(ref) {
  if (!surface.holds(ref) || ref.media === 'image') return;
  const lights = {say: [{text: ref.label, ref, clip: {start: ref.start, end: ref.end}}], mark: (_, state) => light(state === 'now' ? ref : null), reveal() {}, cut() {}, uncut() {}};
  void player.play(lights);
}

function interrupt() {
  performance.mark('talk:interrupt');
  const at = player.stop();
  if (!at) return;
  paused = at;
  at.answer.cut(at.index);
  void api({action: 'stopped', say: at.answer.say.slice(at.index).filter(s => !s.clip).map(s => s.text)}).catch(() => {});
}
function resume() {
  if (!paused) return false;
  const {answer, index} = paused;
  paused = null;
  if (!answer.uncut) { respond(answer); return true; } // left unfinished in an earlier conversation
  answer.uncut(index);
  void player.play(answer, index);
  return true;
}

// ---- transcript
let live = null;
function heard(text) {
  if (!live) { live = el('div', '', 'you live'); $('intro')?.remove(); thread.hidden = false; thread.append(live); }
  live.textContent = text;
  follow();
}
function settle(text) {
  if (text) { heard(text); live.classList.remove('live'); }
  else live?.remove();
  live = null;
}
function show(answer) {
  const block = el('div', '', 'answer'), spans = [];
  if (answer.understood) {
    const {as, by, remote, ms} = answer.understood, line = el('div', '', 'understood');
    line.append(el('span', as.join('，然后')), el('small', `${by}${remote ? ' · 外部' : ' · 本机'} ${(ms / 1000).toFixed(1)} 秒`));
    thread.append(line);
  }
  for (const {text, ref} of answer.say) {
    const span = el('span', text, 'queued');
    spans.push(span);
    block.append(span);
    if (ref) {
      const cite = el('sup');
      cite.append(button(place(ref), () => original(ref)));
      block.append(cite);
    }
  }
  let notice;
  answer.mark = (i, state) => {
    spans[i].className = state;
    if (state !== 'now') return;
    if (answer.say[i].page !== undefined) surface.page(answer.say[i].page);
    light(answer.say[i].ref);
    if (answer.say[i].ref) void api({action: 'heard', ref: answer.say[i].ref}).catch(() => {});
  };
  answer.reveal = () => spans.forEach(span => { if (span.className !== 'said') span.className = 'said'; });
  answer.cut = index => {
    spans.forEach((span, i) => { if (i >= index) span.className = 'unsaid'; });
    notice = el('div', '', 'cut');
    notice.append(`停在第 ${index + 1} 句`, button('从这里继续', () => { paused = {answer, index}; resume(); }));
    block.append(notice);
  };
  answer.uncut = index => {
    notice?.remove();
    spans.forEach((span, i) => { if (i >= index) span.className = 'queued'; });
  };
  thread.append(block);
  stage(answer.surface);
  if (answer.proposal) thread.append(proposal(answer.proposal));
  if (answer.file) thread.append(fileCard(answer.file === 'word' ? 'Word' : 'PPT'));
  if (answer.paused) paused = {answer: {say: answer.paused.map(text => ({text}))}, index: 0};
  suggest(answer);
  follow();
}
// What can be said from here, in words that work on this screen.
function suggest({choose = [], next = []}) {
  document.querySelector('.next')?.remove();
  const lines = choose.length ? choose : next;
  if (!lines.length) return;
  const row = el('div', '', `next${choose.length ? ' choose' : ''}`);
  row.append(el('small', choose.length ? '说其中一个' : '接着可以说'), ...lines.map(text => button(text, () => submit(text))));
  thread.append(row);
}
// A file leaves the system only by hand. Speech gets everything ready up to the key.
function fileCard(kind) {
  const node = el('div', '', 'proposal file'), title = el('small', `${kind} · 等你按一下`), row = el('div', '', 'row');
  const save = button(`导出 ${kind}　↵`, async () => {
    save.disabled = true;
    try {
      const res = await fetch('/api/report', {method: 'POST', headers: headers('application/json'), body: '{}'});
      if (!res.ok) throw new Error((await res.json()).error);
      const link = el('a');
      link.href = URL.createObjectURL(await res.blob());
      link.download = `${$('surface').querySelector('h1')?.textContent || 'MindLoom'}.${kind === 'Word' ? 'docx' : 'pptx'}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      title.textContent = '已导出';
      node.classList.add('done');
      row.remove();
    } catch (error) { title.textContent = error.message; save.disabled = false; }
  }, 'primary');
  row.append(save);
  node.append(title, el('pre', kind === 'Word' ? '可以在 Word 里继续编辑，文末附每一句的来源和行号。' : '图表和表格都可以在 PowerPoint 里继续编辑，每页附带来源行号。'), row);
  queueMicrotask(() => save.focus());
  return node;
}
// ---- changes: one visible card at a time, accepted by a click or by a separate spoken yes
let card = null, lastUndo = null;
async function post(path, body) {
  const res = await fetch(path, body ? {method: 'POST', headers: headers('application/json'), body: JSON.stringify(body)} : {cache: 'no-store'});
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || '没有完成，请重试');
  return data;
}
async function change({kind, text, ref, id, draft}) {
  if (kind === 'goal') {
    const {series} = await post('/api/goals'), wanted = parseGoal(text, series), source = series.find(s => s.key === wanted?.key);
    if (!source) throw new Error('没有对上已有的指标，请到「持续意图」里设置');
    const {goals} = await post('/api/goals', {action: 'create', ...wanted, sourceHash: source.hash, days: 7, budget: 5, notify: false, confirm: true});
    const goal = goals.find(g => g.key === wanted.key);
    return {done: '已开始关注', say: ['开始关注了，关掉窗口也会继续。', ...goal?.draft ? ['现在就已经越过门槛，复核草稿准备好了。'] : []],
      undo: async () => { await post('/api/goals', {action: 'stop', id: goal.id, confirm: true}); return '已停止关注。'; }};
  }
  if (kind === 'approve') { await post('/api/goals', {action: 'approve', id, draft, confirm: true}); return {done: '已写进工作画布', say: ['复核写进画布了。']}; }
  if (kind === 'revoke') {
    const count = async () => (await post('/api/loop?limit=80')).stats.invalidated, before = await count(), goals = (await post('/api/goals')).goals.length;
    await post('/api/canvas', {action: 'access', id, allowed: false});
    const stopped = await count() - before, ended = goals - (await post('/api/goals')).goals.length;
    committed = null;
    $('surface').replaceChildren();
    return {done: '已收回授权', say: [`收回了。${stopped ? `依赖它的 ${stopped} 个进程已停止，` : ''}${ended ? `${ended} 项持续关注已结束，` : ''}相关画面也撤下了。`],
      undo: async () => '重新授权会放开访问，需要你到控制中心动手操作。'};
  }
  if (kind === 'habit' || kind === 'learn') {
    const {habits} = await post('/api/habits', kind === 'habit' ? {action: 'rule', text} : {action: 'style', id});
    return {done: '已记住', say: ['记住了，下次就这样办。在控制中心可以查看和删除。'], undo: async () => { await post('/api/habits', {action: 'forget', id: habits[0].id}); return '忘掉了。'; }};
  }
  if (kind === 'clip') await api({action: 'keep', ref});
  const {version, choices, cards} = await post('/api/board'), had = new Set(cards.map(c => c.id));
  let next;
  if (kind === 'note') next = await post('/api/board', {action: 'note', text, confirm: true, version});
  else if (kind === 'clip') {
    const found = choices.filter(c => c.type === 'media' && c.title.startsWith(ref.source)).at(-1);
    if (!found) throw new Error('这个片段已经在工作画布上');
    next = await post('/api/board', {action: 'add', key: found.key, version});
  } else {
    const keys = choices.filter(c => c.related).map(c => c.key);
    if (!keys.length) throw new Error('这些来源已经在工作画布上');
    const {signature} = await post('/api/board', {action: 'preview', version, keys, mode: 'review'});
    next = await post('/api/board', {action: 'compose', version, keys, mode: 'review', signature});
  }
  const added = next.cards.filter(c => !had.has(c.id)).map(c => c.id);
  return {done: '已写进工作画布', say: [kind === 'note' ? '写进画布了。' : '放进画布了。'], undo: async () => {
    for (const id of added) await post('/api/board', {action: 'remove', id, version: (await post('/api/board')).version});
    return '已从画布撤回。';
  }};
}
function proposal(item) {
  const node = el('div', '', 'proposal'), row = el('div', '', 'row'), title = el('small', {note: '笔记草稿', clip: '引用片段', surface: '保存画面', goal: '持续关注', approve: '复核结果', revoke: '收回授权', habit: '记住习惯', learn: '学习写法'}[item.kind] + ' · 等你确认');
  const accept = async () => {
    if (card !== own) return null;
    card = null;
    row.remove();
    try {
      const result = await change(item);
      node.classList.add('done');
      title.textContent = result.done;
      lastUndo = result.undo ? async () => { const said = await result.undo(); node.classList.remove('done'); title.textContent = said; return said; } : null;
      return result.say;
    } catch (error) { title.textContent = `没有完成：${error.message}`; return [error.message]; }
  };
  const drop = () => { if (card === own) card = null; row.remove(); title.textContent = '已放弃'; };
  const own = {accept, drop};
  card?.drop();
  card = own;
  row.append(button('放弃', drop), button('确认', async () => { const said = await accept(); if (said) respond({say: said.map(text => ({text}))}); }, 'primary'));
  node.append(title, el('pre', item.text), row);
  return node;
}
function respond(answer) {
  show(answer);
  if (answer.say.length && ((mic && canSpeak) || answer.say.some(s => s.clip))) void player.play(answer);
  else { answer.reveal(); idle(); }
}
// The server only recognises the word. What it applies to is the card on this screen.
async function settleChange({confirm, cancel, undo, say}) {
  if (cancel) { card?.drop(); return say; }
  if (confirm) return (await card?.accept() || ['这张卡片已经处理过了。']).map(text => ({text}));
  if (!undo) return say;
  const back = lastUndo;
  lastUndo = null;
  return [{text: back ? await back() : '没有可以撤销的操作。'}];
}

async function submit(raw, prepared) {
  spokeAt = performance.now();
  performance.mark(prepared ? 'talk:prepared' : 'talk:lookup');
  const text = instructionText(raw), ticket = ++turn;
  if (player.active) interrupt();
  settle(raw);
  caption('正在理解');
  try {
    const answer = (await api({action: 'answer', text, point: point && {key: point.key}, selected: !!pill})).answer;
    if (ticket !== turn) return;
    if (answer.need === 'selection') Object.assign(answer, await selection(answer));
    if (ticket !== turn) return;
    if (answer.go) return location.assign(answer.go);
    answer.say = await settleChange(answer);
    if (answer.work) { worksVersion = -1; void works_(); }
    // The words were already synthesised while the person was speaking.
    if (prepared?.voice && prepared.say[0].text === answer.say[0]?.text) answer.voice = prepared.voice;
    unstage();
    caption();
    respond(answer);
  } catch (error) { if (ticket === turn) caption(error.message, 6000); }
}

// Text selected in another program is read once, when the person asks about it, and is not kept.
async function selection({understood}) {
  if (!pill) return {say: [{text: '在别的软件里选中文字，再用胶囊问我，我就能核对。'}]};
  const text = await pill.selection().catch(() => '');
  if (!text) return {say: [{text: '没有读到选中的文字。请先选中，再说一次。'}]};
  return {...(await api({action: 'check', text: text.slice(0, 4000)})).answer, understood};
}

// ---- work that goes on beside the conversation. It is shown while it runs and speaks up only in a gap.
let spokeAt = 0, drafting = false, worksTimer, worksVersion = -1;
const GAP = 1200;
function strip(works) {
  const host = $('works'), live = works.filter(w => w.active);
  host.hidden = !live.length;
  document.body.toggleAttribute('data-working', live.length > 0);
  host.replaceChildren(...live.map(work => {
    const card = el('div', '', 'work'), step = work.steps.at(-1), rail = el('ol');
    for (const s of work.steps) { const item = el('li', s.name); if (s.done) item.dataset.done = ''; if (s.detail) item.append(el('small', s.detail)); rail.append(item); }
    if (!step) rail.append(el('li', '排队中'));
    card.append(el('strong', work.changes.length ? `${work.goal}（${work.changes.at(-1)}）` : work.goal), button('停下', async () => { await api({action: 'halt', id: work.id}).catch(() => {}); if (drafting) { drafting = false; $('surface').replaceChildren(); } void works_(); }), rail);
    return card;
  }));
}
// With nothing else on screen, the page grows sentence by sentence. Something the person is looking at is left alone.
function sketch(work) {
  if (!work?.draft.length || committed && !drafting) return;
  drafting = true;
  stage({title: work.title || '正在写', blocks: [{id: 'brief', type: 'brief', span: 12, goal: work.goal, changes: work.changes, stale: null, lines: work.draft, writing: true}]}, true);
}
async function works_() {
  clearTimeout(worksTimer);
  let wait = 15000;
  try {
    // A reply is being read, a card waits for a yes, or the person is mid-sentence: the news can wait too.
    const free = !document.hidden && !player.active && !mic?.talking && !card && !field.value && !$('caption').textContent.startsWith('正在') && performance.now() - spokeAt > GAP;
    const {works, version, waiting, news} = await api({action: 'work', take: free});
    if (version !== worksVersion) { worksVersion = version; strip(works); sketch(works.find(w => w.active)); }
    if (news) { performance.mark('talk:news'); respond(news); }
    if (works.some(w => w.active) || waiting) wait = 600;
  } catch { /* the service is restarting */ }
  worksTimer = setTimeout(works_, wait);
}

// ---- microphone: stays open while the answer is being read
const turns = new Turns({speaking: () => player.active, spoken: () => player.spoken,
  duck: () => { performance.mark('talk:duck'); player.duck(); }, restore: () => player.restore(), interrupt});

async function listen() {
  if (mic || opening) return;
  opening = true;
  orb.setAttribute('aria-pressed', 'true');
  caption('正在准备本地语音');
  let stream, id;
  try {
    const context = player.audio();
    ({id, speak: canSpeak} = await api({action: 'open'}));
    stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}, video: false});
    await context.audioWorklet.addModule('/pcm-worklet.js');
    await context.resume();
    const source = context.createMediaStreamSource(stream), node = new AudioWorkletNode(context, 'autos-pcm', {numberOfOutputs: 0});
    const session = mic = {id, stream, source, node, gate: new Gate(), before: [], queue: [], sending: null, talking: false, partial: '', ready: null, asking: false, last: 0};
    node.port.onmessage = ({data}) => { if (mic === session) hear(session, data); };
    source.connect(node);
    stream.getAudioTracks()[0].onended = () => { if (mic === session) quiet('麦克风已断开'); };
    orb.setAttribute('aria-label', '结束聆听');
    caption('在听');
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    if (id) void api({action: 'close', id}).catch(() => {});
    orb.setAttribute('aria-pressed', 'false');
    caption(error.name === 'NotAllowedError' ? '没有麦克风权限。可以先用文字对话。' : error.name === 'NotFoundError' ? '没有找到麦克风。可以先用文字对话。' : error.message, 7000);
  } finally { opening = false; }
}
function quiet(reason = '') {
  const session = mic;
  if (!session) return;
  mic = null;
  session.stream.getTracks().forEach(track => track.stop());
  session.source.disconnect();
  session.node.disconnect();
  if (live) settle('');
  if (player.active) interrupt();
  orb.setAttribute('aria-pressed', 'false');
  orb.setAttribute('aria-label', '开始聆听');
  orb.style.removeProperty('--level');
  void api({action: 'close', id: session.id}).catch(() => {});
  caption(reason, reason ? 4000 : 0);
}
function flush(session) {
  if (session.sending) return session.sending;
  if (!session.queue.length) return Promise.resolve();
  const size = session.queue.reduce((n, pcm) => n + pcm.length, 0), body = new Int16Array(size);
  let at = 0;
  for (const pcm of session.queue.splice(0)) { body.set(pcm, at); at += pcm.length; }
  return session.sending = fetch('/api/talk?id=' + session.id, {method: 'POST', headers: headers('application/octet-stream'), body})
    .then(async res => { if (!res.ok) throw new Error((await res.json()).error); })
    .catch(error => { if (mic === session) quiet(error.message); })
    .finally(() => { session.sending = null; });
}
const drain = async session => { while (session.queue.length || session.sending) await flush(session); };

function hear(session, {pcm, rms}) {
  if (session.talking) spokeAt = performance.now();
  orb.style.setProperty('--level', Math.min(1, rms * 9).toFixed(2));
  const event = session.gate.push(rms, 40, player.active);
  if (event === 'start') {
    session.talking = true;
    session.partial = session.settled = '';
    session.ready = null;
    session.last = performance.now();
    session.queue.push(...session.before.splice(0));
    turns.onset();
  }
  if (!session.talking) {
    session.before.push(pcm);
    if (session.before.length > 9) session.before.shift();
    return;
  }
  session.queue.push(pcm);
  void flush(session);
  // A short silence may be the end. The last words are read now so the model can start before that is certain.
  if (session.gate.quiet >= 160 && !session.asking && session.settled !== session.partial) void preview(session);
  if (event === 'end') { session.talking = false; void finish(session); }
  else if (!session.asking && performance.now() - session.last > 180) void preview(session);
}
async function preview(session) {
  session.asking = true;
  session.last = performance.now();
  try {
    const {text} = await api({action: 'preview', id: session.id});
    if (mic !== session || !session.talking || !text) return;
    if (session.gate.quiet >= 160 && session.settled !== text && turns.partial(text) === 'instruction') {
      session.settled = text;
      void api({action: 'think', text: instructionText(text), selected: !!pill}).catch(() => {});
    }
    if (text === session.partial) return;
    session.partial = text;
    const kind = turns.partial(text);
    if (kind !== 'instruction' && player.active) return;
    heard(text);
    // Read-only follow-ups are looked up before the sentence is finished.
    const {answer} = await api({action: 'prepare', text: instructionText(text), point: point && {key: point.key}});
    if (mic !== session || session.partial !== text) return;
    session.ready = {text: instructionText(text), answer};
    if (answer?.surface) { performance.mark('talk:surface'); stage(answer.surface, true); }
    else unstage();
    if (answer && canSpeak) {
      answer.voice = api({action: 'say', text: answer.say[0].text});
      answer.voice.catch(() => { answer.voice = null; });
    }
  } catch { /* the final transcript still decides */ }
  finally { session.asking = false; }
}
async function finish(session) {
  try {
    await drain(session);
    const {text} = await api({action: 'finish', id: session.id});
    if (mic !== session) return;
    if (!text) { turns.silence(); settle(''); unstage(); return idle(); }
    const kind = turns.final(text);
    if (kind === 'instruction') {
      const ready = session.ready?.text === instructionText(text) ? session.ready.answer : null;
      return submit(text, ready);
    }
    settle('');
    unstage();
    if (kind === 'resume') { if (!resume()) caption('没有被打断的回答', 2500); }
    else if (kind === 'stop') caption(paused ? '已停。说「继续」接着讲' : '在听', 5000);
    else idle();
  } catch (error) { if (mic === session) { turns.silence(); settle(''); caption(error.message, 5000); } }
}

orb.onclick = () => mic ? quiet() : listen();
$('hush').onclick = interrupt;
$('close').onclick = () => $('original').close();
document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  const text = field.value.trim();
  field.value = '';
  if (!text) return;
  if (/^(?:继续|接着说|接着讲)$/.test(text) && resume()) return;
  void submit(text);
};
document.addEventListener('keydown', event => {
  if (event.isComposing || document.querySelector('dialog[open]')) return;
  if (event.code === 'F9' && !event.repeat) { event.preventDefault(); orb.click(); }
  else if (event.key === 'Escape') { if (player.active) interrupt(); else quiet(); }
});
// No background listening: leaving or hiding the page closes the microphone.
document.addEventListener('visibilitychange', () => { if (document.hidden) quiet(); });
pill?.onToggle(() => mic ? (quiet(), pill.hide()) : void listen());
if (pill) {
  field.placeholder = '直接说，或在这里输入';
  const fit = () => pill.size(Math.ceil(document.querySelector('footer').offsetHeight + (thread.hidden ? 0 : document.querySelector('main').scrollHeight)));
  new ResizeObserver(fit).observe(document.querySelector('main'));
  new MutationObserver(fit).observe(thread, {childList: true, subtree: true, attributes: true});
}
addEventListener('pagehide', () => quiet());

const state = await api({action: 'state'}).catch(() => ({}));
canSpeak = !!state.speak;
// Loading takes a while the first time. Until then fixed phrases still work, and the page says so.
async function mind(status) {
  const badge = $('mind');
  if (!status || status.mode === 'off' || !status.name) { badge.textContent = '未启用理解模型 · 只认固定说法'; return; }
  badge.textContent = status.ready ? `${status.name} · ${status.remote ? '外部服务' : '本机'}` : `${status.name} 正在载入`;
  badge.toggleAttribute('data-ready', status.ready);
  if (state.reader && status.ready) badge.textContent += ` · ${state.reader} 负责阅读`;
  if (status.crowded) badge.textContent = `内存不足，${status.name} 没有载入 · 只认固定说法`;
  if (!status.ready) setTimeout(async () => mind(await fetch('/api/mind').then(r => r.json()).catch(() => null)), 700);
}
void mind(state.mind);
if (!state.listen) {
  $('note').textContent = '尚未准备本地语音模型，现在可以用文字对话。运行 scripts/prepare-media.py 后即可开口。';
  field.placeholder = '输入一句话';
}
fetch('/api/system').then(res => res.json()).then(({projects = []}) => {
  const [first] = projects;
  const lines = state.starters?.length ? state.starters : first ? [`${first}项目怎么样`, `把${first}做成三页汇报`, '接着昨天的'] : ['打开工作画布'];
  $('starters')?.replaceChildren(...lines.map(text => button(text, () => submit(text))));
}).catch(() => {});
void works_();
if (location.hash.startsWith('#work=')) {
  const id = decodeURIComponent(location.hash.slice(6));
  history.replaceState(null, '', location.pathname);
  void api({action: 'open-work', id}).then(({answer}) => answer ? respond(answer) : caption('这份结果已经不在了', 4000)).catch(() => {});
}
if (location.hash === '#listen') { history.replaceState(null, '', location.pathname); void listen(); }
