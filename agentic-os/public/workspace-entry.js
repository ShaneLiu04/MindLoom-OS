import {isGoal} from './goal-intent.js';

// One catalog for headers, the dock, Ctrl+K and every command input.
// Titles are the canonical Chinese/English names shown everywhere.
export const destinations=[
  ['talk','对话','Talk','/talk.html',
    ['语音对话','开始对话','全双工对话','语音','talk','voice','start talking']],
  ['board','工作画布','Work board','/board.html',
    ['打开工作画布','画板','work board','open work board','board']],
  ['canvas','检索资料','Search sources','/canvas.html',
    ['检索','画布','意图画布','查找资料','搜索资料','search sources','open canvas','canvas']],
  ['history','证据与时间','Evidence history','/history.html',
    ['决策时间线','查看决策依据','证据','证据历史','evidence history','history']],
  ['goals','持续意图','Standing goals','/goals.html',
    ['打开持续意图','待审草稿','持续目标','意图','standing goals','open goals','goals']],
  ['activity','主动发现','Discovery','/activity.html',
    ['打开主动发现','发现','activity','discovery']],
  ['studio','创作室','Studio','/studio.html',
    ['找回草稿','继续写作','咔哒一下','打开创作室','写作','studio','open studio','resume writing']],
  ['extensions','能力中心','Extensions','/extensions.html',
    ['扩展','能力','能力包','extensions','open extensions']],
  ['autos','核对预算','Check budget','/autos.html',
    ['预算核对','修改预算','预算','open budget','check budget']],
  ['tasks','后台任务','Background tasks','/tasks.html',
    ['查看审批','任务中心','任务','open tasks','background tasks']],
  ['loop','闭环进程','Closed loop','/loop.html',
    ['闭环','进程','执行记录','意图进程','closed loop','intent process','loop']],
  ['control','控制中心','Control center','/control.html',
    ['授权管理','设置','来源管理','control center','settings','controls']],
  ['home','首页','Home','/',
    ['统一桌面','打开桌面','工作空间','主页面','open desktop','open home','home']]
].map(([id,zh,en,path,aliases])=>({id,zh,en,path,aliases}));

const normalize=raw=>String(raw??'').trim().replace(/[。.!！]+$/,'').trim();
const catalog=new Map();
for (const entry of destinations) {
  for (const name of [entry.id,entry.zh,entry.en,...entry.aliases])
    catalog.set(name.toLowerCase(),entry);
}

export function destination(raw) {
  const value=normalize(raw);
  return value?catalog.get(value.toLowerCase())||null:null;
}

export function byPath(pathname) {
  return destinations.find(entry=>entry.path===pathname)||null;
}

export function label(id,en=false) {
  const entry=destinations.find(item=>item.id===id);
  return entry?(en?entry.en:entry.zh):'';
}

const page=id=>id==='home'?'/':`/${id}.html`;
export const pageFor=page;
const direct=(entry,state={})=>entry.id==='tasks'&&state.craft===false?'/control.html':entry.path;

// Resolve a complete command or an explicit handoff prefix. Ordinary text returns null.
export function resolve(raw,state={}) {
  const value=normalize(raw);
  if (!value) return null;
  const nav=destination(value);
  if (nav) return {kind:'destination',id:nav.id,href:direct(nav,state)};
  const encoded=page=>page+'#'+new URLSearchParams({intent:value});
  const id=/^(?:运行能力[：:]|run extension:)/i.test(value)?'extensions':
    /^(?:算力调度|订阅画面[：:]|发现画面[：:])/i.test(value)?'activity':
    isGoal(value)?'goals':null;
  if (id) return {kind:id==='goals'?'goal':id==='activity'?'discovery':'extension',id,href:encoded(page(id))};
  return null;
}

export function route(raw,state={}) {
  const value=normalize(raw);
  if (!value) return null;
  const target=resolve(value,state);
  if (target) return target.href;
  return page('canvas')+'#'+new URLSearchParams({intent:value});
}

export function options(state={},en=false) {
  const counts={goals:state.goals?.pending,activity:state.discoveries,tasks:state.pending,extensions:state.extensionNotices};
  const result=destinations.filter(entry=>entry.id!=='tasks'||state.craft).map(entry=>({
    id:entry.id,
    title:en?entry.en:entry.zh,
    search:`${entry.zh} ${entry.en} ${entry.aliases.join(' ')} ${entry.id}`,
    href:page(entry.id),
    count:counts[entry.id]||0
  })).sort((a,b)=>b.count-a.count);
  for (const ext of state.extensions||[]) if (ext.status==='ready') {
    result.push({id:'extension',title:ext.title,search:`${ext.title} ${ext.command}`,command:ext.command,
      href:route('运行能力：'+ext.command),count:0});
  }
  return result;
}
