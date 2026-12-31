import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {gather, linesOf, readGrammar, readPlan, verify} from '../server/reader.js';
import {interpret} from '../server/surface-plan.js';
import {Works, workFile} from '../server/works.js';
import {Habits} from '../server/habits.js';
import {Insight} from '../server/insight.js';
import {Dialogue} from '../server/talk-answer.js';
import {settle} from '../server/intent-ops.js';

const paper = (name, text, hash = 'h1') => ({id: name, hash, name, text, facts: interpret(text, name)});
const REVIEW = '# 星舟项目 · 评审纪要\n\n端侧版本原定 12 月 20 日交付，现改到 1 月 8 日。\n召回从 74.6% 升到 81.3%，验收线是 85%。\n测试机器预计 12 月 29 日送达。\n量化版本还没有测过。\n周岚负责对外确认。';
const TABLE = '项目,日期,召回(%)\n星舟,2026-12-04,80.2\n星舟,2026-12-11,81.0';
const OTHER = '# 云帆项目 · 周报\n\n两个园区运行稳定。\n预算已使用 64%。\n第三个园区推迟到 1 月 15 日。\n培训放在施工之前。\n本周没有中断。';
const papers = () => [paper('会/评审纪要.md', REVIEW), paper('数/测试.csv', TABLE), paper('云/周报.md', OTHER)];
const names = lines => [...new Set(lines.map(l => l.source))];
const fresh = () => { const db = new DatabaseSync(':memory:'); db.exec('CREATE TABLE canvas_denied(id TEXT PRIMARY KEY)'); return db; };
const tick = () => new Promise(done => setTimeout(done, 5));
const until = async ok => { for (let i = 0; i < 400 && !ok(); i++) await tick(); assert.ok(ok(), 'timed out'); };

test('a sentence is kept only when the lines it names say so', () => {
  const lines = linesOf(papers()[0]);
  assert.deepEqual(lines.map(l => l.line), [3, 4, 5, 6, 7]);
  assert.equal(verify('事实 [2] 召回升到 81.3%，验收线是 85%。', lines).sure, true);
  assert.match(verify('事实 [2] 召回升到 91.3%。', lines).dropped, /数字/);
  assert.match(verify('事实 [2] 召回降到 81.3%。', lines).dropped, /方向/);
  assert.match(verify('推断 [2] 资料里没有提到预算。', lines).dropped, /没有/);
  assert.equal(verify('事实 [9] 不存在的行。', lines), null);
  assert.equal(verify('随便写一句', lines), null);
  // The difference of two cited figures is arithmetic; it is allowed and is never called a quotation.
  assert.equal(verify('事实 [2] 召回升了 6.7 个百分点。', lines).sure, false);
  // A true figure from an unnamed line gets that line named.
  assert.deepEqual(verify('推断 [4] 量化版本没测过，测试机器 12 月 29 日才送达。', lines).at, [3, 2]);
  assert.equal(verify('事实 [3] 测试机器 12 月 29 日送达，所以时间很紧。', lines).sure, false, 'a cause the paper does not state is a judgement');
});

test('reading takes the named papers, leaves out what was set aside, and finds nothing when there is nothing', () => {
  const projects = ['星舟', '云帆'], docs = papers();
  assert.deepEqual(names(gather(docs, {goal: '评审纪要讲了什么', projects}).lines), ['会/评审纪要.md']);
  assert.deepEqual(new Set(names(gather(docs, {goal: '星舟和云帆哪个风险大', projects}).lines)), new Set(docs.map(d => d.name)));
  assert.ok(!names(gather(docs, {goal: '星舟和云帆的交付', avoid: ['云帆'], projects}).lines).includes('云/周报.md'));
  assert.equal(gather(docs, {goal: '把报税文件整理成一页', look: ['报税', '税务'], projects}).lines.length, 0);
  assert.deepEqual(readPlan('查找: 延期 推迟\n判断: 无\n成品: 给市场部的邮件\n不看: 云帆\n重点: 无'), {look: ['延期', '推迟'], judge: '', form: '给市场部的邮件', avoid: ['云帆'], focus: []});
  assert.match(readGrammar(2), /n ::= "1" \| "2"/);
});

test('what the screen rules out is not left to a model', () => {
  const view = {projects: ['星舟', '云帆'], work: '写给市场部的邮件'}, one = (op, said, v = view) => settle([op], said, v)[0].do;
  assert.equal(one({do: 'report', project: '星舟'}, '把报税文件做成一页'), 'do');
  assert.equal(one({do: 'report', project: '星舟'}, '把星舟做成三页汇报'), 'report');
  assert.equal(one({do: 'compare', a: '1', b: '2'}, '星舟和云帆哪个风险大'), 'do');
  assert.equal(one({do: 'rewrite', page: 0}, '语气别那么硬'), 'steer');
  assert.equal(one({do: 'steer'}, '换个说法', {projects: []}), 'do');
  assert.equal(one({do: 'check'}, '预算够不够撑到春节'), 'do');
  assert.equal(one({do: 'compare', a: '6', b: '最新'}, '比一下'), 'ask');
  assert.equal(one({do: 'compare', a: '9', b: '最高'}, '九月跟表现最好的那个月差多少'), 'compare');
});

// Stands in for the model: a plan, then sentences, each released when the test says so.
function engine(script) {
  const calls = [];
  return {calls, name: '测试模型', available: true, resident: true, crowded: false, start: async () => {}, close() {},
    async complete({system, context, ask, signal, onText = () => {}}) {
      calls.push({ask, context});
      const text = await script({plan: /五个空/.test(system), ask, context, n: calls.length});
      signal?.throwIfAborted();
      onText(text + '\n');
      return {text};
    }};
}
const PLAN = (form = '无', avoid = '无') => `查找: 交付 延期\n判断: 无\n成品: ${form}\n不看: ${avoid}\n重点: 无`;
const make = (script, docs = papers) => {
  const db = fresh(), habits = new Habits({db, root: 'r', docs}), model = engine(script);
  const works = new Works({db, root: 'r', engine: model, docs, projects: () => ['星舟', '云帆'], habits});
  return {db, habits, works, model};
};

test('work goes on beside the conversation, can be steered, and is announced once', async () => {
  let release;
  const gate = new Promise(done => { release = done; });
  const {works, model} = make(async ({plan, ask, n}) => {
    if (plan) return PLAN('一页汇报', /云帆/.test(ask) ? '云帆' : '无');
    if (n === 2) await gate; // the first draft is still being written when the person changes their mind
    return '标题 交付情况\n事实 [1] 端侧版本原定 12 月 20 日交付，现改到 1 月 8 日。\n事实 [1] 交付改到 3 月 9 日。';
  });
  const talk = new Dialogue({works, ask: async () => null, peek: () => null, projects: () => ['星舟', '云帆']});
  const work = works.begin('整理交付情况，写成一页');
  await until(() => model.calls.length === 2);
  works.steer(work.id, '先别管云帆');
  release();
  await until(() => works.get(work.id).status === 'done');
  const done = works.get(work.id);
  assert.deepEqual([done.title, done.lines.length, done.dropped], ['交付情况', 1, 1]);
  assert.ok(!model.calls.at(-1).context.includes('园区'));
  const news = talk.news();
  assert.match(news.say.map(s => s.text).join(''), /写好了.*1 月 8 日/);
  assert.equal(news.surface.blocks[0].type, 'brief');
  assert.equal(talk.news(), null);
  const cite = await talk.answer('第一条依据是什么');
  assert.match(cite.say[0].text, /评审纪要第 3 行/);
  assert.equal(cite.say[0].ref.line, 3);
  works.steer(work.id, '写短一点');
  await until(() => works.get(work.id).status === 'done');
  assert.equal(model.calls.filter(c => c.ask.startsWith('要办:')).length, 2, 'a change of wording is not planned again');
  assert.match(String((await workFile(works.get(work.id))).subarray(0, 2)), /PK/);
  assert.equal(works.back(work.id).changes.length, 1);
});

test('missing papers are admitted, and unfinished reading goes on after a restart', async () => {
  const {works, db} = make(async ({plan}) => plan ? '查找: 报税 税务\n判断: 无\n成品: 无\n不看: 无\n重点: 无' : '');
  const work = works.begin('把报税文件整理一下');
  await until(() => works.get(work.id).status === 'missing');
  assert.match(works.take().say[0], /没有找到和“报税”/);
  db.prepare("UPDATE autos_works SET data=json_set(data,'$.status','thinking')").run();
  const later = new Works({db, root: 'r', docs: papers, engine: engine(async ({plan}) => plan ? PLAN() : '事实 [1] 端侧版本原定 12 月 20 日交付。')});
  assert.equal(later.recover(), 1);
  await until(() => later.get(work.id).status === 'done');
});

test('a changed paper marks the result, a revoked one removes it with everything learned from it', async () => {
  let docs = papers();
  const {works, db, habits} = make(async ({plan}) => plan ? PLAN() : '事实 [1] 端侧版本原定 12 月 20 日交付。', () => docs);
  const insight = new Insight({db, root: 'r', docs: () => docs});
  insight.baseline();
  const work = works.begin('星舟什么时候交付');
  await until(() => works.get(work.id).status === 'done');
  habits.style('会/评审纪要.md');
  assert.match(habits.forWork({goal: '写周报'}).voice, /端侧版本/);
  docs = [paper('会/评审纪要.md', REVIEW.replace('1 月 8 日', '1 月 15 日'), 'h2'), ...papers().slice(1), paper('新/通知.md', '# 通知\n\n周五停电检修。')];
  assert.deepEqual(works.get(work.id).stale, ['会/评审纪要.md']);
  const changes = insight.changes();
  assert.deepEqual(changes.map(c => c.kind).sort(), ['changed', 'new']);
  assert.match(changes.find(c => c.kind === 'changed').lines[0].before, /1 月 8 日/);
  insight.mark();
  assert.equal(insight.changes().length, 0);
  db.prepare('INSERT INTO canvas_denied VALUES(?)').run('会/评审纪要.md');
  assert.equal(works.get(work.id), null);
  assert.equal(habits.list().length, 0);
});

test('a habit is offered after the third time and kept only when agreed', () => {
  const {habits} = make(async () => '');
  assert.deepEqual(['写短一点', '太长了', '再精简些', '短点'].map(t => habits.notice(t)), [null, null, '写得短一些', null]);
  assert.equal(habits.list().length, 0);
  habits.rule('写得短一些');
  assert.deepEqual(habits.forWork({goal: '写邮件'}).rules, ['写得短一些']);
  assert.deepEqual(habits.forWork({goal: '写邮件', changes: ['写详细一点']}).rules, [], 'today wins over last month');
  const [{id}] = habits.list();
  habits.command({action: 'switch', id, active: false});
  assert.deepEqual(habits.forWork({goal: '写邮件'}).rules, []);
  habits.command({action: 'forget', id});
  assert.equal(habits.list().length, 0);
});

test('idle reading stops for a person and is thrown away with its version', async () => {
  let docs = papers();
  const db = fresh(), model = engine(async () => '事实 [1] 端侧版本原定 12 月 20 日交付。'), insight = new Insight({db, root: 'r', docs: () => docs, engine: model});
  assert.equal(await insight.tick(), null, 'not while somebody was just here');
  assert.equal(await insight.tick(true), '会/评审纪要.md');
  assert.equal(insight.digest(docs[0]).lines.length, 1);
  docs = [paper('会/评审纪要.md', REVIEW + '\n新增一行内容。', 'h2')];
  assert.equal(insight.digest(docs[0]), null);
});
