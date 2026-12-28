import test from 'node:test';
import assert from 'node:assert/strict';
import {route,options,destination,resolve,label,byPath} from '../public/workspace-entry.js';

test('shared navigation accepts spoken punctuation and never turns a search into an extension',()=>{
  assert.equal(route('工作画布。'),'/board.html');
  assert.equal(route('Open Studio!'),'/studio.html');
  assert.equal(route('open tasks',{craft:false}),'/control.html');
  assert.equal(route('open tasks',{craft:true}),'/tasks.html');
  assert.equal(route('  '),null);
  assert.match(route('持续关注星舟项目首条命中率低于90%'),/^\/goals.html#intent=/);
  assert.match(route('订阅画面：树下的灯塔'),/^\/activity.html#intent=/);
  assert.match(route('运行能力：检查检索质量'),/^\/extensions.html#intent=/);
  assert.match(route('检查检索质量'),/^\/canvas.html#intent=/);
  assert.match(route('extensions release notes'),/^\/canvas.html#intent=/);
  const raw='查找 & hash #?';
  const url=new URL(route(raw),'http://localhost');
  assert.equal(url.search,'');
  assert.equal(new URLSearchParams(url.hash.slice(1)).get('intent'),raw);
});

test('one catalog owns canonical names, aliases and destination kinds',()=>{
  assert.equal(label('canvas'),'检索资料');
  assert.equal(label('canvas',true),'Search sources');
  for (const alias of ['检索','画布','意图画布','查找资料','search sources','Canvas。'])
    assert.equal(destination(alias)?.id,'canvas');
  assert.equal(destination('授权管理')?.id,'control');
  assert.equal(destination('统一桌面')?.id,'home');
  assert.equal(destination('预算核对')?.id,'autos');
  assert.equal(byPath('/studio.html')?.zh,'创作室');
  assert.equal(resolve('检索资料')?.href,'/canvas.html');
  assert.equal(resolve('订阅画面：树下的灯塔')?.kind,'discovery');
  assert.equal(resolve('运行能力：检查检索质量')?.kind,'extension');
  assert.equal(resolve('持续关注星舟项目首条命中率低于90%')?.kind,'goal');
  assert.equal(resolve('随便一段普通文本'),null);
  assert.equal(resolve('open tasks',{craft:false})?.href,'/control.html');
  assert.equal(resolve('open tasks',{craft:true})?.href,'/tasks.html');
  assert.equal(resolve('open tasks')?.href,'/tasks.html');
});

test('palette distinguishes authorized actions from attention items and suppresses unavailable routes',()=>{
  const state={craft:false,goals:{pending:2},discoveries:1,extensions:[
    {title:'质量检查',command:'找出异常',status:'ready'},
    {title:'私有来源',command:'列出待办',status:'changed'}]};
  const list=options(state,false);
  assert.equal(list[0].href,'/goals.html');
  assert.equal(list[0].count,2);
  assert.ok(!list.some(i=>i.href==='/tasks.html'||i.title==='私有来源'));
  assert.equal(list.find(i=>i.title==='质量检查').href,route('运行能力：找出异常'));
  assert.ok(options({...state,craft:true},true).some(i=>i.title==='Work board'));
  assert.equal(new Set(list.map(i=>i.href)).size,list.length);
});
