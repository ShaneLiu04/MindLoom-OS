import {app,Menu,Tray,nativeImage,nativeTheme,dialog,BrowserWindow} from 'electron';
import {spawn} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const service=fileURLToPath(new URL('./service.js',import.meta.url));
const pages=new Set(['/','/home.html','/board.html','/activity.html','/history.html','/control.html',
  '/goals.html','/studio.html','/tasks.html','/autos.html','/canvas.html','/extensions.html','/loop.html','/talk.html']);
let tray,child,quitting=false,active,restore,ready=false;
let failures=[];

// Main-process diagnostics only. This is not exposed by either renderer bridge.
export function servicePid() {return child?.pid;}

// Rendered from the same source as docs/assets/logo.svg by scripts/readme-art.py.
function icon(size) {
  const image=nativeImage.createFromPath(fileURLToPath(new URL('./icon.png',import.meta.url)));
  return size?image.resize({width:size,height:size,quality:'best'}):image;
}

export function nativeWindow(origin,alsoPermits=()=>false) {
  const win=active=new BrowserWindow({width:1320,height:860,minWidth:880,minHeight:620,
    title:'灵犀 OS · MindLoom',backgroundColor:nativeTheme.shouldUseDarkColors?'#0e0e10':'#f5f5f7',show:false,icon:icon(),
    webPreferences:{partition:`autos-${new URL(origin).port}`,sandbox:true,contextIsolation:true,nodeIntegration:false}});
  win.removeMenu();
  const contents=win.webContents;
  // Only a focused conversation or dictation page may open the microphone. Never the camera.
  contents.session.setPermissionRequestHandler((wc,permission,reply,details)=>reply(permission==='media' && alsoPermits(wc,details) || permission==='media' &&
    wc===contents && win.isFocused() && details.isMainFrame && details.mediaTypes?.every(type=>type==='audio') &&
    ['/talk.html','/canvas.html'].includes(new URL(contents.getURL()).pathname)));
  contents.setWindowOpenHandler(()=>({action:'deny'}));
  const allowed=url=>{
    const next=new URL(url);
    return next.origin===origin&&pages.has(next.pathname);
  };
  for (const event of ['will-navigate','will-redirect']) contents.on(event,(e,url)=>{if(!allowed(url)) e.preventDefault();});
  contents.on('did-navigate',(_e,url)=>{
    if (!allowed(url)) return;
    const page=new URL(url).pathname;
    // Do not retain queries, fragments, temporary grants or uncommitted form values.
    try {fs.writeFileSync(restore,page,{mode:0o600});} catch { /* optional session hint */ }
  });
  contents.on('before-input-event',(event,input)=>{
    if (input.type!=='keyDown') return;
    if (input.alt && input.key==='ArrowLeft' && contents.navigationHistory.canGoBack()) {
      event.preventDefault();
      contents.navigationHistory.goBack();
    }
  });
  win.on('close',event=>{
    if (!quitting && tray && ready) {
      event.preventDefault();
      win.hide();
      contents.setAudioMuted(true);
    } else if (!quitting && !tray && ready) {
      app.quit();
    }
  });
  win.on('show',()=>contents.setAudioMuted(false));
  win.on('closed',()=>{if(active===win) active=null;});
  return win;
}

export function startNative(onReady,showPanel,onLost) {
  const home=process.env.AUTOS_DESKTOP_HOME||path.join(app.getPath('userData'),'local');
  fs.mkdirSync(home,{recursive:true,mode:0o700});
  const profile=createHash('sha256').update(process.env.AGENTICOS_WORKSPACE||'examples').digest('hex').slice(0,20);
  restore=path.join(home,`last-${profile}.txt`);
  const show=()=>{if(ready&&active&&!active.isDestroyed()){active.show();active.focus();}};
  try {
    tray=new Tray(icon(32));
    tray.setToolTip('灵犀 OS · MindLoom');
    tray.setContextMenu(Menu.buildFromTemplate([
      {label:'打开工作空间',click:show},{label:'文件、图片与选区面板',click:showPanel},
      {type:'separator'},{label:'退出灵犀 OS 与本地服务',click:()=>app.quit()}
    ]));
    tray.on('click',show);
  } catch {tray=null;}
  function fail(reason) {
    dialog.showErrorBox('灵犀 OS 启动失败',reason);
    app.quit();
  }
  function boot(port=0) {
    const node=process.env.npm_node_execpath||'node';
    const proc=child=spawn(node,[service,String(port)],{windowsHide:true,
      stdio:['ignore','inherit','inherit','ipc'],env:{...process.env,AUTOS_DESKTOP_HOME:home}});
    const timeout=setTimeout(()=>proc.kill(),30000);
    proc.once('error',e=>{clearTimeout(timeout);if(!quitting) fail(`Node.js 服务不可用：${e.code}`);});
    proc.once('message',async message=>{
      if (quitting || proc!==child || !Number.isInteger(message.port)) return;
      clearTimeout(timeout);
      port=message.port;
      let route='/';
      try {
        const saved=fs.readFileSync(restore,'utf8').trim();
        if(pages.has(saved)) route=saved;
      } catch { /* first session */ }
      try {
        await onReady(port,route);
        if (child===proc&&!quitting) ready=true;
      } catch {
        if (proc===child&&!quitting) proc.kill();
      }
    });
    proc.once('exit',()=>{
      clearTimeout(timeout);
      if (quitting||child!==proc) return;
      ready=false;
      child=null;
      active?.destroy();
      onLost();
      failures=failures.filter(t=>Date.now()-t<60000);
      if (failures.length>=2) return fail('本地服务多次退出。请检查 Node.js 版本、数据目录和工作区设置。');
      failures.push(Date.now());
      setTimeout(()=>{if(!quitting)boot(port);},500);
    });
  }
  app.once('before-quit',()=>{
    quitting=true;
    tray?.destroy();
    if (child?.connected) child.disconnect();
  });
  boot();
}
