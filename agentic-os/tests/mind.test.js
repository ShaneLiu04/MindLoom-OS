import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {once} from 'node:events';
import {accept, grammar, situation} from '../server/intent-ops.js';
import {faithful, Mind} from '../server/mind.js';
import {Dialogue} from '../server/talk-answer.js';
import {TalkMemory, when} from '../server/talk-memory.js';
import {Apps} from '../server/apps.js';
import {claims} from '../server/claims.js';
import {reportFile} from '../server/report-pptx.js';

test('only known operations with valid arguments get through, whoever wrote them', () => {
  assert.deepEqual(accept('explain 9', ['星舟']), [{do: 'explain', month: 9}]);
  assert.deepEqual(accept('<think>嗯</think>```\nreport 星舟 3 trend,media 树林 小路\n```', ['星舟']), [{do: 'report', project: '星舟', count: 3, pages: ['trend', 'media'], film: '树林 小路'}]);
  assert.deepEqual(accept('note -', []), [{do: 'note', text: ''}]);
  assert.deepEqual(accept('ask 哪个？|九月|最近一次', [])[0].options, ['九月', '最近一次']);
  for (const bad of ['', '九月下降了 1.7 个百分点', 'delete all', 'confirm', 'explain 13', 'explain 九', 'show 火星 all', 'watch 低于 很多', 'constructor', '__proto__ x', 'launch a\u0007', 'page 2 script'])
    assert.equal(accept(bad, ['星舟']), null, bad);
  assert.match(grammar(['星舟']), /"星舟" \| "-"/);
  assert.doesNotMatch(grammar(['星舟']), /confirm|确认/);
});

test('the model is told names and months, never a value or a line of a file', () => {
  const text = situation({projects: ['星舟'], held: ['星舟'], metric: '首条命中率', months: [6, 7, 8]}, '怎么样');
  assert.match(text, /星舟 首条命中率 6到8月/);
  assert.doesNotMatch(text, /\d+\.\d|%/);
});

test('a rewritten sentence may lose detail but not change what it says', () => {
  const was = '首条命中率从 6 月的 58.4% 升到 12 月的 86.4%，其中 9 月回落到 69.8%。';
  for (const good of ['首条命中率升到 86.4%，九月回落到 69.8%。', '首条命中率升到 86.4%。', '首条命中率从 58.4% 升到 86.4%。']) assert.ok(faithful(was, good, '更短'), good);
  for (const bad of ['首条命中率降到 86.4%。', '首条命中率升到 90%。', '9 月升到 86.4%。', '得益于重排，升到 86.4%。', '预计升到 86.4%。', was, '']) assert.ok(!faithful(was, bad, '更短'), bad);
});

async function service(reply) {
  const seen = [], server = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    seen.push({url: req.url, auth: req.headers.authorization, body: JSON.parse(body)});
    const {status = 200, text} = reply(seen.length);
    res.writeHead(status, {'content-type': 'application/json'});
    res.end(JSON.stringify(status === 200 ? {choices: [{message: {content: text}}]} : {error: 'no'}));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {seen, url: `http://127.0.0.1:${server.address().port}/v1`, close: () => server.close()};
}
const none = {available: false, close() {}};

test('an external service gets the sentence and the outline; its answer passes the same gate', async t => {
  let n = 0;
  const api = await service(() => [{status: 400}, {text: 'explain 9'}, {text: '9 月下降是因为模型太旧'}, {status: 401}][n++]);
  t.after(api.close);
  const mind = new Mind({local: none, env: {}});
  assert.equal(mind.ready, false);
  assert.throws(() => mind.configure({mode: 'api', url: 'http://example.com/v1', model: 'm'}), /https/);
  assert.throws(() => mind.configure({mode: 'api', url: 'https://user:pass@example.com', model: 'm'}), /不要包含/);
  mind.configure({mode: 'api', url: api.url + '/chat/completions', model: 'm', key: 'secret-key'});
  assert.ok(!JSON.stringify(mind.status()).includes('secret'), 'the key never comes back');
  const plan = await mind.plan({projects: ['星舟']}, '九月怎么了？');
  assert.deepEqual([plan.ops, plan.remote], [[{do: 'explain', month: 9}], true]);
  assert.equal(api.seen[1].auth, 'Bearer secret-key');
  assert.equal(api.seen[1].body.max_completion_tokens > 0, true, 'a refused field is replaced once');
  assert.equal(await mind.plan({projects: ['星舟']}, '为什么'), null);
  assert.match(mind.error, /不合规/);
  assert.equal(await mind.plan({projects: ['星舟']}, '再试'), null);
  assert.match(mind.error, /密钥/);
});

test('a key is encrypted on disk and is not carried to another address', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mind-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const first = new Mind({dir, local: none, env: {}});
  first.configure({mode: 'api', url: 'https://a.example/v1', model: 'm', key: 'secret-key'});
  assert.ok(!fs.readFileSync(path.join(dir, 'mind.json'), 'utf8').includes('secret-key'));
  const again = new Mind({dir, local: none, env: {}});
  assert.equal(again.status().keySaved, process.platform === 'win32');
  again.configure({mode: 'api', url: 'https://b.example/v1', model: 'm'});
  assert.equal(again.status().keySaved, false);
  again.forget();
  assert.equal(fs.existsSync(path.join(dir, 'mind.json')), false);
});

test('MiniCPM-o is asked for operations over its published turn-based protocol', async () => {
  const sent = [];
  class Socket {
    constructor(url) { this.url = url; queueMicrotask(() => this.emit({type: 'session.queue_done'})); }
    emit(event) { this.onmessage({data: JSON.stringify(event)}); }
    send(raw) {
      const event = JSON.parse(raw);
      sent.push([this.url, event]);
      if (event.type === 'session.init') this.emit({type: 'session.created', session_id: 's', mode: 'turn_based'});
      else for (const e of [{type: 'response.output.delta', kind: 'text', text: 'compare 9 '}, {type: 'response.output.delta', kind: 'text', text: '最高'}, {type: 'response.done', reason: 'turn_end'}]) this.emit(e);
    }
    close() {}
  }
  const mind = new Mind({local: none, env: {}, socket: Socket});
  mind.configure({mode: 'api', kind: 'minicpm-o', url: 'https://omni.example', model: ''});
  assert.deepEqual((await mind.plan({projects: []}, '九月和最好的比')).ops, [{do: 'compare', a: '9', b: '最高'}]);
  assert.equal(sent[0][0], 'wss://omni.example/v1/realtime?mode=chat');
  assert.equal(sent[1][1].input.tts.enabled, false);
  mind.close();
});

test('a guess made in the pause is the answer after it, and is asked once', async () => {
  let calls = 0;
  const local = {available: true, ready: true, name: 'L', remote: false, warm: async () => true, close() {}, plan: async () => { calls++; return 'board'; }};
  const mind = new Mind({local, env: {}}), view = {projects: []};
  void mind.plan(view, '看看画布', {guess: true});
  assert.deepEqual((await mind.plan(view, '看看画布。')).ops, [{do: 'board'}]);
  assert.equal(calls, 1);
});

const rows = (values, hash = 'h') => ({sections: [{type: 'trend', items: Object.entries(values).map(([date, value], i) => ({kind: 'trend', date, value, line: i + 2, id: 'a', hash, source: '实验/回归.csv', project: '星舟', metric: '首条命中率', unit: '%', label: date}))},
  {type: 'timeline', items: [{kind: 'timeline', date: '2026-09-23', line: 5, label: '识别长文档召回退化', id: 'b', hash: 'h2', source: '评审.md', project: '星舟'}]},
  {type: 'evidence', items: [{kind: 'evidence', date: '', line: 9, label: '固定 1,000 条问题', id: 'c', hash: 'h3', source: '卡片.jsonl', project: '星舟'}]}]});
const old = {'2026-08': 71.5, '2026-09': 69.8, '2026-10': 78.6};
// A stand-in that writes what the tests tell it to. The real model is measured in eval/intent.mjs.
const scripted = lines => ({ready: true, plan: async (view, said) => ({ops: accept(lines[said], view.projects), by: 'T', remote: false, ms: 1}), rewrite: async () => lines.rewrite ?? null});
function desk(lines, {data = {now: rows(old)}, db = new DatabaseSync(':memory:'), clock = Date.now, ...more} = {}) {
  db.exec('CREATE TABLE IF NOT EXISTS canvas_denied(id TEXT PRIMARY KEY)');
  const memory = new TalkMemory(db, 'root', clock);
  return {db, data, memory, talk: new Dialogue({mind: scripted(lines), memory, clock, ask: async () => data.now, peek: () => data.now, projects: () => ['星舟'],
    valid: item => item.id !== 'a' || item.hash === data.now.sections[0].items[0]?.hash, ...more})};
}
const pages = answer => answer.surface.blocks[0].pages;

test('a report is made, one page changes look, and the others do not move', async () => {
  const {talk} = desk({做汇报: 'report 星舟 3 trend,timeline -', 换表格: 'page 2 table', 短一点: 'rewrite 1 更短', 删掉: 'page_drop 3', 挪: 'page_move 2 1', 加: 'page_add evidence -', 导出: 'export', rewrite: '升到 78.6%。'});
  const made = await talk.answer('做汇报');
  assert.deepEqual(pages(made).map(p => p.look), ['trend', 'timeline', 'evidence']);
  assert.deepEqual(made.say.map(s => s.page), [undefined, 0, 1, 2]);
  assert.ok(made.understood.as[0].includes('做汇报'));
  const swapped = await talk.answer('换表格');
  assert.deepEqual(pages(swapped)[1].body.rows[0].cells.slice(0, 2), ['2026-09-23', '识别长文档召回退化']);
  for (const i of [0, 2]) assert.deepEqual(pages(swapped)[i], pages(made)[i]);
  const shorter = await talk.answer('短一点');
  assert.equal(pages(shorter)[0].line, '升到 78.6%。');
  assert.equal(pages(shorter)[0].refs[0].line, 4, 'the sentence still leads to its row');
  assert.equal(pages(await talk.answer('撤销'))[0].edited, false);
  assert.equal(pages(await talk.answer('删掉')).length, 2);
  assert.deepEqual(pages(await talk.answer('挪')).map(p => p.kind), ['timeline', 'trend']);
  assert.equal(pages(await talk.answer('加')).length, 3);
  const file = await talk.answer('导出');
  assert.equal(file.file, true);
  assert.equal(file.proposal, undefined, 'speech prepares a file; it cannot take one');
  assert.equal((await talk.answer('确认')).confirm, undefined);
  const bytes = await reportFile(talk.report());
  assert.equal(bytes.subarray(0, 2).toString(), 'PK');
});

test('when a source changes, the report is redrawn and old wording about old figures is dropped', async () => {
  const lines = {做汇报: 'report 星舟 2 trend,timeline -', 短一点: 'rewrite 1 更短', 换表格: 'page 2 table', rewrite: '升到 78.6%。'}, {talk, data} = desk(lines);
  await talk.answer('做汇报');
  await talk.answer('短一点');
  data.now = rows({...old, '2026-10': 80.2}, 'new');
  const after = await talk.answer('换表格');
  assert.match(after.say[0].text, /数字已经换成最新/);
  assert.match(pages(after)[0].line, /80\.2%/);
  assert.equal(pages(after)[1].look, 'table');
});

test('the next day continues the same pages, the unconfirmed note and the comparison', async () => {
  const lines = {做汇报: 'report 星舟 2 trend,timeline -', 换表格: 'page 2 table', 记一下: 'note 找王工过一遍', 接着: 'resume', 昨天那版: 'history'};
  const day = new Date(2026, 11, 27, 18, 20).getTime(), first = desk(lines, {clock: () => day});
  assert.match((await first.talk.answer('接着')).say[0].text, /还没有更早/);
  await first.talk.answer('做汇报');
  await first.talk.answer('换表格');
  await first.talk.answer('记一下');
  const next = desk(lines, {db: first.db, clock: () => day + 86400000, data: {now: rows({...old, '2026-09': 70.4}, 'new')}});
  const back = await next.talk.answer('接着');
  assert.match(back.say.map(s => s.text).join(''), /昨天 18:20，你停在星舟 · 项目汇报的第 2 页.*资料有变化.*没有确认/);
  assert.equal(pages(back)[1].look, 'table');
  assert.match(back.proposal.text, /找王工过一遍/);
  assert.equal((await next.talk.answer('确认')).confirm, true);
  const diff = await next.talk.answer('昨天那版');
  assert.match(diff.say[1].text, /9 月从 69\.8% 改成了 70\.4%/);
  assert.deepEqual(diff.surface.blocks[0].rows.map(r => r.changed), [false, true, false]);
  first.db.prepare('INSERT INTO canvas_denied VALUES(?)').run('a');
  assert.deepEqual(next.memory.earlier(), [], 'closing a source deletes what was remembered from it');
});

test('without a model, sentences that can only mean one thing still work', async () => {
  const {talk} = desk({}, {mind: null, apps: {launch: async name => name === 'Excel' ? {name} : null}});
  assert.equal((await talk.prepared('把星舟做成两页汇报')).surface.blocks[0].pages.length, 2);
  assert.equal(pages(await talk.answer('把星舟做成两页汇报')).length, 2);
  assert.equal(pages(await talk.answer('第二页换成表格'))[1].look, 'table');
  assert.equal((await talk.answer('打开Excel')).launched, 'Excel');
});

test('a selected sentence is set beside the rows it should match', async () => {
  const {talk} = desk({核对: 'check'});
  assert.equal((await talk.answer('核对')).need, 'selection');
  const {surface, say} = await talk.check('星舟首条命中率已达 69.8%，9 月为 69.8%。');
  assert.deepEqual(surface.blocks[0].rows.map(r => [r.said, r.actual, r.ok]), [['69.8%', '78.6%', false], ['69.8%', '69.8%', true]]);
  assert.match(say[1].text, /其实是 9 月/);
  assert.deepEqual(claims('提升了 28 个百分点，共 3 人', {projects: ['星舟'], held: () => ({trend: [{date: '2026-09', value: 1, unit: '%'}]})}), []);
});

test('only programs in the Start menu open, never a path, a link or an uninstaller', async () => {
  const opened = [], apps = new Apps({open: async id => opened.push(id), read: async () => [{name: 'Excel', id: 'x'}, {name: 'Excel 使用帮助 website', id: 'https://a'}, {name: 'Uninstall Foo', id: 'u'}, {name: 'Google Chrome', id: 'c'}]});
  assert.equal((await apps.launch('表格软件')).name, 'Excel');
  assert.equal((await apps.launch('浏览器')).id, 'c');
  for (const no of ['Foo', 'C:\\Windows\\System32\\cmd.exe', 'https://a', '']) assert.equal(await apps.launch(no), null, no);
  assert.deepEqual(opened, ['x', 'c']);
  assert.equal(when(new Date(2026, 11, 26, 9, 5).getTime(), new Date(2026, 11, 28, 1).getTime()), '前天 9:05');
});

test('a listening model gets sound in whole seconds and may only answer through the same gate', async () => {
  const {OmniMind} = await import('../server/mind.js'), sent = [];
  let reply = 'show 星舟 trend';
  class Socket {
    constructor(url) { this.url = url; queueMicrotask(() => this.onopen()); }
    close() {}
    send(raw) {
      const m = JSON.parse(raw);
      sent.push(m);
      if (m.type === 'session.init') queueMicrotask(() => this.onmessage({data: JSON.stringify({type: 'session.created', session_id: 's'})}));
      if (m.type === 'input.append' && sent.filter(x => x.type === 'input.append').length % 2 === 0)
        queueMicrotask(() => this.onmessage({data: JSON.stringify({type: 'response.tool_call.done', call: {id: 'c1', name: 'act', arguments: JSON.stringify({operation: reply, said: '只看趋势'})}})}));
    }
  }
  const mind = new Mind({env: {}, local: null, socket: Socket});
  mind.configure({mode: 'api', kind: 'minicpm-o5', url: 'http://127.0.0.1:8080', model: ''});
  const view = {projects: ['星舟']};
  for (let i = 0; i < 3; i++) mind.hear(new Uint8Array(12_000), view); // 1.1 seconds, in pieces
  const plan = await mind.plan(view, '只看星舟趋势');
  assert.deepEqual(plan.ops, [{do: 'show', project: '星舟', view: 'trend'}]);
  const init = sent[0].payload, units = sent.filter(m => m.type === 'input.append');
  assert.ok(init.fc_duplex && init.generate_audio === false && init.system.tools.length === 1);
  assert.ok(units.every(u => Buffer.from(u.input.audio, 'base64').length === 64_000));
  assert.deepEqual(sent.find(m => m.type === 'input.tool_result').content, {status: 'ok'});
  reply = 'delete everything';
  for (let i = 0; i < 3; i++) mind.hear(new Uint8Array(12_000), view);
  assert.equal(await mind.plan(view, '另一句话'), null);
  assert.equal((await mind.plan(view, '打字的话').catch(() => null)), null);
  mind.close();
  assert.ok(OmniMind);
});
