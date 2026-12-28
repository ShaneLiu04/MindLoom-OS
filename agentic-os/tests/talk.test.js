import test from 'node:test';
import assert from 'node:assert/strict';
import {classify, Turns, Gate, instructionText} from '../public/duplex.js';
import {Dialogue, monthIn} from '../server/talk-answer.js';
import {Talk} from '../server/talk.js';
import {MediaSearch} from '../server/talk-media.js';

const spoken = '九月回落过一次，从 71.5% 降到 69.8%。';
test('overlapping speech is told apart: nod, echo, stop, resume and a new instruction', () => {
  const on = {speaking: true, spoken};
  assert.equal(classify('嗯，对。', on), 'backchannel');
  assert.equal(classify('好的', on), 'backchannel');
  assert.equal(classify('回落过一次从', on), 'echo');
  assert.equal(classify('等一下', on), 'stop');
  assert.equal(classify('等等，九月为什么降了', on), 'instruction');
  assert.equal(classify('继续。', on), 'resume');
  assert.equal(classify('好的', {}), 'instruction');
  assert.equal(classify('新周的', {...on, partial: true}), 'none');
  assert.equal(classify('', on), 'none');
  assert.equal(instructionText('等等，九月为什么降了'), '九月为什么降了');
  assert.equal(instructionText('等等'), '等等');
});

test('sound lowers the voice at once; only words can end the answer', () => {
  const log = [];
  let speaking = true;
  const turns = new Turns({speaking: () => speaking, spoken: () => spoken, duck: () => log.push('duck'),
    restore: () => log.push('restore'), interrupt: () => { log.push('interrupt'); speaking = false; }});
  turns.onset(); turns.silence();
  turns.onset(); turns.partial('对'); turns.final('对的');
  assert.deepEqual(log.splice(0), ['duck', 'restore', 'duck', 'restore']);
  turns.onset(); turns.partial('九月'); turns.partial('九月为什么'); turns.partial('九月为什么降');
  assert.equal(turns.final('九月为什么降了'), 'instruction');
  assert.deepEqual(log, ['duck', 'interrupt']);
});

test('the gate ignores a click, opens on sustained sound and closes after a pause', () => {
  const gate = new Gate();
  assert.equal(gate.push(.2, 40), null);
  assert.equal(gate.push(.001, 40), null);
  gate.push(.2, 40);
  assert.equal(gate.push(.2, 40), 'start');
  assert.equal(gate.push(.001, 500), null);
  assert.equal(gate.push(.001, 60), 'end');
});

const row = (kind, date, extra) => ({kind, date, id: 'a', hash: 'h', source: '会/评审.md', project: '星舟', ...extra});
const surface = {sections: [
  {type: 'trend', items: [['2026-08', 71.5, 4], ['2026-09', 69.8, 5], ['2026-10', 78.6, 6]].map(([date, value, line]) =>
    row('trend', date, {value, line, metric: '首条命中率', unit: '%', label: `${Number(date.slice(5))}月`, source: '实验/回归.csv'}))},
  {type: 'timeline', items: [row('timeline', '2026-09-23', {line: 5, label: '识别长文档召回退化'}), row('timeline', '2026-10-16', {line: 6, label: '引入重排'})]}]};

const cloud = {sections: [{type: 'trend', items: [row('trend', '2026-10', {project: '云帆', value: 70, line: 9, metric: '首条命中率', unit: '%', source: '实验/回归.csv'})]}]};
const make = (over = {}) => {
  const asked = [];
  const talk = new Dialogue({ask: async q => (asked.push(q), surface), peek: name => name === '云帆' ? cloud : surface, projects: () => ['星舟', '云帆'], ...over});
  return {talk, asked};
};
const ids = answer => answer.surface.blocks.map(b => b.id);

test('half a sentence already shapes the surface, without saving a view', async () => {
  const {talk, asked} = make();
  const early = await talk.prepared('星舟项目');
  assert.deepEqual(ids(early), ['trend', 'timeline']);
  assert.deepEqual(asked, []);
  const final = await talk.answer('星舟项目怎么样？');
  assert.deepEqual(asked, ['分析星舟项目进展']);
  assert.deepEqual(final.surface, early.surface);
  assert.ok(final.say.every(s => s.ref?.line));
});

test('"this" is a row of data, and a shared month is never called a cause', async () => {
  const {talk} = make();
  await talk.answer('星舟项目怎么样');
  const why = await talk.prepared('这个为什么降了', {key: 'a:5'});
  assert.match(why.say[0].text, /9 月是 69\.8%，比 8 月低 1\.7 个百分点/);
  assert.match(why.say.at(-1).text, /没有写明因果/);
  assert.equal(await talk.prepared('这个为什么降了', {key: 'forged:1'}), null, 'only rows on screen can be pointed at');
  const pair = await talk.prepared('把这个和最高的比一下', {key: 'a:5'});
  assert.deepEqual(pair.surface.blocks[0].items.map(i => i.value), [69.8, 78.6]);
  assert.match(pair.say[1].text, /高 8\.8 个百分点/);
  assert.equal(await talk.prepared('记下这个，九月要复核', {key: 'a:5'}), null, 'writes are never prepared early');
});

test('speech rearranges the surface and reverses it', async () => {
  const {talk} = make();
  await talk.answer('星舟项目怎么样');
  const both = await talk.answer('把云帆也放进来');
  assert.deepEqual(both.surface.blocks[0].series.map(s => s.name), ['星舟', '云帆']);
  assert.match(both.say.map(s => s.text).join(''), /云帆 10 月是 70%，比星舟低 8\.6 个百分点/);
  assert.deepEqual(ids(await talk.answer('只看趋势')), ['trend']);
  assert.deepEqual(ids(await talk.answer('恢复全景')), ['trend', 'timeline']);
  assert.equal((await talk.answer('去掉云帆')).surface.blocks[0].series.length, 1);
  assert.match((await talk.prepared('最高是哪个月')).say[0].text, /10 月，78\.6%/);
});

test('revoked rows leave the conversation', async () => {
  let valid = true;
  const {talk} = make({valid: () => valid});
  await talk.answer('星舟项目怎么样');
  assert.ok(await talk.prepared('9月为什么降了'));
  valid = false;
  assert.equal(await talk.prepared('9月为什么降了'), null);
  assert.equal(monthIn('十二月'), 12);
});

test('a source being read again is waited for, not mistaken for a revoked one', async () => {
  let state = true, waited = 0;
  const {talk} = make({valid: () => state, settled: async () => { waited++; state = true; }});
  await talk.answer('星舟项目怎么样');
  state = undefined;
  assert.equal(await talk.prepared('9月为什么降了'), null);
  assert.equal((await talk.answer('把云帆也放进来')).surface.blocks[0].series.length, 2);
  assert.equal(waited, 1);
});

const film = {name: '片/C1.mp4', id: 'f', hash: 'fh', media: {kind: 'video', duration: 14, scenes: [
  {start: 0, end: 7, vector: [1, 0], label: '海岸'}, {start: 7, end: 14, vector: [0, 1], label: '树林'}],
  speech: [{start: 1, end: 3, text: '喝牛奶', origin: 'speech'}, {start: 8, end: 10, text: '图书馆见', origin: 'speech'}]}};
const photo = {name: 'P1.jpg', id: 'p', hash: 'ph', media: {kind: 'image', duration: 0, scenes: [{start: 0, end: 0, vector: [.99, .1], label: '灯塔'}], speech: []}};
const library = () => new MediaSearch({media: {encode: async q => /树林/.test(q) ? [0, 1] : /灯塔/.test(q) ? [.7, 0] : [0, 0]},
  docs: new Map([film, photo].map(d => [d.id, d])), catalog: new Map([['f', {allowed: true}], ['p', {allowed: true}]])});

test('a remembered picture opens on its moment and answers in its own voice', async () => {
  const {talk, asked} = make({search: library()});
  const early = await talk.prepared('树林里的视频');
  assert.equal(early.surface.blocks[0].active, 'f:@7');
  assert.deepEqual(asked, []);
  const {say, surface: view} = await talk.answer('树林里的视频说了什么？');
  assert.match(say[0].text, /C1 的第 7 秒/);
  assert.deepEqual([say[1].text, say[1].clip], ['“图书馆见”', {start: 7.88, end: 10.2}]);
  assert.deepEqual(view.blocks[0].segments.map(s => s.hit), [false, true]);
  assert.equal((await talk.answer('这里呢', {key: 'f:@0'})).say[0].text, '“喝牛奶”');
  assert.equal((await talk.answer('谁提到了图书馆？')).surface.blocks[0].active, 'f:@7');
  assert.equal((await talk.answer('谁提到了要喝牛奶')).surface.blocks[0].active, 'f:@0', 'the gist of a line is enough');
  assert.match((await talk.answer('谁提到了火星')).say[0].text, /没有人提到/);
});

test('a photo can be the question, and numbers can join a film', async () => {
  const {talk} = make({search: library()});
  await talk.answer('灯塔的照片');
  const like = await talk.answer('这张出现在哪段视频里', {key: 'p:@0'});
  assert.equal(like.surface.blocks[0].active, 'f:@0');
  assert.match(like.say[1].text, /不代表是同一个地方/);
  const mixed = await talk.answer('把星舟也放进来');
  assert.deepEqual(ids(mixed).slice(0, 3), ['film', 'gallery', 'trend']);
  const kept = await talk.answer('把这段记到画布', {key: 'f:@7'});
  assert.equal(kept.proposal.kind, 'clip');
  assert.equal(talk.shown({key: 'f:@7'}).start, 7);
});

test('a request is read back and waits for a separate yes', async () => {
  let now = 0;
  const {talk} = make({clock: () => now});
  assert.equal((await talk.answer('确认')).confirm, undefined, 'nothing is waiting');
  await talk.answer('星舟项目怎么样');
  const note = await talk.answer('记到画布，需要复核', {key: 'a:5'});
  assert.match(note.proposal.text, /^需要复核\n依据：/);
  assert.match(note.say.map(s => s.text).join(''), /需要复核.*说“确认”/);
  assert.equal(note.confirm, undefined);
  assert.equal(await talk.prepared('收回回归的授权'), null);
  assert.equal(await talk.prepared('确认'), null, 'half a sentence never confirms');
  assert.equal((await talk.answer('确认。')).confirm, true);
  assert.equal((await talk.answer('确认。')).confirm, undefined, 'one yes, one change');
  assert.equal((await talk.answer('低于90%就提醒我')).proposal.text, '持续关注星舟项目首条命中率低于90%');
  assert.equal((await talk.answer('算了')).cancel, true);
  await talk.answer('把这个画面放进画布');
  now = 61_000;
  assert.equal((await talk.answer('确认')).confirm, undefined, 'an old request expires');
  assert.equal((await talk.answer('撤销')).undo, true);
});

test('the board, waiting reviews and access are reached by voice', async () => {
  const point = {project: '星舟', metric: '首条命中率', value: 84.1, unit: '%', file: '回归.csv', line: 8};
  const {talk} = make({board: async () => ({cards: [{type: 'note', text: '复核'}, {type: 'trend', title: '趋势', unit: '%', points: [{value: 1}, {value: 2}]}]}),
    goals: () => ({goals: [{id: 'g', op: 'lt', limit: 85, trail: [{value: 86.4}, {value: 84.1}], draft: {id: 'd', point, text: '复核'}}]}),
    sources: () => [{id: 'a', name: '实验/回归测试.csv'}, {id: 'b', name: '会议/纪要.md'}]});
  const seen = await talk.answer('看看画布');
  assert.match(seen.say[0].text, /2 张卡片/);
  assert.deepEqual(seen.surface.blocks[0].cards[1].points, [1, 2]);
  assert.match((await talk.answer('有什么要我看的')).say[1].text, /从 86\.4% 变成 84\.1%，低于你定的 85%/);
  const review = await talk.answer('写进画布');
  assert.deepEqual([review.proposal.kind, review.proposal.draft], ['approve', 'd']);
  const revoke = await talk.answer('收回回归测试的授权');
  assert.deepEqual([revoke.proposal.kind, revoke.proposal.id], ['revoke', 'a']);
  assert.match((await talk.answer('收回火星的授权')).say[0].text, /没有找到/);
});

test('audio needs the current session, whole samples and a bounded sentence', async () => {
  const calls = [];
  const asr = {ensureReady: async () => ({engine: 'fake'}), begin: id => calls.push(['begin', id]), cancel: id => calls.push(['cancel', id]),
    audio: () => true, preview: async () => '九月', finish: async () => '九月为什么降了', close() {}};
  const talk = new Talk({projects: [], catalog: new Map(), docs: new Map()}, async () => null,
    {asr, speaker: {available: false, close() {}}, ready: () => true});
  await assert.rejects(async () => talk.audio('nope', new Uint8Array(4)), /会话已结束/);
  const {id} = await talk.request({action: 'open'});
  assert.throws(() => talk.audio(id, new Uint8Array(3)), /无效/);
  talk.audio(id, new Uint8Array(262144));
  assert.throws(() => talk.audio(id, new Uint8Array(262144)), /太长/);
  assert.equal((await talk.request({action: 'finish', id})).text, '九月为什么降了');
  const next = await talk.request({action: 'open'});
  assert.deepEqual(calls.map(c => c[0]), ['begin', 'cancel', 'begin']);
  assert.throws(() => talk.audio(id, new Uint8Array(4)), /会话已结束/);
  await talk.request({action: 'close', id: next.id});
  talk.close();
});
