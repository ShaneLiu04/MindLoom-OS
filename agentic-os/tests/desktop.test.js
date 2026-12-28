import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DesktopContext, bindShortcut } from '../desktop/context.js';
import {focusTracker} from '../desktop/focus.js';

const example = name => fileURLToPath(new URL(`../examples/${name}.md`, import.meta.url));

test('single-file scope: deny by default, replace, cancel and revoke', async () => {
  const ctx = new DesktopContext();
  await assert.rejects(ctx.run('打开文件'), /授权/);
  assert.equal(ctx.select(example('杭州')), '杭州.md');
  assert.match((await ctx.run('打开文件')).lines[0], /杭州/);
  ctx.select(example('苏州'));
  assert.equal((await ctx.run('查找 龙井')).lines.length, 0);
  ctx.select(null);
  await assert.rejects(ctx.run('查找 园林'), {code:'NO_GRANT'});
  ctx.select(example('杭州'));
  assert.throws(() => ctx.select(fileURLToPath(import.meta.url)), /格式/);
  await assert.rejects(ctx.run('打开文件'), /授权/);
  ctx.select(example('杭州'));
  const pending = ctx.run('打开文件');
  ctx.clear();
  await assert.rejects(pending, /授权/);
});

test('bounded UTF-8 input, no implicit refresh or directory access', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'autos-intent-'));
  t.after(() => fs.rmSync(dir,{recursive:true,force:true}));
  const ctx = new DesktopContext();
  const file = path.join(dir,'note.txt');
  fs.writeFileSync(file,'最初内容');
  ctx.select(file);
  fs.writeFileSync(file,'外部更新');
  assert.deepEqual((await ctx.run('打开文件')).lines,['最初内容']);
  assert.throws(() => ctx.select(dir));
  fs.writeFileSync(file,Buffer.alloc(131073,65));
  assert.throws(() => ctx.select(file),/128 KiB/);
  fs.writeFileSync(file,Buffer.from([0xff,0xff]));
  assert.throws(() => ctx.select(file));
  await assert.rejects(ctx.run('打开文件'), {code:'NO_GRANT'});
});

test('routes are local, grounded and never silently fall back to an agent', async () => {
  const ctx = new DesktopContext();
  ctx.select(example('杭州'));
  assert.equal((await ctx.run('打开文件')).level, 'L1');
  const found = await ctx.run('查找 龙井');
  assert.equal(found.level, 'L2');
  assert.deepEqual(found.lines, ['5 · - 第二天 · 龙井村与九溪']);
  const report = await ctx.run('分析预算，上限 3000 元');
  assert.equal(report.level, 'L3');
  assert.match(report.summary, /3,400.*超出 400/);
  assert.match(report.lines[0], /住宿.*1,400/);
  ctx.select(example('苏州'));
  assert.match((await ctx.run('分析预算，上限 3000 元')).summary, /1,700.*剩余 1,300/);
  await assert.rejects(ctx.run('打开终端'), /不支持/);
  await assert.rejects(ctx.run('分析预算并上传'), /不支持/);
});

test('spoken Chinese budget numbers and no-space dictation commands stay local', async () => {
  const ctx=new DesktopContext();
  ctx.select(example('杭州'));
  assert.match((await ctx.preview('分析预算上限三千元')).summary,/3,400.*超出 400/);
  assert.match((await ctx.preview('查找龙井')).lines[0],/龙井/);
  await ctx.run('分析预算上限三千元');
  assert.match((await ctx.run('改成三千六百')).summary,/剩余 200/);
  assert.match((await ctx.run('分析预算上限3000元')).summary,/超出 400/);
  assert.match((await ctx.run('改成3600')).summary,/剩余 200/);
  assert.match((await ctx.preview('Budget limit 3,000')).summary,/超出 400/);
  await ctx.run('Budget Limit 3,000');
  assert.match((await ctx.run('Make that $3,600')).summary,/剩余 200/);
  await assert.rejects(ctx.run('分析预算上限零元'),/不支持/);
});

test('speculative preview is read-only, keeps recent context and never clears the grant', async () => {
  let now=1000;
  const ctx=new DesktopContext(()=>now);
  await assert.rejects(ctx.preview('查找 龙井'),{code:'NO_GRANT'});
  ctx.select(example('杭州'));
  const early=await ctx.preview('查找 龙井');
  assert.equal(early.preview,true);
  assert.equal(early.capability,'file.find');
  assert.match(early.lines[0],/龙井/);
  await assert.rejects(ctx.preview('停止'),{code:'PREVIEW_SKIP'});
  assert.equal(ctx.commands().length,3);
  await assert.rejects(ctx.run('改查 运河'),/不支持/);
  await ctx.run('查找 龙井');
  const preview=await ctx.preview('改查 运河');
  assert.match(preview.lines[0],/运河/);
  assert.match((await ctx.run('改查 断桥')).lines[0],/断桥/);
  now+=16000;
  await assert.rejects(ctx.preview('改查 运河'),/不支持|无法/);
});

test('abort cancels an in-flight local operation without clearing the source grant', async () => {
  const gate=Promise.withResolvers();
  const registry={commands:()=>['still-granted'],resolve:()=>({provider:{id:'test.read',label:'Read',level:'L1',
    execute:()=>gate.promise},mode:'x',state:null})};
  const ctx=new DesktopContext(()=>1000,registry);
  ctx.select(example('杭州'));
  const pending=ctx.preview('查找 龙井');
  ctx.abort('已停止当前核查');
  await assert.rejects(pending,/已停止当前核查/);
  assert.deepEqual(ctx.commands(),['still-granted']);
});

test('conflicting or invalid global accelerator falls back; full conflict is visible', () => {
  const tried = [];
  const keys = {register(key) {
    tried.push(key);
    if (key === 'invalid') throw new Error('invalid');
    return key === 'Ctrl+Alt+K';
  }};
  assert.equal(bindShortcut(keys,'invalid',()=>{}), 'Ctrl+Alt+K');
  assert.deepEqual(tried,['invalid','Ctrl+Alt+J','Ctrl+Alt+K']);
  assert.equal(bindShortcut({register:()=>false},'',()=>{}), null);
});

test('restore only the original process and do not reuse an expired window handle', () => {
  const restored = [];
  let processId = 100;
  const focus = focusTracker({
    current: () => 11, owner: () => processId, activate: id => restored.push(id)
  });
  focus.capture();
  focus.restore();
  focus.restore();
  focus.capture();
  processId++;
  focus.restore();
  assert.deepEqual(restored, [11]);
});

test('explicit corrections reuse only a recent compatible operation on the same grant', async () => {
  let now=100;
  const ctx=new DesktopContext(()=>now);
  ctx.select(example('杭州'));
  assert.equal((await ctx.run('Open file')).level,'L1');
  assert.match((await ctx.run('Budget limit 3000')).summary,/400/);
  assert.match((await ctx.run('Actually, 3600')).summary,/剩余 200/);
  await assert.rejects(ctx.run('5000'),/不支持/);
  now+=16000;
  await assert.rejects(ctx.run('改成 5000'),/不支持/);
  await ctx.run('查找 龙井');
  assert.match((await ctx.run('改查 运河')).lines[0],/运河/);
  ctx.select(example('苏州'));
  await assert.rejects(ctx.run('改查 园林'),/不支持/);
  await ctx.run('find 园林');
  assert.equal((await ctx.run('stop')).level,'L1');
  await assert.rejects(ctx.run('Open file'),{code:'NO_GRANT'});
});
