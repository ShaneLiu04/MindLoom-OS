import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const python=process.env.AUTOS_PYTHON || path.join(root,'..','.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const model=process.env.AUTOS_ASR_DIR || path.join(root,'build/media/asr');
const validClip=bytes=>bytes instanceof Uint8Array && bytes.length<=1048576 &&
  [26,69,223,163].every((b,i)=>bytes[i]===b);
export function voiceReady() {
  return existsSync(python) && ['model.bin','config.json','tokenizer.json','vocabulary.txt'].every(f=>existsSync(path.join(model,f)));
}

function recognize(bytes,signal) {
  return new Promise((resolve,reject)=>{
    const fail=error=>{
      if (signal.aborted) return reject(new Error('已取消本地转写'));
      if (error?.killed) return reject(new Error('本地转写超时，请稍后重试'));
      if (process.argv.includes('--trace-actions')) console.warn('AUTOS:asr-exit',error?.code,error?.signal);
      reject(new Error('本地转写失败，请检查语音依赖与模型'));
    };
    const child=execFile(python,['-B',path.join(root,'media/dictate.py'),model],{
      signal,timeout:30000,windowsHide:true,maxBuffer:65536,
      env:{...process.env,HF_HUB_OFFLINE:'1',TRANSFORMERS_OFFLINE:'1',
        OPENBLAS_NUM_THREADS:'1',MKL_NUM_THREADS:'1',OMP_NUM_THREADS:'1'}
    },(error,stdout)=>{
      if (error) return fail(error);
      try { resolve(JSON.parse(stdout)); } catch { fail(); }
    });
    child.stdin?.on('error',fail);
    child.stdin?.end(bytes);
  });
}

export class VoiceSession {
  #turn;
  #clock;
  #recognize;
  #stream;
  constructor({clock=()=>performance.now(),recognize:run=recognize,stream}={}) {
    this.#clock=clock;
    this.#recognize=run;
    this.#stream=stream||null;
  }
  begin(duplex=false) {
    this.cancel();
    this.#turn={id:randomUUID(),start:this.#clock(),controller:new AbortController(),phase:'request',duplex:duplex===true};
    if (this.#turn.duplex && this.#stream) this.#stream.begin(this.#turn.id);
    return this.#turn.id;
  }
  permit(types) {
    const turn=this.#turn;
    if (turn?.phase!=='request' || this.#clock()-turn.start>5000 ||
        types?.length!==1 || types[0]!=='audio') return false;
    turn.phase='recording';
    if (turn.duplex) turn.utteranceAt=this.#clock();
    return true;
  }
  cancel() {
    const turn=this.#turn;
    turn?.preview?.abort();
    turn?.controller.abort();
    if (turn?.duplex && this.#stream) this.#stream.cancel(turn.id);
    this.#turn=null;
  }
  #duplexTurn(id) {
    const turn=this.#turn;
    if (!turn || id!==turn.id || turn.phase!=='recording' || !turn.duplex) throw new Error('录音已失效');
    return turn;
  }
  // Streaming PCM path for an explicit duplex session: the worker stays warm and receives
  // bounded 16 kHz mono Int16 chunks; preview/finish are ordered after queued audio.
  streamAudio(id,bytes) {
    const turn=this.#duplexTurn(id);
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length>65536 || bytes.length%2)
      throw new Error('音频片段无效');
    if (!this.#stream) throw new Error('流式语音服务不可用');
    if (this.#clock()-turn.start>75000) throw new Error('录音无效或已超时');
    if ((turn.audioBytes??0)+bytes.length>512000) throw new Error('录音过长，请使用简短指令');
    turn.audioBytes=(turn.audioBytes??0)+bytes.length;
    if (!this.#stream.audio(id,bytes)) throw new Error('流式语音服务不可用');
    return true;
  }
  async streamPreview(id) {
    const turn=this.#duplexTurn(id);
    if (!this.#stream) return '';
    if (this.#clock()-turn.start>75000) return '';
    try {
      const text=await this.#stream.preview(id);
      if (this.#turn!==turn || turn.phase!=='recording') return '';
      return String(text||'').trim().slice(0,128);
    } catch { return ''; }
  }
  async streamFinish(id) {
    const turn=this.#duplexTurn(id);
    if (!this.#stream) throw new Error('流式语音服务不可用');
    if (this.#clock()-turn.start>75000) throw new Error('录音无效或已超时');
    try {
      const text=(await this.#stream.finish(id)||'').trim();
      if (this.#turn!==turn || turn.phase!=='recording') throw new Error('录音已失效');
      if (!text) throw new Error('未识别到语音，请重试');
      if (text.length>128) throw new Error('语音过长，请使用简短指令');
      return text;
    } finally {
      if (this.#turn===turn) {
        turn.audioBytes=0;
        turn.last=undefined;
        turn.utteranceAt=this.#clock();
      }
    }
  }
  async preview(id,bytes) {
    const turn=this.#turn;
    if (!turn || id!==turn.id || turn.phase!=='recording' || turn.preview || !validClip(bytes)) return '';
    const now=this.#clock();
    if (turn.duplex) {
      if (now-turn.start>75000 || now-(turn.last??turn.utteranceAt??turn.start)<600) return '';
    } else if (now-turn.start>20000 || now-(turn.last??turn.start)<2000) return '';
    turn.last=now;
    const preview=turn.preview=new AbortController();
    try {
      const text=await this.#recognize(bytes,preview.signal);
      return !preview.signal.aborted && this.#turn===turn && turn.phase==='recording'?text.trim().slice(0,128):'';
    } catch {
      // An incomplete WebM prefix can be undecodable. Always allow final recognition.
      return '';
    } finally {turn.preview=null;}
  }
  async finish(id,bytes) {
    const turn=this.#turn;
    if (!turn || id!==turn.id || turn.phase!=='recording') throw new Error('录音已失效');
    turn.phase='transcribing';
    turn.preview?.abort();
    try {
      if (this.#clock()-turn.start>22000 || !validClip(bytes)) throw new Error('录音无效或已超时');
      const {signal}=turn.controller;
      const text=(await this.#recognize(bytes,signal)).trim();
      signal.throwIfAborted();
      if (!text) throw new Error('未识别到语音，请重试');
      if (text.length>128) throw new Error('语音过长，请使用简短指令');
      return text;
    } finally {
      if (turn===this.#turn) this.#turn=null;
    }
  }
  // One utterance inside an explicit duplex session: the microphone and turn stay open.
  async finishUtterance(id,bytes) {
    const turn=this.#turn;
    if (!turn || id!==turn.id || turn.phase!=='recording' || !turn.duplex) throw new Error('录音已失效');
    turn.preview?.abort();
    try {
      if (this.#clock()-turn.start>75000 || !validClip(bytes)) throw new Error('录音无效或已超时');
      const {signal}=turn.controller;
      const text=(await this.#recognize(bytes,signal)).trim();
      signal.throwIfAborted();
      if (!text) throw new Error('未识别到语音，请重试');
      if (text.length>128) throw new Error('语音过长，请使用简短指令');
      return text;
    } finally {
      if (turn===this.#turn) {
        turn.preview=null;
        turn.last=undefined;
        turn.utteranceAt=this.#clock();
      }
    }
  }
}
