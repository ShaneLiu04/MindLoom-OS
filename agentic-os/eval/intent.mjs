// Compare understanding models on the same sentences: node eval/intent.mjs <weights.gguf> [threads]
import {fork} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {accept, settle, situation} from '../server/intent-ops.js';
import {cases as tuned, fresh, open, openUnseen, unseen} from './intent-cases.js';

const [, , weights, threads = '6', ...flags] = process.argv;
const only = flags.find(f => !f.startsWith('--'));
const child = fork(fileURLToPath(new URL('../server/mind-worker.js', import.meta.url)), [weights, threads, fileURLToPath(new URL('../../build/eval.state', import.meta.url))], {stdio: ['ignore', 'ignore', 'inherit', 'ipc'], execArgv: []});
let next = 0;
const send = message => new Promise(done => {
  const id = ++next, hear = reply => { if (reply.id === id) { child.off('message', hear); done(reply); } };
  child.on('message', hear);
  child.send({id, ...message});
});
const began = performance.now();
await send({op: 'warm', user: '用户: 你好', names: ['星舟', '云帆']});
console.log(`load and first read ${Math.round(performance.now() - began)} ms`);
for (const [label, cases] of [['tuned', tuned], ['unseen', unseen], ['open', open], ['open 2', openUnseen], ['fresh', fresh]].filter(([label]) => !only || label.startsWith(only))) {
let passed = 0;
const times = [];
for (const [said, view, right] of cases) {
  const at = performance.now(), {text, read, wrote} = await send({op: 'plan', user: situation(view, said), names: view.projects}), ms = Math.round(performance.now() - at);
  times.push(ms);
  const raw = accept(text, view.projects), ops = raw && settle(raw, said, view), ok = !!ops && right(ops);
  passed += ok;
  if (!ok || flags.includes('--all')) console.log(`${ok ? 'ok  ' : 'MISS'} ${ms} ms (${read}+${wrote}) ${said} -> ${text}`);
}
times.sort((a, b) => a - b);
console.log(`${label}: ${passed}/${cases.length} right, median ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms`);
}
console.log(`private memory ${Math.round((await send({op: 'usage'})).text / 1048576)} MB`);
for (const how of ['更短', '更正式', '简单点']) { const at = performance.now(); console.log(how, (await send({op: 'write', user: `要求: ${how}${how === '更正式' ? '' : '，26 字以内'}\n原句: 首条命中率从 6 月的 58.4% 升到 12 月的 86.4%，其中 9 月回落到 69.8%。`})).text, Math.round(performance.now() - at), 'ms'); }
child.disconnect();
