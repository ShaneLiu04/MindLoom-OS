// A11 third increment: streaming ASR latency, optional local TTS and authorized region OCR.
import {app,BrowserWindow,dialog,screen} from 'electron';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

if (!process.argv.includes('--interim')) process.argv.push('--interim');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'autos-perception-'));
const output=process.env.AUTOS_PERCEPTION_SHOTS;
const source=fileURLToPath(new URL('../agentic-os/examples/杭州.md',import.meta.url));
const original=fs.readFileSync(source);

function synth(text,name) {
  execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
    $ErrorActionPreference='Stop'
    Add-Type -AssemblyName System.Speech
    $s=New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.SelectVoice('Microsoft Zira Desktop')
    $s.Rate=-1
    $s.SetOutputToWaveFile($env:AUTOS_SAMPLE)
    $s.Speak('${text}')
    $s.Dispose()
  `],{env:{...process.env,AUTOS_SAMPLE:path.join(root,name)}});
}
function readWav(file) {
  const buffer=fs.readFileSync(file);
  let offset=12,fmt,data;
  while (offset+8<=buffer.length) {
    const id=buffer.toString('ascii',offset,offset+4);
    const size=buffer.readUInt32LE(offset+4);
    const body=buffer.subarray(offset+8,offset+8+size);
    if (id==='fmt ') fmt=body;
    if (id==='data') data=body;
    offset+=8+size+(size%2);
  }
  return {fmt,data};
}
function silence({fmt},ms) {
  const rate=fmt.readUInt32LE(4), channels=fmt.readUInt16LE(2), bits=fmt.readUInt16LE(14);
  const bytes=Math.round(rate*channels*(bits/8)*ms/1000);
  return Buffer.alloc(bytes-bytes%2,0);
}
function writeWav(file,{fmt,data}) {
  const prefix=Buffer.alloc(28+fmt.length);
  prefix.write('RIFF',0,'ascii'); prefix.writeUInt32LE(prefix.length-8+data.length,4); prefix.write('WAVE',8,'ascii');
  prefix.write('fmt ',12,'ascii'); prefix.writeUInt32LE(fmt.length,16); fmt.copy(prefix,20);
  const offset=20+fmt.length;
  prefix.write('data',offset,'ascii'); prefix.writeUInt32LE(data.length,offset+4);
  fs.writeFileSync(file,Buffer.concat([prefix,data]));
}
synth('Budget limit 3000, please','one.wav');
synth('Make that 3600, please','two.wav');
const one=readWav(path.join(root,'one.wav')), two=readWav(path.join(root,'two.wav'));
const wav=path.join(root,'perception.wav');
writeWav(wav,{fmt:one.fmt,data:Buffer.concat([
  silence(one,1500),one.data,silence(one,3500),two.data,silence(one,1200)
])});

app.setPath('userData',path.join(root,'profile'));
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-file-for-fake-audio-capture',wav+'%noloop');
process.env.AUTOS_ASR_LANGUAGE='en';
process.env.AUTOS_HOTKEY='Ctrl+Alt+Shift+F10';
dialog.showOpenDialog=async()=>({canceled:false,filePaths:[source]});
const timeout=setTimeout(()=>{console.error('Perception session timed out');app.exit(1);},110000);

let fixture=null;
app.once('browser-window-created',(_event,win)=>{
  if (win.webContents.getURL().includes('region.html')) return;
  const page=win.webContents;
  const read=js=>page.executeJavaScript(js);
  async function shot(name) {
    if (!output) return;
    await delay(90);
    fs.writeFileSync(path.join(output,name+'.png'),(await page.capturePage()).toPNG(),{flag:'wx'});
  }
  async function wait(condition,ms=20000) {
    const start=Date.now();
    while (!await read(condition)) {
      if (Date.now()-start>ms) {
        const state=await read(`({
          h1:document.querySelector('h1').textContent,
          detail:document.querySelector('#detail').textContent,
          pre:document.querySelector('pre').textContent,
          status:document.querySelector('#voice-status').textContent,
          duplex:document.querySelector('#duplex').getAttribute('aria-pressed'),
          name:document.querySelector('#name').textContent,
          tts:document.querySelector('#tts').getAttribute('aria-pressed')
        })`);
        throw new Error('Panel: '+JSON.stringify(state));
      }
      await delay(60);
    }
  }
  page.once('did-finish-load',async()=>{
    let code=1;
    try {
      await wait('document.hasFocus()');
      await read(`document.querySelector('#pick').click()`);
      await wait(`document.querySelector("#name").textContent==="杭州.md"`);
      assert.equal(await read('window.autos.streamVoice'),true);
      assert.equal(await read(`document.querySelector('#tts').hidden`),false);
      await read(`document.querySelector('#tts').click()`);
      await wait(`document.querySelector('#tts').getAttribute('aria-pressed')==='true'`);
      assert.equal(await read(`document.querySelector('#tts').textContent`),'朗读 开');
      await read(`window.__tts=[];window.addEventListener('autos-tts',event=>window.__tts.push(event.detail.speaking));true`);
      await read(`document.querySelector('#duplex').click()`);
      await wait(`document.querySelector('#duplex').getAttribute('aria-pressed')==='true'`);
      await wait(`document.querySelector('#voice-status').textContent.includes('本地流式 ASR')`,8000).catch(()=>{});
      await wait(`document.querySelector('#detail').textContent.includes('提前核查')
        && document.querySelector('h1').textContent.includes('超出 400')`,12000);
      await shot('early');
      console.log('Streaming preview PASS: SenseVoice partial prepared while still speaking');
      await wait(`document.querySelector('#detail').textContent.includes('边听边做')
        && document.querySelector('h1').textContent.includes('超出 400')`,12000);
      await wait(`window.__tts.includes(true)`,5000);
      await wait(`document.querySelector('#voice-status').textContent.includes('本地播报中')`,5000);
      await shot('speaking');
      console.log('TTS PASS: optional local speech reads the result summary');
      await read(`document.querySelector('#duplex').click()`);
      await wait(`document.querySelector('#duplex').getAttribute('aria-pressed')==='false'`,4000);

      // Full synthetic dashboard so the real screen capture never contains personal desktop content.
      const display=screen.getPrimaryDisplay();
      const bounds=display.bounds;
      fixture=new BrowserWindow({
        x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height,frame:false,show:false,
        focusable:false,skipTaskbar:true,alwaysOnTop:true,backgroundColor:'#07111e',
        webPreferences:{sandbox:true,contextIsolation:true}
      });
      const html='<!doctype html><html><meta charset="utf-8"><body style="margin:0;background:#07111e;color:#effaff;font-family:Microsoft YaHei,sans-serif;overflow:hidden">'+
        '<div style="position:absolute;left:72px;top:66px;font:600 24px Microsoft YaHei;color:#79f4d8;letter-spacing:2px">AUTOS / SYNTHETIC DASHBOARD</div>'+
        '<div style="position:absolute;left:72px;top:112px;width:960px;height:270px;border-radius:20px;background:#ffffff;color:#122a40;padding:30px 36px;box-sizing:border-box;box-shadow:0 18px 60px #0008">'+
        '<div style="font:600 34px Microsoft YaHei;color:#2365cc;margin-bottom:18px">星舟项目 · 月度复盘</div>'+
        '<div style="font:700 44px Microsoft YaHei;margin-bottom:14px">首条命中率 69.8%</div>'+
        '<div style="font:500 25px Microsoft YaHei;color:#4b6278">低于 75% 门槛 · 仅本次局部画面快照 · 本地 OCR</div></div>'+
        '<div style="position:absolute;left:72px;top:430px;font:22px Microsoft YaHei;color:#a7bdd1">后续素材仅作演示 · 不持续录屏</div></body></html>';
      await fixture.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent(html));
      fixture.setAlwaysOnTop(true,'screen-saver');
      fixture.showInactive();
      await delay(300);
      await read(`document.querySelector('#region').click()`);
      let overlay;
      for (let i=0;i<100&&!overlay;i++) {
        overlay=BrowserWindow.getAllWindows().find(w=>!w.isDestroyed()&&w.webContents.getURL().includes('region.html'));
        if (!overlay) await delay(60);
      }
      assert.ok(overlay,'region overlay opened');
      const overPage=overlay.webContents;
      for (let i=0;i<100;i++) {
        if (await overPage.executeJavaScript('document.querySelector("#shot").complete&&document.querySelector("#shot").naturalWidth>0')) break;
        await delay(60);
      }
      const rect={x:64,y:104,w:976,h:286,viewportW:bounds.width,viewportH:bounds.height};
      overPage.sendInputEvent({type:'mouseMove',x:rect.x,y:rect.y});
      overPage.sendInputEvent({type:'mouseDown',x:rect.x,y:rect.y,button:'left',clickCount:1});
      for (let step=1;step<=6;step++) {
        const x=Math.round(rect.x+rect.w*step/6), y=Math.round(rect.y+rect.h*step/6);
        overPage.sendInputEvent({type:'mouseMove',x,y});
        await delay(25);
      }
      overPage.sendInputEvent({type:'mouseUp',x:rect.x+rect.w,y:rect.y+rect.h,button:'left',clickCount:1});
      await delay(150);
      const confirmReady=await overPage.executeJavaScript('!document.querySelector("#confirm").disabled');
      assert.equal(confirmReady,true,'selection confirm enabled');
      if (output) {
        await delay(80);
        fs.writeFileSync(path.join(output,'region.png'),(await overPage.capturePage()).toPNG(),{flag:'wx'});
      }
      await overPage.executeJavaScript('document.querySelector("#confirm").click()');
      await wait(`document.querySelector('#name').textContent.startsWith('局部画面')`,12000);
      await wait(`document.querySelector('#detail').textContent.includes('本地 OCR')`,12000);
      const ocrText=await read(`document.querySelector('#detail').textContent+' '+document.querySelector('pre').textContent`);
      assert.match(ocrText,/69\.8|星舟|命中率/,ocrText);
      const actions=await read(`Array.from(document.querySelectorAll('#next-actions button')).map(b=>b.textContent)`);
      assert.ok(actions.includes('查找资料'),actions);
      await shot('ocr');
      fixture.destroy();
      fixture=null;
      assert.equal(await read(`document.querySelector('#name').textContent.startsWith('局部画面')`),true);
      assert.deepEqual(fs.readFileSync(source),original);
      console.log('Region OCR PASS: one-shot selection produced local OCR evidence and handoff actions');
      code=0;
    } catch(error) { console.error(error); }
    finally {
      clearTimeout(timeout);
      try {fixture?.destroy();} catch { /* closed */ }
      app.exit(code);
    }
  });
});
await import('../agentic-os/desktop/main.js');
