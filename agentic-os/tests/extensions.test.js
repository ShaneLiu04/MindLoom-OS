import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {validate,run} from '../server/extension-kit.js';
import {Extensions} from '../server/extensions.js';
import {Kernel} from '../server/kernel.js';
import {Canvas} from '../server/canvas.js';
import {WorkBoard} from '../server/board.js';

const pack=JSON.parse(fs.readFileSync(new URL('../public/quality.autos.json',import.meta.url)));
const groups=JSON.parse(fs.readFileSync(new URL('../../sdk/examples/quality-groups.autos.json',import.meta.url)));
const sorted=JSON.parse(fs.readFileSync(new URL('../../sdk/examples/quality-sorted.autos.json',import.meta.url)));
const metrics=fs.readFileSync(new URL('../../sdk/examples/metrics.csv',import.meta.url),'utf8');
const csv='项目,日期,首条命中率(%)\n星舟,2026-07,71.5\n星舟,2026-08,82.5\n云帆,2026-09,75\n';
test('speech extension accepts only recognized utterances and keeps original timing',()=>{
  const manifest=JSON.parse(fs.readFileSync(new URL('../../sdk/examples/interview.autos.json',import.meta.url)));
  const input=[{start:7,end:11,origin:'speech',text:'到图书馆去'},{start:12,end:13,origin:'speech',text:'另一句'}];
  assert.deepEqual(run(manifest,input).rows,[{line:1,start:7,end:11,label:'到图书馆去'}]);
  assert.throws(()=>run(manifest,[{...input[0],origin:'subtitle'}]));
  assert.throws(()=>run(manifest,[{...input[0],end:1}]));
});
test('SDK: validated table parsing, evidence rows, alternate view and bounded data only',()=>{
  assert.equal(validate(pack).id,pack.id);
  const result=run(pack,csv);
  assert.equal(result.rows.length,1);
  assert.equal(result.rows[0].line,2);
  assert.match(result.rows[0].label,/星舟/);
  assert.equal(result.rows[0].value,71.5);
  assert.equal(run({...pack,view:'table'},csv).view,'table');
  for (const bad of [{api:2},{id:'bad id'},{script:'alert()'},{permission:'network'},{view:'html'},
    {filter:{...pack.filter,expression:'1'}},{trigger:'startup'}])
    assert.throws(()=>validate({...pack,...bad}));
  assert.throws(()=>run(pack,'不相关'));
  assert.throws(()=>run(pack,csv.replace('71.5','')));
  assert.throws(()=>run(pack,csv.replace('71.5','12ms')));
});

test('API 2 requires explicit read-only boundaries and rejects unsupported versions',()=>{
  assert.equal(validate(groups).api,2);
  const {group,...withoutGroup}=groups;
  for (const bad of [
    {...groups,permissions:[]},
    {...groups,permissions:['snapshot.read','snapshot.read']},
    {...groups,permissions:['snapshot.read','snapshot.write']},
    {...groups,sideEffect:'write'},
    {...groups,api:3},
    {...groups,script:'alert()'},
    {...groups,view:'table'},
    {...withoutGroup,view:'summary'},
    {...groups,group:{by:['指标'],aggregate:'count'}},
    {...groups,group:{by:['项目'],aggregate:'median'}},
    {...groups,order:'run'},
    {...groups,group:null},
    {...groups,input:'lines',labels:[],view:'list',unit:'',filter:{contains:'x'}}
  ]) assert.throws(()=>validate(bad));
});

test('API 2 grouped summaries aggregate matched rows and keep evidence lines',()=>{
  const result=run(groups,metrics);
  assert.equal(result.api,2);
  assert.deepEqual(result.permissions,['snapshot.read']);
  assert.equal(result.sideEffect,'none');
  assert.equal(result.provider,'builtin.declarative');
  assert.equal(result.operation.type,'threshold');
  assert.equal(result.total,7);
  assert.equal(result.groups,2);
  assert.equal(result.view,'summary');
  assert.deepEqual(result.rows.map(row=>[row.label,row.value,row.count]),
    [['星舟',5,5],['云帆',2,2]]);
  assert.deepEqual(result.rows[0].lines,[2,3,4,5,6]);
  assert.deepEqual(result.rows[1].lines,[9,10]);
  assert.equal(result.rows[0].unit,undefined);
  const aggregate=(kind,unit)=>run({...groups,unit,group:{by:['项目'],aggregate:kind}},metrics).rows;
  const xingzhou=rows=>rows.find(row=>row.label==='星舟');
  assert.equal(xingzhou(aggregate('sum','%')).value,342.5);
  assert.equal(xingzhou(aggregate('avg','%')).value,68.5);
  assert.equal(xingzhou(aggregate('min','%')).value,58.4);
  assert.equal(xingzhou(aggregate('max','%')).value,78.6);
  assert.equal(run({...groups,order:'file',group:{by:['项目'],aggregate:'count'}},metrics)
    .rows.map(row=>row.label).join(','),'星舟,云帆');
});

test('API 2 value ordering preserves file order as an explicit option',()=>{
  const asc=run(sorted,metrics);
  assert.equal(asc.provider,'builtin.declarative');
  assert.equal(asc.total,7);
  assert.equal(asc.rows.length,7);
  assert.deepEqual(asc.rows.map(row=>row.value),[58.4,64.2,69.8,71.5,73.2,78.6,78.9]);
  assert.equal(asc.rows[0].line,2);
  const desc=run({...sorted,order:'value-desc'},metrics);
  assert.equal(desc.rows[0].value,78.9);
  assert.equal(desc.rows[0].line,10);
  const file=run({...sorted,order:'file'},metrics);
  assert.equal(file.rows[0].line,2);
  assert.throws(()=>run(sorted,'不相关表'),/第 2 行|表头|列数/);
});

async function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'autos-extension-'));
  const file=path.join(root,'回归.csv');
  fs.writeFileSync(file,csv);
  const kernel=new Kernel({workspaceDir:root,dbPath:':memory:',llmOptions:{offline:true}});
  const space=new Canvas(kernel,{bridge:{available:false,close(){}}});
  const board=new WorkBoard(space);
  const sdk=space.extensions=new Extensions(board);
  await space.scan();
  t.after(()=>{space.close();kernel.db.close();fs.rmSync(root,{recursive:true,force:true});});
  return {file,space,board,sdk,send:command=>sdk.request(command)};
}

test('install does not grant; source, approval, board and uninstall use the same binding',async t=>{
  const {space,send,board}=await fixture(t);
  const install={action:'install',manifest:pack,confirm:true};
  await assert.rejects(send({...install,confirm:false}));
  const {extensions,sources}=await send(install);
  const {id,revision}=extensions[0],source=sources[0];
  const call=(action,params={})=>send({action,id,revision,...params});
  await assert.rejects(send(install));
  await assert.rejects(call('run'));
  await call('grant',{source:source.id,hash:source.hash,confirm:true});
  const {preview}=await call('run');
  assert.equal(preview.rows[0].value,71.5);
  const replaced=await call('run');
  await assert.rejects(call('pin',{token:preview.token,confirm:true}));
  assert.equal((await board.request()).cards.length,0);
  await assert.rejects(call('pin',{token:replaced.preview.token,confirm:false}));
  await call('pin',{token:replaced.preview.token,confirm:true});
  const card=(await board.request()).cards[0];
  assert.equal(card.type,'extension');
  assert.equal(card.rows[0].value,71.5);
  await assert.rejects(call('pin',{token:replaced.preview.token,confirm:true}));
  await space.command({action:'access',id:source.id,allowed:false});
  assert.equal((await board.request()).cards[0].type,'unavailable');
  await space.command({action:'access',id:source.id,allowed:true});
  await assert.rejects(call('run'));
  await call('uninstall',{confirm:true});
  assert.deepEqual((await send()).extensions,[]);
  await assert.rejects(call('run'));
});

test('changed files require regrant, old tokens never transfer across reinstalls',async t=>{
  const {file,space,send,board}=await fixture(t);
  const install={action:'install',manifest:pack,confirm:true};
  const {extensions:[{id,revision}],sources:[src]}=await send(install);
  const call=(action,params={})=>send({action,id,revision,confirm:true,...params});
  await call('grant',{source:src.id,hash:src.hash});
  const {preview}=await call('run');
  fs.writeFileSync(file,csv.replace('71.5','70'));
  await assert.rejects(call('pin',{token:preview.token}));
  await space.scan();
  await assert.rejects(call('run'));
  const [latest]=(await send()).sources;
  await call('grant',{source:latest.id,hash:latest.hash});
  const updated=(await call('run')).preview;
  await call('revoke');
  await assert.rejects(call('pin',{token:updated.token}));
  await call('uninstall');
  const restored=await send(install);
  assert.notEqual(restored.extensions[0].revision,revision);
  await assert.rejects(call('grant',{source:latest.id,hash:latest.hash}));
  assert.equal((await board.request()).cards.length,0);
});

test('external package: changed data raises a notice and cannot silently reactivate an old grant',async t=>{
  const {space,send,sdk,board,file}=await fixture(t);
  const manifest=JSON.parse(fs.readFileSync(new URL('../../sdk/examples/follow-up.autos.json',import.meta.url)));
  const source=path.join(path.dirname(file),'notes.md');
  fs.writeFileSync(source,'- [ ] pending\n- [x] done');
  await space.scan();
  const installed=await send({action:'install',manifest,confirm:true});
  const {id,revision}=installed.extensions[0];
  const doc=installed.sources.find(s=>s.name==='notes.md');
  const command=(action,extra={})=>send({action,id,revision,confirm:true,...extra});
  await command('grant',{source:doc.id,hash:doc.hash});
  const {preview}=await command('run');
  assert.equal(preview.rows.length,1);
  assert.equal(sdk.notices(),0);
  await command('pin',{token:preview.token});
  fs.appendFileSync(source,'\n- [ ] new');
  await space.scan();
  assert.equal(sdk.notices(),1);
  assert.equal((await board.request()).cards[0].type,'unavailable');
  fs.writeFileSync(source,'- [ ] pending\n- [x] done');
  await space.scan();
  await assert.rejects(command('run'));
  await command('uninstall');
  assert.equal(sdk.notices(),0);
});

test('API 2 summary capabilities use the same grant, preview, pin and revocation lifecycle',async t=>{
  const {send,board,space}=await fixture(t);
  const installed=await send({action:'install',manifest:groups,confirm:true});
  const {id,revision}=installed.extensions[0];
  const capability=installed.extensions[0].capability;
  assert.equal(capability.provider,'builtin.declarative');
  assert.equal(capability.api,2);
  assert.deepEqual(capability.permissions,['snapshot.read']);
  assert.equal(capability.sideEffect,'none');
  assert.equal(capability.cancelable,true);
  assert.deepEqual(capability.undo,['revoke','uninstall']);
  const source=installed.sources.find(s=>s.name==='回归.csv');
  const command=(action,extra={})=>send({action,id,revision,confirm:true,...extra});
  await command('grant',{source:source.id,hash:source.hash});
  const {preview}=await command('run');
  assert.equal(preview.view,'summary');
  assert.equal(preview.provider,'builtin.declarative');
  assert.equal(preview.groups,2);
  assert.equal(preview.total,2);
  await command('pin',{token:preview.token});
  const card=(await board.request()).cards[0];
  assert.equal(card.type,'extension');
  assert.equal(card.view,'summary');
  assert.deepEqual(card.rows.map(row=>row.label),['星舟','云帆']);
  await space.command({action:'access',id:source.id,allowed:false});
  assert.equal((await board.request()).cards[0].type,'unavailable');
  await command('revoke');
  assert.equal((await send()).extensions[0].status,'disabled');
});

test('failed pins leave no partial publication',async t=>{
  const {send,board}=await fixture(t);
  const {extensions:[{id,revision}],sources:[src]}=await send({action:'install',manifest:pack,confirm:true});
  const command=(action,extra)=>send({action,id,revision,confirm:true,...extra});
  await command('grant',{source:src.id,hash:src.hash});
  for (let version=0;version<24;version++) await board.request({action:'note',text:'review',version,confirm:true});
  const {preview}=await command('run');
  await assert.rejects(command('pin',{token:preview.token}),/24/);
  assert.equal((await send()).extensions[0].pinned,false);
  assert.equal((await board.request()).cards.length,24);
});
