const $=id=>document.getElementById(id);
const kinds={query:'检索',capability:'能力',goal:'持续意图',watch:'主动发现',decision:'决定复核',history:'检查点',document:'文档',media:'媒体',source:'来源'};
const statuses={active:'进行中',completed:'已完成',blocked:'受阻',invalidated:'已失效',cancelled:'已取消'};
const relations={evidence:'证据',target:'对象'};
const origins={talk:'对话',canvas:'检索资料',extensions:'能力中心',goals:'持续意图',activity:'主动发现',history:'证据与时间',board:'工作画布'};
let state=null,selected=null,loading=false,busy=false;
const stamp=ms=>new Date(ms).toLocaleTimeString('sv-SE');
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
function btn(text,fn,cls,id) {
  const b=el('button',text,cls);
  b.type='button';
  b.onclick=fn;
  if(id) b.id=id;
  return b;
}
function message(text=''){ $('message').textContent=text; }
async function api(body) {
  const csrf=document.cookie.split(/;\s*/).find(c=>c.startsWith('autos_system_csrf='))?.split('=')[1]||'';
  const res=await fetch('/api/loop'+(body?'':'?limit=80'),{
    cache:'no-store',signal:AbortSignal.timeout(9000),
    ...(body?{method:'POST',headers:{'content-type':'application/json','x-matrix-csrf':csrf},body:JSON.stringify(body)}:{})});
  const data=await res.json();
  if(!res.ok) throw new Error(data.error||'闭环进程不可用');
  return data;
}
function renderStats(stats) {
  const host=$('stats');
  host.replaceChildren();
  for(const [key,label,value] of [['active','进行中',stats.active],['completed','已完成',stats.completed],
    ['invalidated','已失效',stats.invalidated],['total','进程总数',stats.total]]) {
    const box=el('div',undefined,'stat '+key);
    box.append(el('small',label),el('b',String(value)));
    host.append(box);
  }
}
function renderList() {
  const host=$('list');
  host.replaceChildren();
  $('count').textContent=`${state.processes.length} 条`;
  if(!state.processes.length) {
    host.append(el('p','暂无意向进程。检索、运行能力或确认决定后，这里会记录来源与版本。','empty'));
    return;
  }
  for(const p of state.processes) {
    const item=btn('',()=>{selected=p.id;renderList();renderDetail();},'process',`process-${p.id}`);
    item.setAttribute('aria-pressed',String(p.id===selected));
    item.dataset.status=p.status;
    const top=el('div',undefined,'top');
    top.append(el('span',kinds[p.kind]||p.kind,'chip'),el('span',origins[p.origin]||p.origin,'chip origin'),
      el('span',statuses[p.status]||p.status,'state '+p.status));
    item.append(top,el('span',p.goal,'goal'));
    const sub=el('div',undefined,'sub');
    sub.append(el('span',p.summary||p.invalidated_reason||p.goal),el('span',stamp(p.created_at)));
    item.append(sub);
    host.append(item);
  }
}
function renderDetail() {
  const host=$('detail');
  host.replaceChildren();
  const p=state?.processes.find(item=>item.id===selected);
  if(!p) {host.append(el('p','选择一条进程查看它的来源、版本和失效原因。','empty'));return;}
  const head=el('div',undefined,'detail-head');
  head.append(el('h2',p.goal),el('span',statuses[p.status]||p.status,'state '+p.status));
  host.append(head);
  const meta=el('p',`${kinds[p.kind]||p.kind} · 来自${origins[p.origin]||p.origin} · ${new Date(p.created_at).toLocaleString('sv-SE')}`,'meta');
  host.append(meta);
  if(p.summary) host.append(el('p',p.summary,'summary'));
  if(p.invalidated_reason) host.append(el('p',`失效原因：${p.invalidated_reason}`,'summary'));
  const actions=el('div',undefined,'actions');
  const resumable=!['invalidated','cancelled'].includes(p.status);
  const resume=el('button','继续工作');
  resume.id='resume';
  resume.className='primary';
  resume.disabled=!resumable;
  resume.onclick=()=>act({action:'resume',id:p.id});
  actions.append(resume);
  if(['active','blocked'].includes(p.status)) {
    const cancel=btn('取消进程',()=>act({action:'cancel',id:p.id}),'','cancel');
    actions.append(cancel);
  }
  host.append(actions);
  host.append(el('h3',`来源与对象 · ${p.refs.length}`));
  const refs=el('div',undefined,'refs');
  const seen=new Set();
  for(const r of p.refs) {
    const key=r.relation+'|'+r.kind+'|'+r.sourceId+'|'+r.hash+'|'+r.line;
    if(seen.has(key)) continue;
    seen.add(key);
    const row=el('div',undefined,'ref'+(r.relation==='target'?' target':''));
    row.append(el('span',relations[r.relation]||r.relation,'chip'),el('span',kinds[r.kind]||r.kind,'chip origin'));
    const text=el('span',r.label||r.name||r.sourceId,'rlabel');
    if(r.name && r.label && r.name!==r.label) text.textContent=`${r.name} · ${r.label}`;
    row.append(text);
    if(r.hash) row.append(el('span',r.hash.slice(0,10),'rhash'));
    if(r.line) row.append(el('span',`第 ${r.line} 行`,'rname'));
    if(r.kind==='capability'||r.kind==='goal'||r.kind==='watch'||r.kind==='history')
      row.append(el('span',r.sourceId.slice(0,10),'rname'));
    refs.append(row);
  }
  if(!p.refs.length) refs.append(el('p','没有绑定来源（仅记录意图与动作）。','empty'));
  host.append(refs);
  host.append(el('h3',`生命周期 · ${p.events.length}`));
  const trail=el('div',undefined,'events');
  for(const e of p.events) {
    const row=el('div',undefined,'event');
    row.append(el('time',stamp(e.at)),el('span',e.type,'etype'),
      el('span',e.summary||e.reason||e.kind||'','edata'));
    trail.append(row);
  }
  host.append(trail);
}
function render() {
  if(!state) return;
  renderStats(state.stats);
  renderList();
  renderDetail();
}
async function act(body) {
  if(busy) return;
  busy=true;
  try {
    const result=await api(body);
    if(body.action==='resume') {location.assign(result.href);return;}
    message(body.action==='cancel'?'已取消该进程；不会撤销已有授权或删除检查点。':'已刷新');
    await sync(true);
  } catch(error) {message(error.message);}
  finally {busy=false;}
}
async function sync(silent=false) {
  if(loading||document.hidden) return;
  loading=true;
  try {
    const data=await api();
    const was=selected;
    state=data;
    const fromHash=/^[a-f0-9-]{36}$/.test(location.hash.slice(1))?location.hash.slice(1):null;
    if(fromHash&&state.processes.some(p=>p.id===fromHash)) {selected=fromHash;history.replaceState(null,'',location.pathname);}
    if(!selected||!state.processes.some(p=>p.id===selected)||was===null) selected=state.processes[0]?.id||null;
    $('status').textContent='本地服务在线';
    $('status').classList.remove('offline');
    if(!silent) message('');
    render();
  } catch(error) {
    state=null;
    $('status').textContent='连接中断，正在重试';
    $('status').classList.add('offline');
    $('list').replaceChildren(el('p','无法读取闭环进程。','empty'));
    $('detail').replaceChildren(el('p','无法读取闭环进程。','empty'));
    message(error.message);
  } finally {loading=false;}
}
$('refresh').onclick=()=>sync();
sync();
setInterval(()=>sync(true),3500);
document.addEventListener('visibilitychange',()=>{if(!document.hidden) sync(true);});
