import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createAppServer} from '../server/index.js';

const pack=JSON.parse(fs.readFileSync(new URL('../public/quality.autos.json',import.meta.url)));

async function fixture(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'autos-loop-'));
  const workspace=path.join(dir,'source'),data=path.join(dir,'state');
  fs.mkdirSync(workspace);fs.mkdirSync(data);
  const csv=path.join(workspace,'metrics.csv');
  fs.writeFileSync(csv,'项目,日期,首条命中率(%)\n蓝鲸,2026-05,71.5\n蓝鲸,2026-07,82.5\n');
  const doc=path.join(workspace,'review.md');
  fs.writeFileSync(doc,'# 蓝鲸项目\n2026-07-01 完成交付\n');
  const app=createAppServer({workspaceDir:workspace,dataDir:data,canvas:true,system:true,
    llmOptions:{offline:true}});
  await new Promise(resolve=>app.server.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${app.server.address().port}/`;
  t.after(async()=>{
    await new Promise(resolve=>app.server.close(resolve));
    app.server.closeAllConnections();
    app.kernel.db.close();
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const cookies=(await fetch(base)).headers.getSetCookie().map(c=>c.split(';')[0]);
  const cookie=cookies.join('; ');
  const csrf=cookies.find(c=>c.includes('_csrf=')).split('=')[1];
  const call=async(route,body,expected=200)=>{
    const res=await fetch(`${base}api/${route}`,{
      method:body?'POST':'GET',
      headers:{cookie,'content-type':'application/json','x-matrix-csrf':csrf},
      body:body?JSON.stringify(body):undefined});
    const text=await res.text();
    assert.equal(res.status,expected,text.slice(0,200));
    return JSON.parse(text);
  };
  await app.space.scanning;
  return {app,workspace,csv,doc,call,loop:(body,expected)=>call('loop',body,expected),scan:()=>app.space.scan()};
}

test('closed loops record query evidence and invalidate on revocation, source change and resume safely',async t=>{
  const f=await fixture(t);
  const state=await f.call('canvas',{action:'ask',intent:'分析蓝鲸项目进展'});
  assert.ok(state.processId);
  const {processes}=await f.loop();
  const proc=processes.find(p=>p.id===state.processId);
  assert.equal(proc.kind,'query');
  assert.equal(proc.status,'completed');
  assert.equal(proc.origin,'canvas');
  assert.ok(proc.refs.some(r=>r.relation==='evidence'&&r.kind==='document'&&r.hash));
  assert.deepEqual(proc.events.map(e=>e.type),['started','completed']);
  const resumed=await f.loop({action:'resume',id:proc.id});
  assert.match(resumed.href,/^\/canvas\.html#intent=/);
  assert.equal(new URLSearchParams(resumed.href.split('#')[1]).get('intent'),'分析蓝鲸项目进展');

  const traced=await f.call('loop');
  assert.ok(traced.stats.total>=1);
  const detail=await f.call('loop?id='+proc.id);
  assert.equal(detail.id,proc.id);
  assert.ok(Array.isArray(detail.refs));

  const sourceId=proc.refs.find(r=>r.relation==='evidence'&&r.kind==='document').sourceId;
  await f.call('canvas',{action:'access',id:sourceId,allowed:false});
  const afterRevoke=(await f.loop()).processes.find(p=>p.id===proc.id);
  assert.equal(afterRevoke.status,'invalidated');
  assert.equal(afterRevoke.invalidated_reason,'source_revoked');
  await f.loop({action:'resume',id:proc.id},409);
  await f.loop({action:'cancel',id:proc.id},409);
  assert.ok(afterRevoke.events.some(e=>e.type==='invalidated'&&e.reason==='source_revoked'));
});

test('changed source versions invalidate earlier processes without revoking the workspace',async t=>{
  const f=await fixture(t);
  const state=await f.call('canvas',{action:'ask',intent:'分析蓝鲸项目进展'});
  fs.writeFileSync(f.csv,'项目,日期,首条命中率(%)\n蓝鲸,2026-05,71.5\n蓝鲸,2026-07,91\n');
  await f.scan();
  const proc=(await f.loop()).processes.find(p=>p.id===state.processId);
  assert.equal(proc.status,'invalidated');
  assert.equal(proc.invalidated_reason,'source_changed');
  const fresh=await f.call('canvas',{action:'ask',intent:'分析蓝鲸项目进展'});
  assert.notEqual(fresh.processId,state.processId);
  assert.equal((await f.loop()).processes.find(p=>p.id===fresh.processId).status,'completed');
});

test('capability runs record target and evidence, and revoke/uninstall cascade invalidates them',async t=>{
  const f=await fixture(t);
  const installed=await f.call('extensions',{action:'install',manifest:pack,confirm:true});
  const entry=installed.extensions.find(e=>e.id===pack.id);
  const source=installed.sources.find(s=>s.name==='metrics.csv');
  await f.call('extensions',{action:'grant',id:entry.id,revision:entry.revision,source:source.id,hash:source.hash,confirm:true});
  const granted=await f.call('extensions');
  const current=granted.extensions.find(e=>e.id===entry.id);
  const run=await f.call('extensions',{action:'run',id:entry.id,revision:current.revision});
  assert.equal(run.preview.total,1);
  const proc=(await f.loop()).processes.find(p=>p.id===run.processId);
  assert.equal(proc.kind,'capability');
  assert.equal(proc.status,'completed');
  assert.ok(proc.refs.some(r=>r.relation==='target'&&r.kind==='capability'&&r.sourceId===pack.id));
  assert.ok(proc.refs.some(r=>r.relation==='evidence'&&r.kind==='document'&&r.sourceId===source.id));
  await f.call('extensions',{action:'revoke',id:entry.id,revision:current.revision});
  const revoked=(await f.loop()).processes.find(p=>p.id===proc.id);
  assert.equal(revoked.status,'invalidated');
  assert.equal(revoked.invalidated_reason,'capability_revoked');
});

test('goal and decision loops become active under review, stop invalidates, cancel is final',async t=>{
  const f=await fixture(t);
  const initial=await f.call('goals');
  const series=initial.series.find(s=>s.metric.includes('首条命中率'));
  const create={action:'create',key:series.key,sourceHash:series.hash,op:'gt',limit:5,days:7,budget:2,confirm:true};
  const created=await f.call('goals',create);
  const goal=created.goals.find(g=>g.key===series.key);
  const proc=(await f.loop()).processes.find(p=>p.id===created.processId);
  assert.equal(proc.kind,'goal');
  assert.equal(proc.status,'active');
  assert.ok(proc.refs.some(r=>r.relation==='target'&&r.kind==='goal'&&r.sourceId===goal.id));
  const cancelled=await f.loop({action:'cancel',id:proc.id});
  assert.equal(cancelled.status,'cancelled');
  const stop=await f.call('goals',{action:'stop',id:goal.id,confirm:true});
  assert.equal(stop.processId,undefined);
  const afterStop=(await f.loop()).processes.find(p=>p.id===proc.id);
  assert.equal(afterStop.status,'cancelled');
  const recreated=await f.call('goals',create);
  const again=recreated.goals.find(g=>g.key===series.key);
  await f.call('goals',{action:'stop',id:again.id,confirm:true});
  const stopped=(await f.loop()).processes.find(p=>p.id===recreated.processId);
  assert.equal(stopped.status,'invalidated');
  assert.equal(stopped.invalidated_reason,'goal_stopped');
});

test('activity watch becomes active and stop invalidates its process',async t=>{
  const f=await fixture(t);
  const act=await f.call('activity');
  const doc=act.documents.find(d=>d.name==='review.md');
  assert.ok(doc);
  const watched=await f.call('activity',{action:'watch',id:doc.id,hash:doc.hash,folder:'.',query:'灯塔',confirm:true});
  assert.ok(watched.processId);
  const rule=watched.rules[0];
  assert.ok(rule);
  const proc=(await f.loop()).processes.find(p=>p.id===watched.processId);
  assert.equal(proc.kind,'watch');
  assert.equal(proc.status,'active');
  assert.ok(proc.refs.some(r=>r.relation==='target'&&r.kind==='watch'&&r.sourceId===rule.id));
  assert.ok(proc.refs.some(r=>r.relation==='evidence'&&r.sourceId===doc.id&&r.hash===doc.hash));
  await f.call('activity',{action:'stop',id:rule.id,confirm:true});
  const stopped=(await f.loop()).processes.find(p=>p.id===proc.id);
  assert.equal(stopped.status,'invalidated');
  assert.equal(stopped.invalidated_reason,'watch_stopped');
});

test('history checkpoints record evidence refs and deletion or revocation invalidates the process',async t=>{
  const f=await fixture(t);
  const browse=await f.call('history');
  const fact=browse.facts[0];
  assert.ok(fact);
  const saved=await f.call('history',{action:'checkpoint',keys:[fact.key],decision:'确认当前版本并继续',confirm:true});
  assert.ok(saved.processId);
  const proc=(await f.loop()).processes.find(p=>p.id===saved.processId);
  assert.equal(proc.kind,'history');
  assert.equal(proc.status,'completed');
  assert.ok(proc.refs.some(r=>r.relation==='evidence'&&r.sourceId===fact.sourceId&&r.hash===fact.hash));
  await f.call('history',{action:'delete',id:saved.saved,confirm:true});
  const removed=(await f.loop()).processes.find(p=>p.id===proc.id);
  assert.equal(removed.status,'invalidated');
  assert.equal(removed.invalidated_reason,'checkpoint_deleted');
});
