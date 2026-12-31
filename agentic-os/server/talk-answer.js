import {isGoal} from '../public/goal-intent.js';
import {resolve} from '../public/workspace-entry.js';
import {mediaBlocks, mediaKey, mediaReference, mediaStep} from './talk-media.js';
import {draw, keep, kindName, has, outline, page, refresh, rowsOf} from './report.js';
import {describe} from './intent-ops.js';
import {claims} from './claims.js';
import {when} from './talk-memory.js';

// A sentence is a change to the scene in front of the person. Scenes hold authorized rows only;
// nothing here writes, and every factual sentence keeps the row it came from.
const DIGITS = {一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十一: 11, 十二: 12};
const MONTH = /(1[0-2]|0?[1-9]|十[一二]?|[一二三四五六七八九])\s*月/g;
const THIS = /这个|这里|这条|这一?[行点条段张幅]|它/;
const VIEWS = [[/趋势|曲线|走势|指标/, 'trend'], [/里程碑|时间[轴线]|进展/, 'timeline'], [/证据|原文|依据|资料/, 'evidence']];
const number = value => Number(value.toFixed(2)).toString();
const month = item => Number(item.date?.slice(5, 7)) || 0;
const file = item => item.source.split('/').at(-1).replace(/\.\w+$/, '');
const tidy = label => label.replace(/[。.;；\s]+$/, '');
const points = unit => unit === '%' ? ' 个百分点' : unit;
const keyOf = item => item.basis !== undefined ? mediaKey(item) : `${item.id}:${item.line}`;
const same = (a, b) => keyOf(a) === keyOf(b);
const show = item => `${number(item.value)}${item.unit}`;
const reference = item => item.basis !== undefined ? mediaReference(item) : ({key: keyOf(item), id: item.id, hash: item.hash, line: item.line, source: item.source, date: item.date || '',
  label: item.kind === 'trend' ? `${item.metric} ${show(item)}` : item.label});
const say = (text, item) => item ? {text, ref: reference(item)} : {text};

const monthsIn = text => [...text.matchAll(MONTH)].map(([, m]) => DIGITS[m] || Number(m));
export const monthIn = text => monthsIn(text)[0] || 0;

function hold(surface, name = '') {
  const items = kind => surface?.sections.find(s => s.type === kind)?.items || [];
  const trend = items('trend'), timeline = items('timeline');
  return {trend, timeline, evidence: items('evidence').filter(i => i.kind === 'evidence'),
    project: name || trend[0]?.project || timeline[0]?.project || '', metric: trend[0]?.metric || '', unit: trend[0]?.unit || ''};
}
const rows = held => [...held.trend, ...held.timeline, ...held.evidence];
const cited = work => work ? [...new Map(work.lines.flatMap(l => l.refs).map(r => [r.key, {...r, kind: 'evidence', project: ''}])).values()] : [];
const items = scene => scene ? [...cited(scene.work), ...scene.report ? rowsOf(scene.report) : [], ...scene.held.flatMap(rows), ...scene.media ? [scene.media.active, ...scene.media.hits, ...scene.media.extra, ...scene.media.shots] : []] : [];

function overview({trend, timeline, evidence, project, metric}) {
  const out = [], last = trend.at(-1);
  if (last) {
    out.push(say(`${project}的${metric}最新是 ${show(last)}。`, last));
    if (trend.length > 1) {
      const delta = last.value - trend[0].value;
      out.push(say(`比 ${month(trend[0])} 月${delta < 0 ? '低' : '高'} ${number(Math.abs(delta))}${points(last.unit)}。`, trend[0]));
      const fall = trend.map((item, i) => ({item, before: trend[i - 1]})).filter(x => x.before && x.item.value < x.before.value)
        .sort((a, b) => (a.item.value - a.before.value) - (b.item.value - b.before.value))[0];
      if (fall) out.push(say(`${month(fall.item)} 月回落过一次，从 ${show(fall.before)} 降到 ${show(fall.item)}。`, fall.item));
    }
  }
  const milestone = timeline.at(-1);
  if (milestone) out.push(say(`${month(milestone)} 月${milestone.date.length > 7 ? ` ${Number(milestone.date.slice(8, 10))} 日` : ''}，${tidy(milestone.label)}。`, milestone));
  if (!out.length) for (const item of evidence.slice(0, 3)) out.push(say(`${file(item)}第 ${item.line} 行写着：${tidy(item.label).slice(0, 90)}。`, item));
  return out;
}

function about({trend, timeline, evidence}, wanted, why) {
  const at = trend.findIndex(item => month(item) === wanted), point = trend[at], before = trend[at - 1], after = trend[at + 1];
  const near = [...timeline, ...evidence].filter(item => month(item) === wanted), out = [];
  if (point) {
    const delta = before ? point.value - before.value : 0;
    out.push(say(`${wanted} 月是 ${show(point)}` + (before ? `，比 ${month(before)} 月${delta < 0 ? '低' : '高'} ${number(Math.abs(delta))}${points(point.unit)}。` : '。'), point));
  }
  for (const item of near.slice(0, 1)) out.push(say(`同月的${file(item)}写着：${tidy(item.label)}。`, item));
  if (why && point) {
    const next = after && timeline.find(item => month(item) === month(after));
    if (next) out.push(say(`${month(after)} 月${tidy(next.label)}，${after.value > point.value ? '回到' : '到了'} ${show(after)}。`, next));
    out.push(say(near.length ? '资料没有写明因果。' : '资料里没有写明原因。'));
  }
  return out;
}

const best = (trend, sign) => trend.reduce((a, b) => (b.value - a.value) * sign > 0 ? b : a);

// Layout follows content: what is present, and what the person asked to look at.
export function compose(scene, search) {
  if (scene.work) { const {title, form, lines, stale, changes, before, goal} = scene.work; return {title, blocks: [{id: 'brief', type: 'brief', span: 12, form: form || '回答', goal, changes, stale: stale || null, lines, revised: !!before}]}; }
  if (scene.report) return {title: scene.report.title, blocks: [{id: 'report', type: 'report', span: 12, at: scene.report.at, pages: draw(scene.report)}]};
  const [main] = scene.held, many = scene.held.length > 1, blocks = scene.media ? mediaBlocks(scene.media, search) : [];
  if (!main) return {title: scene.media.title, blocks};
  const wants = type => !scene.view || scene.view === type;
  if (scene.compare) blocks.push({id: 'compare', type: 'compare', span: 12, items: scene.compare.map(item => ({...reference(item),
    value: item.value, unit: item.unit, name: `${many ? item.project + ' · ' : ''}${month(item)} 月`}))});
  const series = scene.held.filter(h => h.trend.length && h.metric === main.metric && h.unit === main.unit);
  const milestones = scene.held.flatMap(h => h.timeline).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  const evidence = scene.held.flatMap(h => h.evidence).slice(0, 8);
  const side = !scene.view && milestones.length > 0;
  if (wants('trend') && series.length) blocks.push({id: 'trend', type: 'trend', title: main.metric, span: side ? 7 : 12, unit: main.unit,
    series: series.map(h => ({name: h.project, points: h.trend.slice(-12).map(p => ({...reference(p), value: p.value, month: p.date.slice(0, 7), name: `${month(p)}月`}))}))});
  if (wants('timeline') && milestones.length) blocks.push({id: 'timeline', type: 'list', title: '里程碑', span: scene.view || !series.length ? 12 : 5,
    items: milestones.map(i => ({...reference(i), when: i.date.slice(5), tag: many ? i.project : ''}))});
  if (wants('evidence') && evidence.length) blocks.push({id: 'evidence', type: 'list', title: '原始依据', span: 12,
    items: evidence.map(i => ({...reference(i), when: '', tag: many ? i.project : ''}))});
  return {title: scene.title || [scene.media?.title, ...scene.held.map(h => h.project)].filter(Boolean).join(' 与 ') || '检索结果', blocks};
}

export class Dialogue {
  #scene = null;
  #focus = null;
  #pending = null;
  #review = null;
  #said = [];
  #now = '';
  #past = [];
  #asked = null;
  #stopped = null;
  #filed = Promise.resolve();
  #deck = null; // the last report, still there after looking at something else
  constructor({mind = null, memory = null, apps = null, ask, peek, projects, search = null, works = null, habits = null, insight = null, board = async () => ({cards: []}), goals = () => ({goals: []}), sources = () => [], clock = Date.now, valid = () => true, settled = async () => {}}) { Object.assign(this, {mind, memory, apps, ask, peek, projects, search, works, habits, insight, board, goals, sources, clock, valid, settled}); }

  // What the person last heard decides what an unpointed "this" means.
  heard(ref) { this.#focus = this.#find(ref) || this.#focus; }
  #find(ref) { return ref && items(this.#scene).find(item => keyOf(item) === ref.key) || null; }
  shown(ref) { return this.#find(ref); }

  // A revoked or edited source leaves the conversation, not only the canvas. A source that is only
  // being re-read (`undefined`) is waited for: silence about it would look like a lost thread.
  async #expire(wait) {
    if (this.#scene?.work) {
      const now = this.works?.get(this.#scene.work.id);
      if (!now) { this.#scene = null; this.#focus = null; this.#past = []; }
      else if (now.status === 'done' && now.at === this.#scene.work.at) this.#scene = {...this.#scene, work: now};
      return true;
    }
    const states = () => items(this.#scene).map(this.valid);
    if (wait && states().includes(undefined)) await this.settled();
    const now = states();
    if (!wait && now.includes(undefined)) return false;
    if (now.every(Boolean)) return true;
    // A report is worth keeping: it is drawn again from today's rows, and says so.
    const report = this.#scene?.report && refresh(this.#scene.report, name => hold(this.peek(name), name), ref => this.search?.locate(ref));
    this.#past = [];
    this.#focus = null;
    this.#scene = report ? {held: [], report: {...report, at: Math.min(report.at, report.pages.length - 1)}} : null;
    return true;
  }

  // Pure: the same sentence over the same scene gives the same next scene. Safe to run on half a sentence.
  #step(text, target) {
    const scene = this.#scene, name = this.projects().find(n => text.includes(n)), current = scene?.held.map(h => h.project) || [];
    const to = (change, lines) => ({say: lines, scene: {...scene, compare: null, ...change}});
    if (scene && name && !current.includes(name) && /放进来|加进来|放上来|放到一起|放一起|加上|一起看|也看|也放/.test(text)) {
      const next = hold(this.peek(name), name), base = scene.held[0];
      if (!base) return to({held: [next]}, overview(next).slice(0, 2));
      const pair = next.trend.map(p => [p, base.trend.find(q => q.date === p.date)]).filter(([, q]) => q && q.metric === next.metric).at(-1);
      return to({held: [...scene.held, next].slice(-3), title: ''}, pair ? [say(`${name} ${month(pair[0])} 月是 ${show(pair[0])}，`, pair[0]),
        say(`比${base.project}${pair[0].value < pair[1].value ? '低' : '高'} ${number(Math.abs(pair[0].value - pair[1].value))}${points(next.unit)}。`, pair[1])] : [say(`${name}放进来了。`)]);
    }
    if (scene?.held.length > 1 && current.includes(name) && /去掉|移走|拿掉|不看/.test(text))
      return to({held: scene.held.filter(h => h.project !== name)}, [say(`只留下${current.filter(n => n !== name).join('和')}。`)]);
    if (name && !monthIn(text) && (text.length <= name.length + 4 || /怎么样|如何|进展|情况|分析|复盘/.test(text))) {
      const held = hold(this.peek(name), name);
      return rows(held).length ? {say: overview(held), scene: {held: [held]}, persist: `分析${name}项目进展`} : null;
    }
    if (!scene?.held.length) return null;
    const view = /只看|只要|换成|切到|聚焦/.test(text) && VIEWS.find(([words]) => words.test(text))?.[1];
    if (view) return to({view}, [say({trend: '只留趋势。', timeline: '只留里程碑。', evidence: '只留原始依据。'}[view])]);
    if (/恢复全景|全部显示|都显示|还原/.test(text)) return to({view: null}, [say('都放回来了。')]);

    const lead = scene.held.find(h => h.project === (name || target?.project)) || scene.held[0];
    const months = monthsIn(text), pointed = THIS.test(text) ? target : null;
    if (/比|差多少|相差|对照/.test(text) && lead.trend.length) {
      const pick = [pointed?.kind === 'trend' && pointed, ...months.map(m => lead.trend.find(p => month(p) === m)),
        /最高|最好/.test(text) && best(lead.trend, 1), /最低|最差/.test(text) && best(lead.trend, -1)].filter(Boolean);
      if (/上个月|前一个月/.test(text) && pick[0]) pick.push(lead.trend[lead.trend.indexOf(pick[0]) - 1]);
      if (/最新|现在/.test(text) || pick.length === 1) pick.push(lead.trend.at(-1));
      const [a, b] = pick.filter((item, i) => item && pick.findIndex(x => x && same(x, item)) === i);
      if (a && b) {
        const delta = b.value - a.value;
        return to({compare: [a, b]}, [say(`${month(a)} 月 ${show(a)}，`, a),
          say(`${month(b)} 月 ${show(b)}，${delta < 0 ? '低' : '高'} ${number(Math.abs(delta))}${points(b.unit)}。`, b)]);
      }
    }
    const why = /为什么|为啥|原因|怎么回事|怎么会|后来/.test(text);
    if (pointed && !months.length && (why || /是什么|怎么了|发生|说说|讲讲|详细/.test(text))) {
      if (pointed.kind === 'trend') return to({}, about(lead, month(pointed), why));
      const metric = month(pointed) && lead.trend.find(p => month(p) === month(pointed));
      return to({}, [say(`${file(pointed)}第 ${pointed.line} 行：${tidy(pointed.label)}。`, pointed),
        ...metric ? [say(`当月${metric.metric} ${show(metric)}。`, metric)] : [], ...why ? [say('资料里没有写明原因。')] : []]);
    }
    if (months.length) {
      const lines = about(lead, months[0], why);
      return to({}, lines.length ? lines : [say(`手头的资料里没有 ${months[0]} 月的记录。`)]);
    }
    const sign = /最高|最好|峰值/.test(text) ? 1 : /最低|最差|谷底/.test(text) ? -1 : 0;
    if (sign && lead.trend.length) {
      const top = best(lead.trend, sign);
      return to({}, [say(`${sign > 0 ? '最高' : '最低'}在 ${month(top)} 月，${show(top)}。`, top)]);
    }
    const cited = pointed || this.#focus;
    if (/依据|来源|出处|原文|哪里来|哪来的/.test(text) && cited)
      return to({}, [say(`出自 ${cited.source.split('/').at(-1)}，第 ${cited.line} 行。`, cited)]);
    return null;
  }

  // A change is never made by the sentence that asks for it. It becomes a card, is read back, and waits
  // for a click or for "确认" on its own. Opening access and exporting files are not offered here at all.
  #offer(lines, proposal) {
    this.#pending = {proposal, until: this.clock() + 60_000};
    return {say: lines.map(line => say(line)), proposal};
  }
  #command(text) {
    const words = text.replace(/[\s\p{P}]/gu, ''), nth = this.#scene?.work && /第([一二三四五六七八]|\d)[条点句个].{0,6}(?:依据|出处|来源|哪来|凭什么|怎么来|根据)/.exec(words)?.[1];
    if (nth) return this.#cite(DIGITS[nth] || Number(nth));
    const open = this.#pending && this.#pending.until > this.clock() ? this.#pending.proposal : null;
    if (/^(?:好的?)?(?:确认|确定|同意)(?:写入|执行|开始)?$/.test(words)) {
      this.#pending = null;
      if (open) this.#past = []; // from here "撤销" means this change
      return open ? {confirm: true, say: []} : {say: [say('现在没有等你确认的事。')]};
    }
    if (open && /^(?:取消|算了|不要了|不用了|先不)$/.test(words)) { this.#pending = null; return {cancel: true, say: [say('好，没有写入。')]}; }
    if (/^(?:撤销|撤回)(?:刚才的?|刚才那[条个步]|上一步)?$/.test(words)) {
      const before = this.#past.pop();
      if (!before) return {undo: true, say: []};
      const work = before.work && this.works?.get(before.work.id);
      if (work?.before && work.before.at === before.work.at) this.works.back(work.id); // the earlier draft is the current one again
      this.#scene = before;
      return {say: [say('退回到上一步了。')], surface: compose(before, this.search)};
    }
    return null;
  }
  #revoke(text) {
    const wanted = /(?:撤销|收回|停用)(?:对)?(.+?)的?(?:授权|权限|访问)/.exec(text)?.[1];
    if (!wanted) return null;
    const found = this.sources().filter(s => { const name = s.name.split('/').at(-1).replace(/\.\w+$/, ''); return name.includes(wanted) || wanted.includes(name); });
    if (found.length !== 1) return {say: [say(found.length ? '有几份资料都像，请把名字说完整。' : `没有找到叫“${wanted}”的资料。`)]};
    return this.#offer([`收回“${wanted}”的授权，依赖它的结果和持续关注会一起清除。`, '说“确认”执行。'], {kind: 'revoke', id: found[0].id, text: `${found[0].name}\n收回后，重新授权需要到控制中心手动操作。`});
  }
  // The board and the inbox come to the conversation, so looking at them does not end it.
  async #look(text) {
    if (/(?:看看|看一下|看下|回到|显示).{0,4}画布/.test(text)) {
      const {cards} = await this.board(), kinds = {trend: '指标', note: '笔记', media: '片段', document: '资料', extension: '能力', task: '任务'};
      if (!cards.length) return {say: [say('画布还是空的。')]};
      const count = cards.reduce((n, c) => ({...n, [c.type]: (n[c.type] || 0) + 1}), {});
      return {say: [say(`画布上有 ${cards.length} 张卡片：${Object.entries(count).map(([k, n]) => `${n} 张${kinds[k] || '待核对'}`).join('，')}。`)],
        surface: {title: '工作画布', blocks: [{id: 'board', type: 'board', span: 12, cards: cards.map(({type, title, text, points, unit, idRef, hash, start, kind, speech}) =>
          ({type, title, text: text?.slice(0, 160), speech, unit, points: points?.slice(-12).map(p => p.value), id: idRef, hash, start, kind}))}]}};
    }
    if (/有什么(?:要我看|需要我|变化|新的|待办)|有没有(?:变化|新的|要我看)|错过了什么/.test(text)) {
      const waiting = this.goals().goals.filter(g => g.draft);
      this.#review = waiting[0] || null;
      if (!waiting.length) return {say: [say('没有等你看的，目标都在正常范围。')]};
      const [{draft: {point, text: body}, op, limit, trail = []}] = waiting, before = trail.at(-2);
      return {say: [say(waiting.length > 1 ? `有 ${waiting.length} 份复核在等你。` : '有一份复核在等你。'),
        say(`${point.project}的${point.metric}${before ? `从 ${before.value}${point.unit} 变成` : '现在是'} ${point.value}${point.unit}，${op === 'lt' ? '低于' : '高于'}你定的 ${limit}${point.unit}。`)],
        surface: {title: '等你复核', blocks: [{id: 'inbox', type: 'review', span: 12, metric: point.metric, before: before?.value, value: point.value, unit: point.unit, op, limit, source: `${point.file}:${point.line}`, text: body}]}};
    }
    if (this.works && /^(?:打开|看看?|看一下|显示|回到)(?:一下)?(?:那个|那份|刚才的?|做好的|办好的)?(?:结果|成品|那份)/.test(text)) {
      const work = this.works.list().find(w => w.status === 'done');
      return work ? this.#show(work) : {say: [say('还没有办好的事。')]};
    }
    if (this.#review && /(?:批准|采用|写进|放进|记到).{0,4}(?:复核|草稿|画布|它|结果)|^批准/.test(text)) {
      const {id, draft} = this.#review;
      return this.#offer(['把这份复核写进画布，原件不会改动。', '说“确认”写入。'], {kind: 'approve', id, draft: draft.id, text: draft.text});
    }
    return null;
  }

  #draft(text, target) {
    const whole = this.#scene?.work;
    if (whole && /画布|存|保存|留|记/.test(text) && !(THIS.test(text) && target) && !/记(?:一下|下)?[，,].{3,}/.test(text))
      return this.#offer(['把这份结果和出处记到画布。', '说“确认”写入。'], {kind: 'note', text: `${whole.title}\n${whole.lines.map((l, i) => `${i + 1}. ${l.text}${l.sure ? '' : '（推断）'} 〔${l.refs.map(r => `${r.source.split('/').at(-1)}:${r.line}`).join('、')}〕`).join('\n')}`.slice(0, 3900)});
    const scene = this.#scene, ref = (THIS.test(text) && target) || this.#focus || target;
    if (scene && /(?:画面|界面|这些|这一屏|全部).{0,4}(?:存|保存|放到|放进|留)/.test(text))
      return this.#offer(['把画面用到的来源放进画布，以后跟着资料更新。', '说“确认”写入。'], {kind: 'surface', text: `「${compose(scene, this.search).title}」用到的来源`});
    const note = /(?:记到|写到|写进|加到|放到|放进)(?:工作)?画布|(?:帮我)?记(?:一下|下来|下|一条)|写(?:一条)?笔记/.exec(text);
    if (note) {
      const own = text.slice(note.index + note[0].length).replace(/^(?:这个|这条|这里|这段|这张)?[\s\p{P}]*/u, '').trim();
      if (!own && !ref) return {say: [say('还没有可以记的内容，先问一个问题吧。')]};
      if (!own && ref.basis !== undefined) {
        const {at, label} = reference(ref);
        return this.#offer([at ? `引用 ${file(ref)} 从 ${at.replace(/^0:0?/, '')} 秒开始的这一段。` : `引用照片 ${file(ref)}。`, '说“确认”放进画布。'], {kind: 'clip', ref: reference(ref), text: `${ref.source}${at ? ' ' + at : ''}\n${label}`});
      }
      return this.#offer([`草稿是：${tidy(own || reference(ref).label).slice(0, 60)}。`, '说“确认”写进画布。'],
        {kind: 'note', text: (own || reference(ref).label) + (ref ? `\n依据：${ref.source} ${ref.basis !== undefined ? reference(ref).at : `第 ${ref.line} 行`}` : '')});
    }
    const threshold = /(低于|高于|小于|大于|超过)\s*([\d.]+)/.exec(text);
    if (isGoal(text) || (threshold && /提醒|告诉我|通知|关注|盯/.test(text))) {
      const held = scene?.held[0] || scene?.report?.held[scene.report.project];
      const intent = isGoal(text) && text.includes('项目') ? text : held?.metric && threshold ?
        `持续关注${held.project}项目${held.metric}${/低|小/.test(threshold[1]) ? '低于' : '高于'}${threshold[2]}${held.unit}` : text;
      return this.#offer([`${intent.replace(/^持续关注/, '').replace('项目', '的')}时提醒你，关注 7 天。`, '说“确认”开始。'], {kind: 'goal', text: intent});
    }
    const page = resolve(text);
    return page ? {say: [], go: page.href} : null;
  }

  // Numbers and pictures are two readings of the same request. A named project always means numbers.
  async #next(text, target) {
    const scene = this.#scene, named = this.projects().some(name => text.includes(name));
    const shown = scene?.media && /(?:画面|照片|图片|图|镜头|这[张段幅])(?:里|上|中)?(?:都)?(?:有什么|有些什么|是什么|拍的(?:是)?什么|能看到什么)/.test(text) && (target?.basis !== undefined ? target : scene.media.active);
    if (shown) {
      const seen = this.insight?.caption(shown);
      return {say: seen ? [say(`看上去是：${seen.replace(/[。\s]+$/, '')}。`, shown), say('这是模型看图说的，细节请以画面为准。')] : [say('这个画面我还没来得及细看，空闲时会补上。')], scene: {...scene, media: {...scene.media, active: shown}}};
    }
    const found = named ? null : await mediaStep(text, {search: this.search, target, scene, deictic: THIS.test(text)});
    if (!found) return this.#step(text, target);
    const lines = found.say.map(({text, media, clip}) => ({text, ...media ? {ref: mediaReference(media)} : {}, ...clip ? {clip} : {}}));
    if (!found.media) return {say: lines, scene};
    const media = {...found.media, shots: this.search.timeline(found.media.active)};
    return {say: lines, persist: found.persist, scene: {held: found.keep || (scene?.media && !found.persist) ? scene.held : [], media}};
  }

  async prepared(text, point) {
    this.mind?.listen?.(this.view(), this.#full(text));
    if (!await this.#expire(false)) return null;
    const target = this.#find(point);
    const early = this.#sketch(text);
    if (early) return {say: early.say, surface: compose(early.scene, this.search)};
    const held = this.#pending, change = this.#revoke(text) || this.#draft(text, target);
    this.#pending = held; // a guess mid-sentence must not replace what is waiting for a yes
    if (change || /^(?:确认|确定|同意|取消|算了|撤销|撤回|批准)/.test(text)) return null;
    const step = await this.#next(text, target);
    return step?.scene ? {say: step.say, surface: compose(step.scene, this.search)} : null;
  }

  // The query is recorded behind the reply, not in front of it. The next sentence waits until it is done.
  #file(query) { this.#filed = Promise.resolve(this.ask(query)).catch(() => {}); }
  ready() { this.mind?.listen?.(this.view()); }
  async answer(text, point, extra = {}) {
    await this.#filed;
    const had = this.#scene?.report;
    await this.#expire(true);
    const safe = this.#command(text);
    if (safe) return this.#keep(safe, text);
    if (this.works && this.#scene?.work && /^(?:重做|重新做|更新)(?:一下|一遍|吧|它)?[。]?$/.test(text)) return this.#keep(this.#steer(''), text);
    const stored = this.#scene?.work && /(?:存|放|记|写|保存)(?:到|进|在)?.{0,4}画布/.test(text) && this.#draft(text, this.#find(point));
    if (stored) return this.#keep(stored, text);
    const opened = this.works && /结果|成品|那份/.test(text) && await this.#look(text);
    if (opened) return this.#keep(opened, text);
    // The model decides what was meant. Fixed phrases answer only when no model can.
    const plan = this.mind?.ready ? await this.mind.plan(this.view(extra), this.#full(text)) : null;
    if (!plan) {
      const op = this.#fixed(text);
      return this.#keep(op ? await this.#perform(op, text, point, this.#find(point)) : await this.#route(text, point), text);
    }
    const target = this.#find(point);
    this.#now = this.#full(text);
    let answer = null;
    for (const op of plan.ops) {
      const next = await this.#perform(op, text, point, target);
      answer = answer ? {...next, say: [...answer.say, ...next.say], surface: next.surface || answer.surface} : next;
      if (next.proposal || next.choose || next.need) break;
    }
    if (had && this.#scene?.report && had.held !== this.#scene.report.held && !plan.ops.some(op => op.do === 'report')) answer.say.unshift(say('资料有变化，数字已经换成最新的。'));
    return this.#keep({...answer, understood: {by: plan.by, remote: plan.remote, ms: plan.ms, as: plan.ops.map(describe)}}, text);
  }
  // Without a model: the few phrasings that can be recognised for certain.
  #fixed(text) {
    const words = text.replace(/[\s\p{P}]+$/u, ''), sheet = this.#sketch(words)?.scene.report, digit = m => m ? DIGITS[m] || Number(m) || 2 : 0;
    if (this.works?.ready && !sheet) {
      if (/^(?:早上好|早安?|有什么(?:变化|更新)|资料(?:有)?变(?:了|化)).{0,4}$/.test(words)) return {do: 'brief'};
      if (this.works.current && /^(?:别做了|停下|不用做了|先不做了)$/.test(words)) return {do: 'halt'};
      if (/总结|概括|归纳|风险|隐患|讲了(?:些)?什么|写[一个封份]|起草|哪个更|建议/.test(words) && !this.#scene?.report) return {do: this.works.current && words.length < 14 && /重点|先别|不要|别/.test(words) ? 'steer' : 'do'};
    }
    if (sheet) return {do: 'report', project: sheet.project, count: sheet.pages.length, pages: ['trend', 'timeline', 'evidence'], film: /(?:加上|配上|放上|带上)(.+?)(?:那段|那张|的)?(?:视频|影片|片子)/.exec(words)?.[1] || ''};
    if (/^(?:接着|继续|回到)(?:昨天|上次|刚才).*$/.test(words)) return {do: 'resume'};
    if (/(?:昨天|上次|之前|以前)那?[个一]?版/.test(words)) return {do: 'history'};
    const open = /^(?:帮我)?(?:打开|启动)\s*(.{2,20})$/.exec(words)?.[1];
    if (open && this.apps && !resolve(words)) return {do: 'launch', app: open};
    if (!this.#scene?.report) return null;
    const at = digit(/第\s*([一二两三四五六七八]|\d)\s*页/.exec(words)?.[1]);
    if (/导出|存成|下载/.test(words)) return {do: 'export'};
    if (/(?:换成|改成|变成).*表/.test(words)) return {do: 'page', page: at, kind: 'table'};
    if (/(?:换成|改成|变成).*(?:图|曲线)/.test(words)) return {do: 'page', page: at, kind: 'trend'};
    if (at && /删|去掉|拿掉|不要/.test(words)) return {do: 'page_drop', page: at};
    return null;
  }
  async #route(text, point) {
    const target = this.#find(point), handled = this.#revoke(text) || await this.#look(text) || this.#draft(text, target);
    if (handled) return handled;
    const step = await this.#next(text, target);
    if (step && !step.scene) return {say: step.say};
    if (step) {
      if (step.persist) this.#file(step.persist);
      this.#scene = step.scene;
      this.#focus = this.#find(step.say.find(s => s.ref)?.ref);
      return {say: step.say, surface: compose(step.scene, this.search)};
    }
    const held = hold(await this.ask(text));
    if (!rows(held).length) {
      const known = this.projects().slice(0, 3);
      return {say: [say('已授权的资料里没有找到相关内容。'), ...known.length ? [say(`现在可以聊${known.join('、')}。`)] : []]};
    }
    this.#scene = {held: [held], title: text.slice(0, 40)};
    this.#focus = null;
    return {say: overview(held), surface: compose(this.#scene, this.search)};
  }

  // ---- what the model is told: names, months and the outline. Never a value, never a line of a file.
  view({selected = false} = {}) {
    const scene = this.#scene, held = scene?.held || [], report = scene?.report;
    return {projects: this.projects(), held: held.map(h => h.project).filter(Boolean), metric: held[0]?.metric || '', months: held[0]?.trend.map(month) || [],
      film: scene?.media ? file(scene.media.active) : '', still: scene?.media?.active.kind === 'image', pages: (report || this.#deck) ? (report || this.#deck).pages.map(p => p.look || p.kind) : [], page: report ? report.at + 1 : 0, selected, work: this.#working(),
      before: []};
  }
  // A short reply to our own question only means something together with what was asked for.
  #full(text) { return this.#asked && text.length <= 16 ? `${this.#asked.said.replace(/[\s\p{P}]+$/u, '')}，${text}` : text; }
  think(text, extra) { return this.mind?.ready && !/^(?:确认|确定|同意|取消|算了|撤销|撤回)/.test(text) ? this.mind.plan(this.view(extra), this.#full(text), {guess: true}) : null; }
  turn(at) { const report = this.#scene?.report; if (report && Number.isInteger(at) && report.pages[at]) this.#scene = {...this.#scene, report: {...report, at}}; }
  stopped(say) { this.#stopped = say; this.#save(); }
  forget() { this.#past = []; this.#said = []; }

  async #perform(op, text, point, target) {
    if (!this.#scene?.report && this.#deck && ['page', 'page_add', 'page_drop', 'page_move', 'rewrite', 'export'].includes(op.do)) {
      const report = refresh(this.#deck, name => hold(this.peek(name), name), ref => this.search?.locate(ref));
      if (report) this.#scene = {held: [], report};
    }
    const scene = this.#scene, go = sentence => this.#route(sentence, point), lead = scene?.held[0];
    this.#asked = null;
    if (!['explain', 'source', 'note', 'keep', 'film'].includes(op.do)) point = null;
    // With a review open, putting "it" on the board means the review. It is still only proposed.
    if (this.#review && ['board', 'keep', 'note', 'search'].includes(op.do)) {
      const review = /写|放|存|记|批准|采用/.test(text) && await this.#look(text);
      if (review?.proposal) return review;
    }
    switch (op.do) {
      case 'show': {
        const name = op.project || lead?.project || scene?.report?.project || (this.projects().length === 1 ? this.projects()[0] : '');
        if (!name) return this.#choose('想看哪个项目？', this.projects());
        if (op.view === 'all') return scene?.view && lead?.project === name ? go('恢复全景') : go(`${name}怎么样`);
        if (lead?.project !== name) await go(`${name}怎么样`);
        return go({trend: '只看趋势', timeline: '只看里程碑', evidence: '只看原文'}[op.view]);
      }
      case 'add': return go(scene && !scene.report ? `把${op.project}也放进来` : `${op.project}怎么样`);
      case 'drop': return go(`去掉${op.project}`);
      case 'explain': {
        const at = target || this.#focus;
        if (op.month) { if (!lead && scene?.report) return this.#from(scene.report, `${op.month}月为什么`, go); return go(`${op.month}月为什么`); }
        return at ? this.#route('这个为什么', {key: keyOf(at)}) : this.#choose('想问哪个月？', (lead?.trend || []).slice(-3).map(p => `${month(p)} 月`));
      }
      case 'compare': {
        const trend = lead?.trend || [], at = name => name === '最新' ? trend.at(-1) : name === '上月' ? trend.at(-2) : name === '最高' ? best(trend, 1) : name === '最低' ? best(trend, -1) : trend.find(p => month(p) === Number(name));
        if (!trend.length) return scene?.report ? this.#from(scene.report, null, () => this.#perform(op, text, point, target)) : {say: [say('先说一个项目，我再来比较。')]};
        const a = at(op.a), b = at(op.b);
        if (!a || !b || a === b) return {say: [say(a === b ? '这两个是同一个月，没有可比的。' : '手头的资料里没有这个月份。')]};
        return go(`${month(a)}月和${month(b)}月比一下`);
      }
      case 'peak': return go(op.which === '最高' ? '最高是哪个月' : '最低是哪个月');
      case 'history': return this.#history();
      case 'find': {
        // "Which video is this one in" is about the picture on screen, whatever words the model kept.
        if (scene?.media && THIS.test(text) && /像|相似|出现在|哪[一]?段|哪个视频/.test(text)) return this.#route('这张相似的是哪段', {key: keyOf(scene.media.active)});
        const heard = op.by === '台词' && this.search?.ready && ((await this.search.find('语音：' + op.query)).length || this.search.nearly(op.query).length);
        // Nobody said it: then it was how the picture looked that the person remembered.
        return go(op.by === '台词' && (heard || !this.search?.ready) ? `谁提到了${op.query}` : `${op.query}的${/照片|图片|相片|张/.test(text) ? '照片' : '视频'}${/说|讲|聊|声音/.test(text) ? '说了什么' : ''}`);
      }
      case 'film': return scene?.media ? go({play: '这段说了什么', next: '下一段', previous: '上一段', similar: '这张相似的是哪段'}[op.move]) : {say: [say('现在没有在放的视频。')]};
      case 'report': return this.#report(op);
      case 'page': case 'page_add': case 'page_drop': case 'page_move': case 'rewrite':
        return scene?.report ? this.#edit(op) : {say: [say('现在没有打开的汇报。先说要做哪个项目的汇报。')]};
      case 'note': return this.#draft(op.text ? `记到画布，${op.text}` : '记一下这个', target) || go(text);
      case 'keep': return op.what === 'clip' && (scene?.media || target?.basis !== undefined) ? this.#draft('把这段放进画布', target || scene.media.active) : this.#draft('把画面存到画布', target) || {say: [say('画面还是空的。')]};
      case 'watch': return this.#draft(`${op.when}${op.limit}就提醒我`, target);
      case 'revoke': return this.#revoke(`收回${op.source.replace(/[\s\p{P}]|(?:那个|这个|那份|这份)?(?:表格?|文件|资料|文档)$/gu, '')}的授权`) || {say: [say('要收回哪份资料？请说出名字。')]};
      case 'source': return go('依据');
      // "Is there anything for me" and "show me what I kept" sit close together for a small model.
      case 'board': return this.#look(/要我|等我|需要我|待办|处理/.test(text) ? '有什么要我看的' : '看看画布');
      case 'inbox': return this.#look('有什么要我看的');
      case 'resume': return this.#resume();
      case 'export': return scene?.work ? {say: [say('文档准备好了。导出要你亲手按一下，按回车就行。')], file: 'word'} : scene?.report ? {say: [say('文件准备好了。导出要你亲手按一下，按回车就行。')], file: true} : {say: [say('现在没有可以导出的汇报。')]};
      case 'check': return {say: [], need: 'selection'};
      case 'launch': return this.#launch(op.app);
      case 'ask': return this.#choose(op.question, op.options);
      case 'do': return this.#begin(this.#now || text);
      case 'steer': return this.#steer(text);
      case 'halt': { const work = this.works?.current && this.works.halt(this.works.current.id); return {say: [say(work ? '好，停下了。' : '现在没有正在办的事。')]}; }
      case 'brief': return this.brief();
      case 'habit': return this.#habit(op.text);
      case 'learn': return this.#learn(op.source);
      default: return go(op.query || text);
    }
  }
  #choose(question, options) {
    this.#asked = {said: this.#now};
    return {say: [say(question)], choose: options.filter(Boolean).slice(0, 3)};
  }
  // A question asked while a report is open looks at the project behind it. The report is one "撤销" away.
  #from(report, sentence, go) {
    this.#past.push(this.#scene);
    this.#scene = {held: [report.held[report.project]]};
    return go(sentence);
  }
  async #launch(name) {
    if (!this.apps) return {say: [say('打开软件需要在桌面版里使用。')]};
    try {
      const app = await this.apps.launch(name);
      return {say: [say(app ? `打开 ${app.name} 了。` : `没有找到叫“${name.slice(0, 20)}”的软件。`)], ...app ? {launched: app.name} : {}};
    } catch { return {say: [say('没有打开成功。')]}; }
  }

  // ---- open work: it runs beside the conversation and comes back when there is room for it
  #working() {
    const work = this.works?.current || (this.#scene?.work && this.works?.get(this.#scene.work.id));
    return work ? `${work.goal.slice(0, 40)}${work.status === 'done' ? '（已办完）' : ''}` : '';
  }
  #begin(goal) {
    if (!this.works?.ready) return this.#route(goal);
    const waiting = this.works.busy, work = this.works.begin(goal);
    this.#began.set(work.id, this.#scene);
    return {say: [say(waiting ? '记下了，前一件办完就做这件。' : '好，我去看资料，你可以接着说。')], work: work.id};
  }
  #steer(text) {
    const id = this.works?.current?.id || this.#scene?.work?.id;
    if (!id) return this.#begin(text);
    if (this.#scene?.work?.id === id) this.#past.push(this.#scene);
    const work = this.works.steer(id, text), habit = this.habits?.notice(text);
    if (!work) return {say: [say('那件事已经不在了。')]};
    this.#began.set(id, this.#scene);
    if (!habit) return {say: [say('好，按这个改。')], work: id};
    return {...this.#offer(['好，按这个改。', `你几次都这样要求，以后都${habit.replace(/^能/, '')}？说“确认”我就记住。`], {kind: 'habit', text: habit}), work: id};
  }
  #began = new Map(); // what was on screen when each piece of work began
  #show(work, keep = true) {
    if (keep && this.#scene && this.#scene.work?.id !== work.id) this.#past.push(this.#scene);
    this.#scene = {held: [], work};
    this.#focus = null;
    return {say: [say(`这是“${work.title.slice(0, 24)}”。`)], surface: compose(this.#scene, this.search)};
  }
  open(id) { const work = this.works?.get(id); return work?.status === 'done' ? this.#keep(this.#show(work), `看“${work.title.slice(0, 20)}”`) : null; }
  // Finished work is announced once. It takes the screen only if the person has not moved on to something else.
  news() {
    const item = this.works?.take();
    if (!item) return null;
    const work = this.works.get(item.id);
    if (!work) return null;
    if (item.status !== 'done') return {say: item.say.map(line => say(line)), work: item.id, news: true};
    const before = this.#began.get(item.id), free = !this.#scene || this.#scene === before || this.#scene.work?.id === item.id, lines = work.lines;
    this.#began.delete(item.id);
    const surface = free ? this.#show(work, false).surface : undefined, head = work.form ? '写好了。' : lines.length > 1 ? '看完了。' : '';
    if (free) this.#save();
    if (!free) return {say: [say(`刚才让我办的“${work.goal.slice(0, 18)}”好了，说“看结果”就打开。`)], work: item.id, news: true, next: ['看结果']};
    return {say: [...head ? [say(head)] : [], ...lines.slice(0, work.form ? 2 : 3).map(l => ({text: l.sure ? l.text : /^(?:我|看起来)/.test(l.text) ? l.text : `我判断，${l.text}`, ref: l.refs[0]})), ...lines.length > (work.form ? 2 : 3) ? [say(`一共 ${lines.length} 条，都在屏幕上。`)] : []],
      surface, work: item.id, news: true, next: this.#next3({})};
  }
  #cite(n) {
    const line = this.#scene.work.lines[n - 1];
    if (!line) return {say: [say(`一共只有 ${this.#scene.work.lines.length} 条。`)]};
    this.#focus = this.#find(line.refs[0]);
    return {say: [...line.sure ? [] : [say('这一条是我的判断，依据是这些。')], ...line.refs.map(ref => ({text: `${file(ref)}第 ${ref.line} 行：${tidy(ref.label).slice(0, 110)}。`, ref}))]};
  }
  #habit(text) {
    if (!this.habits || !text) return {say: [say('要记住什么习惯？请说完整一点。')]};
    return this.#offer([`以后都照这个来：${tidy(text)}。`, '说“确认”记住。'], {kind: 'habit', text: tidy(text)});
  }
  #learn(name) {
    const found = this.habits?.find(name) || [];
    if (found.length !== 1) return {say: [say(found.length ? '有几份资料都像，请把名字说完整。' : `没有找到“${name.slice(0, 20)}”这份资料。`)]};
    return this.#offer([`以后写东西，照“${file({source: found[0].name})}”的口吻和顺序。只学写法，不搬内容。`, '说“确认”记住。'], {kind: 'learn', id: found[0].id, text: found[0].name});
  }
  // What moved since the person last asked, what it touches, and what is waiting.
  brief() {
    const changes = this.insight?.changes() || [], stale = (this.works?.list() || []).filter(w => w.stale), waiting = this.goals().goals.filter(g => g.draft), open = this.works?.current;
    this.insight?.mark();
    if (!changes.length && !stale.length && !waiting.length) return {say: [say(open ? `资料没有变化。“${open.goal.slice(0, 18)}”还在办。` : '资料没有变化，也没有等你处理的事。')]};
    const edited = changes.filter(c => c.kind === 'changed'), fresh = changes.filter(c => c.kind === 'new'), gone = changes.filter(c => c.kind === 'gone'), lines = [];
    if (edited.length) lines.push(say(`${edited.length} 份资料改过。`));
    for (const c of edited.slice(0, 2)) if (c.lines[0]) lines.push({text: c.lines[0].before ? `${file({source: c.name})}里，“${tidy(c.lines[0].before).slice(0, 60)}”改成了“${tidy(c.lines[0].text).slice(0, 60)}”。` : `${file({source: c.name})}多了一条：${tidy(c.lines[0].text).slice(0, 80)}。`, ref: c.lines[0].refs[0]});
    if (fresh.length) lines.push(say(`新来了 ${fresh.length} 份：${fresh.slice(0, 3).map(c => file({source: c.name})).join('、')}。`));
    if (gone.length) lines.push(say(`${gone.length} 份资料不在了。`));
    if (stale.length) lines.push(say(`“${stale[0].title.slice(0, 20)}”用到的资料变了，说“重做”我就更新。`));
    if (waiting.length) lines.push(say(`还有 ${waiting.length} 份复核在等你。`));
    if (stale.length) { if (this.#scene) this.#past.push(this.#scene); this.#scene = {held: [], work: stale[0]}; }
    return {say: lines, surface: {title: '有什么变化', blocks: [{id: 'changes', type: 'changes', span: 12, items: changes.slice(0, 8), stale: stale.slice(0, 4).map(({id, title, stale: names}) => ({id, title, names})), waiting: waiting.length}]}};
  }

  // ---- reports
  #page(p, i) { return {text: `第 ${i + 1} 页，${p.line}`, page: i, ...p.refs[0] ? {ref: p.refs[0]} : {}}; }
  // While the person is still talking: the outline as far as it can be told. The model settles it afterwards.
  #sketch(text) {
    const project = this.projects().find(n => text.includes(n));
    if (!project || !/汇报|幻灯片|材料|简报|ppt/i.test(text)) return null;
    const said = /([一二两三四五六七八]|\d)\s*页/.exec(text)?.[1], held = hold(this.peek(project), project);
    if (!rows(held).length) return null;
    const pages = outline(['trend', 'timeline', 'evidence'], Math.min(8, DIGITS[said] || Number(said) || (said === '两' ? 2 : 3)), held, null);
    const scene = {held: [], report: {title: `${project} · 项目汇报`, project, held: {[project]: held}, pages, at: 0}};
    return {scene, say: [say(`好，${pages.length} 页。`)]};
  }
  async #report({project, count, pages: kinds, film}) {
    const now = this.#scene, name = project || now?.held[0]?.project || now?.report?.project || (this.projects().length === 1 ? this.projects()[0] : '');
    if (!name) return this.#choose('做哪个项目的汇报？', this.projects());
    const held = hold(this.peek(name), name);
    if (!rows(held).length) return {say: [say(`没有找到${name}的资料。`)]};
    const media = film ? (await this.search?.find(`${film}的视频`))?.[0] : kinds.includes('media') ? now?.media?.active : null;
    const pages = outline(kinds, Math.min(8, Math.max(1, count)), held, media);
    if (media && film) pages.find(p => p.kind === 'media').title = film.slice(0, 16);
    if (now) this.#past.push(now);
    this.#file(`分析${name}项目进展`);
    this.#scene = {held: [], report: {title: `${name} · 项目汇报`, project: name, held: {[name]: held}, pages, at: 0}};
    this.#focus = null;
    const drawn = draw(this.#scene.report);
    return {say: [say(`好，${pages.length} 页。`), ...drawn.map((p, i) => p.kind === 'media' ? {text: `第 ${i + 1} 页，${film || '现场画面'}，原声也在。`, page: i, ref: p.refs[0]} : this.#page(p, i)),
      ...film && !media ? [say(`没有找到“${film.slice(0, 20)}”的视频，这一页先没放。`)] : pages.length < count ? [say(`资料只够做 ${pages.length} 页。`)] : []], surface: compose(this.#scene, this.search)};
  }
  async #edit(op) {
    const scene = this.#scene, {report} = scene, at = (op.page || report.at + 1) - 1, spec = report.pages[at], held = report.held[spec?.project || report.project];
    if (op.do !== 'page_add' && !spec) return {say: [say(`这份汇报只有 ${report.pages.length} 页。`)]};
    const put = (pages, next, lines) => {
      this.#past = [...this.#past, scene].slice(-20);
      this.#scene = {held: [], report: {...report, pages, at: next}};
      return {say: lines, surface: compose(this.#scene, this.search)};
    };
    const swap = to => report.pages.map((p, i) => i === at ? {...p, ...to} : p);
    if (op.do === 'page') {
      if (spec.kind === 'media' && op.kind !== 'media' || op.kind === 'media') return {say: [say('影像页不能换成别的样子，可以删掉它，或者另加一页。')]};
      if (op.kind !== 'table' && !has(op.kind, held)) return {say: [say(`没有可以做成${kindName(op.kind)}的资料。`)]};
      const next = op.kind === 'table' ? {look: 'table'} : {kind: op.kind, look: null, edit: null};
      return put(swap(next), at, [{text: `第 ${at + 1} 页换成${op.kind === 'table' ? '表格' : kindName(op.kind)}了，其他页没动。`, page: at}]);
    }
    if (op.do === 'rewrite') {
      if (spec.kind === 'media') return {say: [say('这一页是原声，不能改写别人说过的话。')]};
      const now = draw(report)[at], text = await this.mind.rewrite(now.line, op.how);
      if (!text) return {say: [{text: '改写后的句子动到了数字或说法，我没有采用，原句还在。', page: at}]};
      return put(swap({edit: {from: now.plain, text}}), at, [{text: `改成：${text}`, page: at, ref: now.refs[0]}]);
    }
    if (op.do === 'page_drop') {
      if (report.pages.length === 1) return {say: [say('只剩这一页了。')]};
      return put(report.pages.filter((_, i) => i !== at), Math.min(at, report.pages.length - 2), [{text: `第 ${at + 1} 页拿掉了，还有 ${report.pages.length - 1} 页。`, page: Math.min(at, report.pages.length - 2)}]);
    }
    if (op.do === 'page_move') {
      const to = Math.min(report.pages.length, Math.max(1, op.to)) - 1, pages = report.pages.filter((_, i) => i !== at);
      pages.splice(to, 0, spec);
      return put(pages, to, [{text: `挪到第 ${to + 1} 页了。`, page: to}]);
    }
    if (report.pages.length >= 8) return {say: [say('最多做 8 页。')]};
    const media = op.kind === 'media' ? (op.film ? (await this.search?.find(`${op.film}的视频`))?.[0] : null) : null;
    if (op.kind === 'media' ? !media : !has(op.kind, held || Object.values(report.held)[0])) return {say: [say(op.kind === 'media' ? '没有找到这段视频。' : `没有可以做成${kindName(op.kind)}的资料。`)]};
    const added = page(op.kind, media ? {media, title: op.film.slice(0, 16)} : {}), last = report.pages.length;
    return put([...report.pages, added], last, [{text: `加在第 ${last + 1} 页了。`, page: last}]);
  }
  // Called for a file the person has just asked for by hand.
  finished() { const work = this.#scene?.work; return work ? this.works?.get(work.id) : null; }
  report() {
    const report = this.#scene?.report || this.#deck && refresh(this.#deck, name => hold(this.peek(name), name), ref => this.search?.locate(ref));
    return report ? {title: report.title, pages: draw(report), media: new Map(report.pages.filter(p => p.media).map(p => [p.id, p.media])), sources: rowsOf(report)} : null;
  }

  // ---- yesterday
  #save() {
    const scene = this.#scene;
    if (!this.memory || !scene) return;
    const trend = (scene.report ? Object.values(scene.report.held) : scene.held).filter(h => h.trend.length)
      .map(h => ({project: h.project, metric: h.metric, unit: h.unit, points: h.trend.map(({date, value}) => ({date, value}))}));
    const note = this.#pending?.proposal.kind === 'note' ? this.#pending.proposal.text : null;
    this.memory.save({said: this.#said.slice(-6), trend, view: scene.view || null, title: scene.title || '', held: scene.held.map(h => h.project).filter(Boolean),
      compare: scene.compare?.map(i => i.date) || null, work: scene.work?.id || null, media: scene.media ? {id: scene.media.active.id, hash: scene.media.active.hash, start: scene.media.active.start, title: scene.media.title} : null,
      report: scene.report ? keep(scene.report) : null, note, stopped: this.#stopped}, items(scene).map(i => i.id));
  }
  #keep(answer, text) {
    if (this.#scene) this.#deck = this.#scene.report || this.#deck;
    if (answer.file) answer.surface = compose(this.#scene, this.search);
    if (!answer.confirm && !answer.cancel && !answer.undo) this.#said = [...this.#said, text.slice(0, 60)].slice(-6);
    if (!answer.confirm) this.#stopped = null;
    this.#save();
    this.mind?.listen?.(this.view()); // the new screen is read now, before the next sentence
    return {...answer, next: answer.choose ? [] : this.#next3(answer)};
  }
  // Two or three things worth saying from here. They come from what is on screen, so each of them works.
  #next3({proposal, need, file: ready}) {
    const scene = this.#scene, lead = scene?.held[0];
    if (proposal || need || ready || !scene) return [];
    if (scene.report) {
      const now = draw(scene.report)[scene.report.at];
      return [now.kind !== 'media' && now.look !== 'table' ? '这页换成表格' : '', now.kind !== 'media' ? '这句短一点' : '', '导出 PPT'].filter(Boolean);
    }
    if (scene.work) return [scene.work.stale ? '重做' : '第一条依据是什么', '写短一点', '导出 Word'];
    if (scene.media) return ['下一段', '把这段放进画布', '还有相似的画面吗'];
    const low = lead?.trend.find((p, i, all) => i && p.value < all[i - 1].value), other = this.projects().find(n => !scene.held.some(h => h.project === n));
    return [low && monthIn(this.#said.at(-1) || '') !== month(low) ? `${month(low)}月为什么降了` : '', other && scene.held.length < 2 ? `把${other}也放进来` : '', lead?.project ? `把${lead.project}做成三页汇报` : ''].filter(Boolean).slice(0, 3);
  }
  async #resume() {
    const [last] = this.memory?.earlier() || [];
    if (!last) return {say: [say('还没有更早的对话。从今天起，我会记得停在哪里。')]};
    const locate = ref => ref && this.search?.locate(ref), at = when(last.at, this.clock()), known = new Set(this.projects());
    let scene = null;
    const work = last.work && this.works?.get(last.work);
    if (work?.status === 'done') scene = {held: [], work};
    if (!scene && last.report && known.has(last.report.project)) {
      const held = Object.fromEntries(last.report.projects.filter(n => known.has(n)).map(n => [n, hold(this.peek(n), n)]));
      const pages = last.report.pages.map(p => p.kind === 'media' ? {...p, media: locate(p.media)} : p).filter(p => p.kind === 'media' ? p.media : has(p.kind, held[p.project || last.report.project]));
      if (pages.length) scene = {held: [], report: {title: last.report.title, project: last.report.project, held, pages, at: Math.min(last.report.at, pages.length - 1)}};
    }
    if (!scene) {
      const held = last.held.filter(n => known.has(n)).map(n => hold(this.peek(n), n)), active = locate(last.media);
      const compare = last.compare?.map(date => held[0]?.trend.find(p => p.date === date));
      if (held.length || active) scene = {held, view: last.view, title: last.title, compare: compare?.every(Boolean) ? compare : null,
        ...active ? {media: {title: last.media.title, active, hits: [active], extra: [], shots: this.search.timeline(active)}} : {}};
    }
    if (!scene) return {say: [say(`上次是${at}，但当时用到的资料已经不可用了。`)]};
    this.#scene = scene;
    this.#past = [];
    this.#focus = null;
    this.#said = [];
    const said = last.said.at(-1), changed = scene.report && last.report && last.trend.some(old => (scene.report.held[old.project]?.trend || []).some(p => old.points.find(q => q.date === p.date)?.value !== p.value));
    const lines = [say(`${at}，你停在${scene.report ? `${scene.report.title}的第 ${scene.report.at + 1} 页` : scene.work ? `“${scene.work.title.slice(0, 24)}”` : scene.held.length ? scene.held.map(h => h.project).join('和') : last.media.title}。`),
      ...said ? [say(`最后说的是“${said}”。`)] : [], ...changed ? [say('这期间资料有变化，页面已经用上新数字。')] : []];
    const surface = compose(scene, this.search);
    if (last.note) {
      const draft = this.#offer(['还有一条笔记没有确认，说“确认”写进画布。'], {kind: 'note', text: last.note});
      return {say: [...lines, ...draft.say], proposal: draft.proposal, surface};
    }
    return {say: lines, surface, ...last.stopped ? {paused: last.stopped} : {}};
  }
  #history() {
    const scene = this.#scene, earlier = this.memory?.earlier() || [], name = scene?.held[0]?.project || scene?.report?.project || earlier.find(e => e.trend.length)?.trend[0].project;
    const versions = earlier.flatMap(e => e.trend.filter(t => t.project === name).map(t => ({...t, at: e.at})));
    if (!versions.length) return {say: [say('还没有更早的版本可以比。从现在起，我会记下每次看到的数字。')]};
    const held = hold(this.peek(name), name), differs = old => held.trend.some(p => { const was = old.points.find(q => q.date === p.date); return !was || was.value !== p.value; });
    const old = versions.find(differs) || versions[0], label = when(old.at, this.clock());
    const table = held.trend.slice(-10).map(p => { const was = old.points.find(q => q.date === p.date)?.value; return {...reference(p), name: `${month(p)} 月`, after: p.value, before: was ?? null, changed: was !== p.value}; });
    const moved = table.filter(r => r.changed), point = r => held.trend.find(p => keyOf(p) === r.key);
    if (scene?.report) this.#past.push(scene);
    this.#scene = {held: [held]};
    this.#focus = moved[0] ? point(moved[0]) : null;
    return {say: moved.length ? [say(`和${label}看到的那版比，有 ${moved.length} 处不一样。`), ...moved.slice(0, 3).map(r => say(r.before === null ? `${r.name}是新增的，${number(r.after)}${held.unit}。` : `${r.name}从 ${number(r.before)}${held.unit} 改成了 ${number(r.after)}${held.unit}。`, point(r)))]
      : [say(`和${label}看到的一样，没有变化。`)], surface: {title: `${name} · 两个版本`, blocks: [{id: 'diff', type: 'diff', span: 12, title: held.metric, unit: held.unit, before: label, after: '现在', rows: table}]}};
  }

  // ---- a sentence selected in another program
  async check(text) {
    const found = claims(text, {projects: this.projects(), held: name => hold(this.peek(name), name), fallback: this.#scene?.held[0]?.project});
    const words = {right: '一致', wrong: '不一致', missing: '查不到'};
    if (!found.length) return this.#keep({say: [say('选中的文字里没有能直接核对的数字。')], surface: {title: '核对', blocks: [{id: 'check', type: 'check', span: 12, text: text.slice(0, 400), rows: []}]}}, '核对选中的文字');
    const lines = found.flatMap(({project, said, unit, month: m, point, verdict, elsewhere}) => verdict === 'right' ? [say(`${m} 月的 ${number(said)}${unit} 和资料一致。`, point)]
      : verdict === 'missing' ? [say(`资料里没有${project} ${m} 月的记录。`)] : [say(`选中的写着 ${number(said)}${unit}，资料里 ${m} 月是 ${show(point)}。`, point), ...elsewhere ? [say(`${number(said)}${unit} 其实是 ${month(elsewhere)} 月的。`, elsewhere)] : []]);
    const name = found[0].project;
    this.#scene = {held: [hold(this.peek(name), name)]};
    this.#focus = found[0].point || null;
    return this.#keep({say: lines, surface: {title: '核对选中的文字', blocks: [{id: 'check', type: 'check', span: 12, text: text.slice(0, 400),
      rows: found.map(f => ({said: `${number(f.said)}${f.unit}`, name: `${f.project} · ${f.month} 月`, actual: f.point ? show(f.point) : '无记录', verdict: words[f.verdict], ok: f.verdict === 'right', ...f.point ? reference(f.point) : {}}))}]}}, '核对选中的文字');
  }
}
