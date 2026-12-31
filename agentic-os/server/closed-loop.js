import {randomUUID,createHash} from 'node:crypto';
import {WorkspaceError} from './workspace.js';

const check=(ok,message='闭环记录不可用')=>{if(!ok)throw new WorkspaceError(message);};
const digest=parts=>createHash('sha256').update(JSON.stringify(parts)).digest('hex');
const clip=(value,max=400)=>String(value??'').slice(0,max);

// A cross-runtime intent/process ledger: every action, evidence reference and
// invalidation is tied to a process id and a source version. It never executes work or
// replays approvals; it records, revalidates and resumes by re-entering existing pages.
export class ClosedLoop {
  constructor(space) {
    this.space=space;
    this.db=space.db;
    this.root=space.root;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS autos_loop_processes(
        id TEXT PRIMARY KEY, root TEXT, parent TEXT, kind TEXT, origin TEXT, goal TEXT,
        status TEXT, summary TEXT, scope TEXT, constraints TEXT, output TEXT,
        invalidated_reason TEXT, created_at INTEGER, updated_at INTEGER);
      CREATE TABLE IF NOT EXISTS autos_loop_refs(
        process_id TEXT, relation TEXT, kind TEXT, source_id TEXT, name TEXT, hash TEXT,
        line INTEGER, label TEXT, ref_key TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS autos_loop_events(
        id INTEGER PRIMARY KEY AUTOINCREMENT, process_id TEXT, at INTEGER, type TEXT, data TEXT);
    `);
  }
  #event(id,type,data={}) {
    this.db.prepare('INSERT INTO autos_loop_events(process_id,at,type,data) VALUES(?,?,?,?)')
      .run(id,Date.now(),type,JSON.stringify(data));
  }
  #row(id) {
    return this.db.prepare('SELECT * FROM autos_loop_processes WHERE root=? AND id=?').get(this.root,id);
  }
  #shape(row) {
    if (!row) return null;
    const refs=this.db.prepare('SELECT relation,kind,source_id AS sourceId,name,hash,line,label FROM autos_loop_refs WHERE process_id=?').all(row.id);
    const events=this.db.prepare('SELECT at,type,data FROM autos_loop_events WHERE process_id=? ORDER BY id').all(row.id)
      .map(e=>({at:e.at,type:e.type,...JSON.parse(e.data||'{}')}));
    return {...row,scope:JSON.parse(row.scope||'null'),constraints:JSON.parse(row.constraints||'null'),
      output:JSON.parse(row.output||'null'),refs,events};
  }
  begin({kind,origin,goal,scope=null,constraints=null,parent=null}) {
    check(kind&&origin&&goal,'缺少意图进程字段');
    const id=randomUUID(),now=Date.now();
    this.db.prepare('INSERT INTO autos_loop_processes VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(id,this.root,parent||null,clip(kind,32),clip(origin,32),clip(goal,240),'active','',
        JSON.stringify(scope),JSON.stringify(constraints),'null',null,now,now);
    this.#event(id,'started',{kind,origin,goal});
    return this.#shape(this.#row(id));
  }
  refs(id,refs,relation='evidence') {
    check(this.#row(id),'意图进程不存在');
    const insert=this.db.prepare('INSERT OR IGNORE INTO autos_loop_refs VALUES(?,?,?,?,?,?,?,?,?)');
    for (const ref of refs||[]) {
      if (!ref||!ref.sourceId) continue;
      const entry={relation:ref.relation||relation,kind:clip(ref.kind||'source',24),sourceId:String(ref.sourceId),
        name:clip(ref.name||'',120),hash:String(ref.hash||''),line:Number.isInteger(ref.line)?ref.line:0,
        label:clip(ref.label||'',160)};
      insert.run(id,entry.relation,entry.kind,entry.sourceId,entry.name,entry.hash,entry.line,entry.label,
        digest([id,entry.relation,entry.kind,entry.sourceId,entry.hash,entry.line,entry.label]));
    }
  }
  complete(id,{status='completed',summary='',output=null}={}) {
    const row=this.#row(id);
    check(row,'意图进程不存在');
    this.db.prepare('UPDATE autos_loop_processes SET status=?,summary=?,output=?,updated_at=? WHERE root=? AND id=?')
      .run(clip(status,24),clip(summary,240),JSON.stringify(output),Date.now(),this.root,id);
    this.#event(id,status,{summary:clip(summary,240)});
    return this.#shape(this.#row(id));
  }
  #invalidateWhere(where,args,reason) {
    const rows=this.db.prepare(`SELECT DISTINCT p.id FROM autos_loop_processes p
      LEFT JOIN autos_loop_refs r ON r.process_id=p.id
      WHERE p.root=? AND p.status NOT IN ('invalidated','cancelled') AND (${where})`).all(this.root,...args);
    for (const {id} of rows) this.#invalidate(id,reason);
    return rows.length;
  }
  #invalidate(id,reason) {
    this.db.prepare(`UPDATE autos_loop_processes SET status='invalidated',invalidated_reason=?,updated_at=?
      WHERE root=? AND id=? AND status NOT IN ('invalidated','cancelled')`).run(reason,Date.now(),this.root,id);
    this.#event(id,'invalidated',{reason});
  }
  invalidateSource(sourceId,reason='source_revoked') {
    return this.#invalidateWhere('r.source_id=?',[String(sourceId)],reason);
  }
  invalidateTarget(kind,sourceId,reason='target_revoked') {
    return this.#invalidateWhere('r.relation=? AND r.kind=? AND r.source_id=?',['target',String(kind),String(sourceId)],reason);
  }
  cancel(id) {
    const row=this.#row(id);
    check(row,'意图进程不存在');
    check(!['completed','invalidated','cancelled'].includes(row.status),'当前进程已结束，无法取消');
    this.db.prepare(`UPDATE autos_loop_processes SET status='cancelled',updated_at=? WHERE root=? AND id=?`)
      .run(Date.now(),this.root,id);
    this.#event(id,'cancelled',{});
    return this.#shape(this.#row(id));
  }
  // Lazy revalidation catches revocation, deletion or changed source versions without a hook.
  revalidate() {
    const rows=this.db.prepare(`SELECT DISTINCT p.id FROM autos_loop_processes p
      JOIN autos_loop_refs r ON r.process_id=p.id
      WHERE p.root=? AND p.status NOT IN ('invalidated','cancelled') AND r.relation='evidence'`).all(this.root);
    for (const {id} of rows) {
      const process=this.#shape(this.#row(id));
      for (const ref of process.refs.filter(r=>r.relation==='evidence')) {
        const allowed=this.space.catalog.get(ref.sourceId)?.allowed;
        const doc=this.space.docs.get(ref.sourceId);
        if (!allowed||!doc) {this.#invalidate(id,'source_revoked');break;}
        if (ref.hash&&doc.hash!==ref.hash) {this.#invalidate(id,'source_changed');break;}
      }
    }
  }
  list(limit=40) {
    this.revalidate();
    const rows=this.db.prepare('SELECT id FROM autos_loop_processes WHERE root=? ORDER BY created_at DESC LIMIT ?')
      .all(this.root,Math.min(100,Math.max(1,Number(limit)||40)));
    const processes=rows.map(({id})=>this.#shape(this.#row(id)));
    return {processes,stats:{total:processes.length,
      active:processes.filter(p=>p.status==='active').length,
      completed:processes.filter(p=>p.status==='completed').length,
      invalidated:processes.filter(p=>p.status==='invalidated').length}};
  }
  trace(id) {
    this.revalidate();
    const process=this.#shape(this.#row(id));
    check(process,'意图进程不存在');
    return process;
  }
  resume(id) {
    this.revalidate();
    const process=this.#shape(this.#row(id));
    check(process,'意图进程不存在');
    check(process.status!=='invalidated',`来源或能力已失效：${process.invalidated_reason||'invalidated'}`);
    check(process.status!=='cancelled','该进程已取消');
    const output=process.output||{};
    if (process.kind==='query') {
      const href='/canvas.html#'+new URLSearchParams({intent:process.goal});
      return {href,label:'重新核对画布（按当前授权）',process};
    }
    if (process.kind==='work') return {href:'/talk.html#work='+encodeURIComponent(output.workId||''),label:'打开这份结果',process};
    if (process.kind==='goal'||process.kind==='decision') return {href:'/goals.html',label:'打开持续意图',process};
    if (process.kind==='watch') return {href:'/activity.html',label:'打开主动发现',process};
    if (process.kind==='capability') return {href:'/extensions.html'+(output.extensionId?'#'+new URLSearchParams({id:output.extensionId}):''),label:'打开能力中心',process};
    if (process.kind==='history') return {href:'/history.html',label:'打开证据与时间',process};
    return {href:'/',label:'返回首页',process};
  }
}
