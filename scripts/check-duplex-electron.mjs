// Windows smoke test for explicit duplex voice: real Electron panel + local Whisper + synthetic microphone.
import {app,dialog} from 'electron';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

if (!process.argv.includes('--interim')) process.argv.push('--interim');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'autos-duplex-'));
const output=process.env.AUTOS_DUPLEX_SHOTS;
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
  assert.equal(buffer.toString('ascii',0,4),'RIFF');
  let offset=12, fmt, data;
  while (offset+8<=buffer.length) {
    const id=buffer.toString('ascii',offset,offset+4);
    const size=buffer.readUInt32LE(offset+4);
    const body=buffer.subarray(offset+8,offset+8+size);
    if (id==='fmt ') fmt=body;
    if (id==='data') data=body;
    offset+=8+size+(size%2);
  }
  assert.ok(fmt&&data,'valid wav');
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
const wav=path.join(root,'duplex.wav');
writeWav(wav,{fmt:one.fmt,data:Buffer.concat([
  silence(one,1500),one.data,silence(one,3500),two.data,silence(one,1200)
])});

app.setPath('userData',path.join(root,'profile'));
app.commandLine.appendSwitch('use-fake-device-for-media-stream');
app.commandLine.appendSwitch('use-file-for-fake-audio-capture',wav+'%noloop');
process.env.AUTOS_ASR_LANGUAGE='en';
process.env.AUTOS_HOTKEY='Ctrl+Alt+Shift+F10';
dialog.showOpenDialog=async()=>({canceled:false,filePaths:[source]});
const timeout=setTimeout(()=>{console.error('Duplex session timed out');app.exit(1);},90000);
app.once('browser-window-created',(_event,win)=>{
  const page=win.webContents;
  const read=js=>page.executeJavaScript(js);
  async function shot(name) {
    if (!output) return;
    await delay(85);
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
          name:document.querySelector('#name').textContent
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
      assert.equal(await read(`document.querySelector('#duplex').hidden`),false);
      await read(`document.querySelector('#duplex').click()`);
      await wait(`document.querySelector('#duplex').getAttribute('aria-pressed')==='true'`);
      await wait(`document.querySelector('#detail').textContent.includes('正在倾听')`,3000).catch(()=>{});
      await shot('listening');
      // First utterance: a reviewed partial preview runs while the synthetic speaker is still talking.
      await wait(`document.querySelector('#detail').textContent.includes('提前核查')
        && document.querySelector('h1').textContent.includes('超出 400')
        && document.querySelector('#voice-status').textContent.includes('仍在倾听')`,15000);
      assert.equal(await read(`document.querySelector('#duplex').getAttribute('aria-pressed')`),'true');
      await shot('early');
      console.log('Duplex early preview PASS: read-only budget check rendered while still listening');
      // Final utterance commits the same action and updates recent context.
      await wait(`document.querySelector('#detail').textContent.includes('边听边做')
        && document.querySelector('h1').textContent.includes('超出 400')`,15000);
      await shot('final');
      // Second utterance without pressing the microphone again: a correction within the 15 s window.
      await wait(`document.querySelector('#detail').textContent.includes('边听边做')
        && document.querySelector('h1').textContent.includes('剩余 200')`,20000);
      await shot('corrected');
      console.log('Duplex follow-up PASS: second utterance corrected the first without another keypress');
      assert.equal(await read(`document.querySelector('#voice-status').textContent.includes('已识别')`),true);
      await read(`window.dispatchEvent(new Event('blur'))`);
      await wait(`document.querySelector('#duplex').getAttribute('aria-pressed')==='false'`,4000);
      assert.equal(await read(`document.querySelector('#voice-status').hidden`),true);
      await read(`window.dispatchEvent(new Event('focus'))`);
      await shot('stopped');
      assert.equal(await read(`document.querySelector('#name').textContent`),'杭州.md');
      assert.deepEqual(fs.readFileSync(source),original);
      console.log('Duplex stop PASS: blur stops the microphone and keeps the source snapshot read-only');
      code=0;
    } catch(error) { console.error(error); }
    finally {
      clearTimeout(timeout);
      app.exit(code);
    }
  });
});
await import('../agentic-os/desktop/main.js');
