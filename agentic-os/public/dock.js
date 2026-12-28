import {options,route,byPath,pageFor} from './workspace-entry.js';
import {handoffActions,handoffHref} from './handoff.js';
const en=()=>sessionStorage.getItem('autos-language')==='en';
const local=(zh,english)=>en()?english:zh;
// Shared by the native host and the Linux system session. Links carry no source text.
const icons={
  home:'M3 10 12 3l9 7v11H3Z M9 21v-7h6v7',
  talk:'M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z M5 11a7 7 0 0 0 14 0 M12 18v3',
  canvas:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  board:'M3 3h8v18H3Z M15 3h6v7h-6Z M15 14h6v7h-6Z',
  studio:'M4 16 17 3l4 4-13 13-5 1Z M14 6l4 4',
  history:'M4 7a9 9 0 1 1-1 9 M3 2v6h6 M12 7v6l4 2',
  goals:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0 M16 12a4 4 0 1 0-8 0 4 4 0 1 0 8 0',
  activity:'M2 13h5l3-9 4 16 3-7h5',
  extensions:'M3 3h7v7H3Z M14 3h7v7h-7Z M3 14h7v7H3Z M17 14v7 M14 17h7',
  loop:'M4 12a8 8 0 0 1 14-5 M20 3v5h-5 M20 12a8 8 0 0 1-14 5 M4 21v-5h5',
  control:'M3 7h18 M3 17h18 M9 4v6 M15 14v6'
};
// The first name in each group opens a visual gap; `tabs` are the phone-width tab bar.
const gaps=new Set(['history','extensions']),tabs=new Set(['home','talk','canvas','board','goals']);
function glyph(shape) {
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 24 24');
  icon.setAttribute('aria-hidden','true');
  const path=document.createElementNS(icon.namespaceURI,'path');
  path.setAttribute('d',shape);
  icon.append(path);
  return icon;
}
const dock=document.createElement('div');
dock.id='autos-dock';
dock.setAttribute('role','navigation');
dock.setAttribute('aria-label','系统导航');
for (const [id,shape] of Object.entries(icons)) {
  const url=pageFor(id);
  const a=document.createElement('a');
  a.href=url;
  a.dataset.autosRoute=id;
  if (location.pathname===url) a.setAttribute('aria-current','page');
  if (gaps.has(id)) a.className='gap';
  if (tabs.has(id)) a.dataset.tab='';
  a.append(glyph(shape),document.createElement('span'));
  dock.append(a);
}
document.body.append(dock);
const palette=document.createElement('dialog');
palette.id='autos-palette';
palette.setAttribute('aria-label','灵犀 OS');
const field=document.createElement('input');
field.autocomplete='off';
field.maxLength=240;
const list=document.createElement('div');
const guide=document.createElement('p');
palette.append(field,list,guide);
document.body.append(palette);
const launcher=document.createElement('button');
launcher.type='button';
launcher.id='autos-commands';
const launcherName=document.createElement('span'),shortcut=document.createElement('kbd');
shortcut.textContent='Ctrl K';
launcher.append(glyph('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6'),launcherName,shortcut);
launcher.onclick=show;
const mark=document.createElement('div');
mark.className='dock-brand';

dock.prepend(mark,launcher);
const appearance=document.createElement('button');
appearance.type='button';
appearance.id='autos-theme';
appearance.append(glyph('M12 3a9 9 0 1 0 0 18Z M12 3a9 9 0 0 1 0 18'),document.createElement('span'));
appearance.onclick=()=>{
  const order=['auto','light','dark'];
  window.autosTheme?.set(order[(order.indexOf(window.autosTheme.get())+1)%3]);
  translate();
};
dock.append(appearance);
function translate() {
  const catalog=options({craft:true},en());
  for (const a of dock.querySelectorAll('a')) {
    const entry=byPath(a.getAttribute('href'));
    const name=entry&&(en()?entry.en:entry.zh)||catalog.find(item=>item.href===a.getAttribute('href'))?.title;
    if (name) {
      a.title=name;
      a.querySelector('span').textContent=name;
    }
  }
  mark.textContent=local('灵犀 OS','MindLoom OS');
  launcherName.textContent=local('搜索','Search');
  const theme=window.autosTheme?.get()||'auto';
  appearance.querySelector('span').textContent={auto:local('外观：跟随系统','Theme: system'),
    light:local('外观：浅色','Theme: light'),dark:local('外观：深色','Theme: dark')}[theme];
  appearance.title=appearance.textContent;
  launcher.title=local('查找操作或输入意图','Find actions or enter an intent');
  launcher.setAttribute('aria-label',launcher.title);
}
translate();
new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

// Normalize page headers to the same catalog names; the dock replaces links when present.
const header=document.querySelector('body > header');
if (header) {
  for (const a of header.querySelectorAll('a[href]')) {
    const raw=a.getAttribute('href');
    if (!raw||raw.startsWith('#')||/^[a-z]+:/i.test(raw)) continue;
    let pathname;
    try {pathname=new URL(raw,location.href).pathname;} catch {continue;}
    const entry=byPath(pathname);
    if (!entry) continue;
    a.dataset.autosRoute=entry.id;
    if (a.classList.contains('brand')||a.hasAttribute('data-autos-keep')||a.hasAttribute('data-en')||a.hasAttribute('data-t')||a.hasAttribute('data-zh')) continue;
    a.textContent=en()?entry.en:entry.zh;
    a.title=en()?entry.en:entry.zh;
  }
}
// A header holding only destinations repeats the sidebar, so the page starts at its title.
if (header) header.toggleAttribute('data-bare',[...header.children].every(n=>n.matches('.brand,[data-autos-route]')));

// Pending work is visible from every page, not only from Home.
async function badges() {
  if (document.hidden) return;
  try {
    const res=await fetch('/api/system',{cache:'no-store',signal:AbortSignal.timeout(6000)});
    if (!res.ok) return;
    const counts=new Map(options(await res.json(),en()).map(item=>[item.href,item.count]));
    for (const a of dock.querySelectorAll('a')) {
      const count=counts.get(a.getAttribute('href'));
      if (count) a.dataset.count=count>99?'99+':count;
      else delete a.dataset.count;
    }
  } catch { /* the page reports connection state itself */ }
}
badges();
setInterval(badges,8000);
document.addEventListener('visibilitychange',badges);
document.documentElement.dataset.autosPage=byPath(location.pathname)?.id||'';

// One reviewed-text rail for in-page selections, including evidence and transcripts.
const rail=document.createElement('div');
rail.id='autos-handoff';
rail.hidden=true;
rail.setAttribute('role','toolbar');
rail.setAttribute('aria-label',local('把已选文字交给下一步','Send selected text to the next step'));
document.body.append(rail);
let railText='';
function hideRail() {
  rail.hidden=true;
  railText='';
  rail.replaceChildren();
  rail.remove();
}
function railHost() {
  const dialogs=[...document.querySelectorAll('dialog[open]')];
  return dialogs.at(-1)||document.body;
}
function selectable() {
  const selection=getSelection();
  if (!selection||selection.isCollapsed||!selection.rangeCount) return null;
  const text=selection.toString().replace(/\r\n?/g,'\n').trim();
  if (!text||text.length>4000||!text.isWellFormed()) return null;
  const node=selection.anchorNode;
  const element=node?.nodeType===1?node:node?.parentElement;
  if (element?.closest('input,textarea,select,[contenteditable="true"]')) return null;
  return {text,rect:selection.getRangeAt(0).getBoundingClientRect()};
}
function placeRail(rect) {
  const width=rail.offsetWidth||360;
  const height=rail.offsetHeight||40;
  const left=Math.min(Math.max(8,rect.left),Math.max(8,innerWidth-width-8));
  const top=rect.bottom+8+height>innerHeight?Math.max(8,rect.top-height-8):rect.bottom+8;
  rail.style.left=`${Math.round(left)}px`;
  rail.style.top=`${Math.round(top)}px`;
}
function paintRail(text,rect) {
  railText=text;
  const actions=handoffActions(text,en());
  const host=railHost();
  if (rail.parentElement!==host) host.append(rail);
  rail.replaceChildren();
  const preview=document.createElement('span');
  preview.className='autos-handoff-text';
  preview.textContent=text.length>56?text.slice(0,56)+'…':text;
  rail.append(preview);
  for (const action of actions) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=action.label;
    button.dataset.handoff=action.id;
    button.onmousedown=event=>event.preventDefault();
    button.onclick=()=>{
      const href=handoffHref(action.id,railText);
      if (href) location.assign(href);
    };
    rail.append(button);
  }
  const close=document.createElement('button');
  close.type='button';
  close.className='autos-handoff-close';
  close.textContent='×';
  close.title=local('关闭','Close');
  close.setAttribute('aria-label',close.title);
  close.onmousedown=event=>event.preventDefault();
  close.onclick=hideRail;
  rail.append(close);
  rail.hidden=false;
  placeRail(rect);
}
let railFrame;
function scheduleRail() {
  cancelAnimationFrame(railFrame);
  railFrame=requestAnimationFrame(()=>{
    const selected=selectable();
    if (!selected) return hideRail();
    if (!rail.hidden&&selected.text===railText) return placeRail(selected.rect);
    paintRail(selected.text,selected.rect);
  });
}
document.addEventListener('selectionchange',scheduleRail);
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!rail.hidden) hideRail();});

let scope={},cursor=-1,load;
function select(index) {
  cursor=index;
  for (const [i,b] of Array.from(list.children).entries()) b.setAttribute('aria-current',String(i===index));
  if (cursor>=0) list.children[cursor].scrollIntoView({block:'nearest'});
}
function go(url) {
  palette.close();
  if (url) location.assign(url);
}
function paint() {
  const q=field.value.trim().toLowerCase();
  const choices=options(scope,en()).filter(item=>item.search.toLowerCase().includes(q));
  if (q) choices.unshift({title:local('提交意图：','Submit: ')+field.value.trim(),href:route(field.value,scope),direct:true});
  list.replaceChildren(...choices.map(item=>{
    const button=document.createElement('button');
    button.type='button';
    const name=document.createElement('span');
    name.textContent=item.title;
    const hint=document.createElement('span');
    hint.textContent=item.direct?'Enter':item.command?local('已授权 · 预览','Granted · Preview'):
      item.count?local(`${item.count} 项待处理`,`${item.count} pending`):local('打开','Open');
    button.append(name,hint);
    button.onclick=()=>go(item.href);
    return button;
  }));
  select(q?0:-1);
}
async function show() {
  if (document.querySelector('dialog[open]')) return;
  scope={};
  field.value='';
  field.placeholder=local('切换工作空间、运行能力，或直接输入目标','Switch views, run an extension or describe your task');
  field.setAttribute('aria-label',field.placeholder);
  guide.textContent=local('方向键选择 · 回车打开 · Esc 返回','Arrows to select · Enter to open · Esc to return');
  paint();
  palette.showModal();
  field.focus();
  const controller=load=new AbortController();
  try {
    const res=await fetch('/api/system',{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(6000)])});
    if (!res.ok) throw Error();
    const value=await res.json();
    if (load!==controller || !palette.open) return;
    scope=value;
    if (cursor<0 || field.value.trim() && cursor===0) paint();
  } catch {
    if (!controller.signal.aborted) guide.textContent=local('暂时无法核对扩展授权','Cannot verify extension grants');
  }
}
field.oninput=paint;
palette.onclose=()=>{load?.abort();field.value='';list.replaceChildren();scope={};};
document.addEventListener('keydown',event=>{
  if (event.isComposing) return;
  if (palette.open) {
    event.stopImmediatePropagation();
    if (event.key==='ArrowDown'||event.key==='ArrowUp') {
      event.preventDefault();
      field.focus();
      select(cursor<0?(event.key==='ArrowDown'?0:list.children.length-1):
        (cursor+(event.key==='ArrowDown'?1:-1)+list.children.length)%list.children.length);
    }
    if (event.key==='Enter' && event.target===field) {
      event.preventDefault();
      list.children[cursor]?.click();
    }
    return;
  }
  if (event.code==='F9' && !event.repeat && location.pathname!==pageFor('talk') && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    location.assign(pageFor('talk')+'#listen');
    return;
  }
  if ((event.ctrlKey||event.metaKey) && event.code==='KeyK' && !event.repeat &&
      !document.querySelector('dialog[open]') && !document.body.classList.contains('presenting')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    show();
  }
},true);
