import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const defaults={
  python:process.env.AUTOS_PYTHON || path.join(root,'..','.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python'),
  asrDir:process.env.AUTOS_ASR_DIR || path.join(root,'build/media/asr'),
  sensevoiceDir:process.env.AUTOS_SENSEVOICE_DIR || path.join(root,'build/media/sensevoice')
};

export function streamReady(options={}) {
  const {python,asrDir,sensevoiceDir}={...defaults,...options};
  if (!existsSync(python)) return false;
  const sense=['model.int8.onnx','tokens.txt'].every(name=>existsSync(path.join(sensevoiceDir,name)));
  const whisper=['model.bin','tokenizer.json','config.json'].every(name=>existsSync(path.join(asrDir,name)));
  return sense||whisper;
}

// Keeps one local Python process warm across duplex sessions and utterances.
export class StreamAsr {
  #python;
  #asrDir;
  #sensevoiceDir;
  #child=null;
  #ready=null;
  #starting=null;
  #pending=new Map();
  #nextRequest=0;
  #stderr='';
  engine=null;

  constructor(options={}) {
    const merged={...defaults,...options};
    this.#python=merged.python;
    this.#asrDir=merged.asrDir;
    this.#sensevoiceDir=merged.sensevoiceDir;
  }

  get ready() {return !!this.#ready;}

  ensureReady() {
    if (this.#ready && this.#child) return Promise.resolve(this.#ready);
    if (this.#starting) return this.#starting;
    this.#starting=new Promise((resolve,reject)=>{
      let settled=false;
      const child=spawn(this.#python,['-B',path.join(root,'media/stream_asr.py'),this.#asrDir,this.#sensevoiceDir],{
        windowsHide:true,stdio:['pipe','pipe','pipe'],
        env:{...process.env,HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',
          OPENBLAS_NUM_THREADS:'1',MKL_NUM_THREADS:'1',OMP_NUM_THREADS:'1'}
      });
      this.#child=child;
      this.#stderr='';
      let buffer='';
      const timer=setTimeout(()=>fail(new Error('本地语音模型启动超时')),20000);
      const fail=error=>{
        if (settled) return;
        settled=true;
        clearTimeout(timer);
        this.#starting=null;
        this.#child=null;
        this.#ready=null;
        try {child.kill();} catch { /* already gone */ }
        this.#rejectPending(error);
        reject(error);
      };
      child.once('error',()=>fail(new Error('无法启动本地语音服务')));
      child.once('exit',()=>{
        if (this.#child!==child) return;
        this.#child=null;
        this.#ready=null;
        this.#starting=null;
        const error=new Error('本地语音服务已退出');
        const early=!settled;
        if (early) {settled=true;clearTimeout(timer);}
        this.#rejectPending(error);
        if (early) reject(error);
      });
      child.stderr?.on('data',chunk=>{this.#stderr=(this.#stderr+chunk.toString('utf8')).slice(-2000);});
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data',chunk=>{
        buffer+=chunk;
        while (buffer.includes('\n')) {
          const index=buffer.indexOf('\n');
          const line=buffer.slice(0,index).trim();
          buffer=buffer.slice(index+1);
          if (!line) continue;
          let message;
          try {message=JSON.parse(line);} catch {continue;}
          if (message.type==='ready') {
            if (settled) continue;
            settled=true;
            clearTimeout(timer);
            this.#ready={engine:message.engine,language:message.language,loadMs:message.loadMs};
            this.engine=message.engine;
            this.#starting=null;
            resolve(this.#ready);
          } else if (message.type==='error') {
            fail(new Error(message.error||'本地语音模型不可用'));
          } else {
            this.#resolveMessage(message);
          }
        }
      });
    });
    return this.#starting;
  }

  #rejectPending(error) {
    for (const [request,pending] of this.#pending) {
      clearTimeout(pending.timer);
      if (pending.type==='preview') pending.resolve('');
      else pending.reject(error);
    }
    this.#pending.clear();
  }

  #resolveMessage(message) {
    const pending=this.#pending.get(message.req);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.#pending.delete(message.req);
    if (message.error) {
      if (pending.type==='preview') pending.resolve('');
      else pending.reject(new Error(message.error));
    } else pending.resolve(String(message.text||''));
  }

  #send(payload) {
    const child=this.#child;
    if (!child || !child.stdin || child.stdin.destroyed) return false;
    child.stdin.write(JSON.stringify(payload)+'\n');
    return true;
  }

  #request(type,id,timeoutMs) {
    const req=++this.#nextRequest;
    return new Promise((resolve,reject)=>{
      if (!this.#send({type,id,req})) return reject(new Error('本地语音服务未就绪'));
      const timer=setTimeout(()=>{
        this.#pending.delete(req);
        if (type==='preview') resolve('');
        else reject(new Error('本地转写超时'));
      },timeoutMs);
      this.#pending.set(req,{resolve,reject,timer,type,id});
    });
  }

  begin(id) {
    this.#send({type:'begin',id});
  }

  // Names already in the workspace correct same-sounding words. They never leave this machine.
  vocabulary(terms) {
    this.#send({type:'vocabulary',terms:terms.filter(t=>/^[\p{sc=Han}]{2,12}$/u.test(t)).slice(0,60)});
  }

  audio(id,bytes) {
    if (!(bytes instanceof Uint8Array) || !bytes.length) return false;
    return this.#send({type:'audio',id,pcm:Buffer.from(bytes).toString('base64')});
  }

  preview(id) {
    return this.#request('preview',id,2500).catch(()=> '');
  }

  finish(id) {
    return this.#request('finish',id,12000);
  }

  cancel(id) {
    this.#send({type:'cancel',id});
    for (const [req,pending] of this.#pending) {
      if (pending.id!==id) continue;
      clearTimeout(pending.timer);
      this.#pending.delete(req);
      if (pending.type==='preview') pending.resolve('');
      else pending.reject(new Error('录音已取消'));
    }
  }

  close() {
    const child=this.#child;
    this.#child=null;
    this.#ready=null;
    this.#starting=null;
    if (child) {
      try {child.stdin?.end(); child.kill();} catch { /* already gone */ }
    }
    this.#rejectPending(new Error('本地语音服务已关闭'));
  }
}
