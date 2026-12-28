import test from 'node:test';
import assert from 'node:assert/strict';
import {VoiceSession} from '../desktop/voice.js';
import {DesktopContext} from '../desktop/context.js';
import {fileURLToPath} from 'node:url';

test('reviewed dictation handles articles and sentence endings without rewriting search literals',async()=>{
  const ctx=new DesktopContext();
  ctx.select(fileURLToPath(new URL('../../docs/metrics-example.md',import.meta.url)));
  assert.equal((await ctx.run('Open the current file.')).capability,'file.open');
  assert.equal((await ctx.run('对比指标。')).surface.rows.length,4);
  assert.equal((await ctx.run('只看退化项！')).surface.rows.length,2);
  assert.match((await ctx.run('find 225.')).summary,/225\.$/);
  await assert.rejects(ctx.run('Open the current file. Upload it.'),/不支持/);
});

const clip=new Uint8Array([26,69,223,163,0]);
test('partial dictation cannot dispatch, overlap, outlive the final result or survive cancellation',async()=>{
  let now=0;
  const first=Promise.withResolvers();
  let calls=0;
  const session=new VoiceSession({clock:()=>now,recognize:async()=>++calls===1?first.promise:'最终指令'});
  const id=session.begin();
  session.permit(['audio']);
  now=2500;
  const preview=session.preview(id,clip);
  assert.equal(await session.preview(id,clip),'');
  assert.equal(await session.finish(id,clip),'最终指令');
  first.resolve('失效预览');
  assert.equal(await preview,'');
  assert.equal(await session.preview(id,clip),'');
  const second=session.begin();
  session.permit(['audio']);
  now+=3000;
  assert.equal(await session.preview(second,clip),'最终指令');
  assert.equal(await session.preview(second,clip),'');
  session.cancel();
  await assert.rejects(session.finish(second,clip));
});
test('microphone requires a short-lived explicit request; no video or reuse',()=>{
  let now=0;
  const session=new VoiceSession({clock:()=>now});
  assert.equal(session.permit(['audio']),false);
  session.begin();
  assert.equal(session.permit(['audio','video']),false);
  assert.equal(session.permit(['audio']),true);
  assert.equal(session.permit(['audio']),false);
  session.begin();
  now=6000;
  assert.equal(session.permit(['audio']),false);
});

test('only bounded webm bytes for this recording can reach the recognizer once',async()=>{
  let calls=0;
  const session=new VoiceSession({recognize:async()=>{calls++;return '  对比指标。 ';}});
  const start=()=>{const id=session.begin();session.permit(['audio']);return id;};
  const first=start(),second=start();
  await assert.rejects(session.finish(first,clip));
  assert.equal(await session.finish(second,clip),'对比指标。');
  await assert.rejects(session.finish(second,clip));
  for(const data of ['file.wav',new Uint8Array(5),new Uint8Array(1048577)]) {
    await assert.rejects(session.finish(start(),data));
  }
  assert.equal(calls,1);
});

test('duplex session keeps one open turn across utterances with per-utterance partial throttling',async()=>{
  let now=0, calls=0;
  const outputs=['预览一','第一句','预览二','第二句'];
  const session=new VoiceSession({clock:()=>now,recognize:async()=>outputs[calls++]});
  const id=session.begin(true);
  assert.equal(session.permit(['audio']),true);
  now=1100;
  assert.equal(await session.preview(id,clip),'预览一');
  assert.equal(await session.preview(id,clip),'');
  now=2100;
  assert.equal(await session.finishUtterance(id,clip),'第一句');
  now=2400;
  assert.equal(await session.preview(id,clip),'');
  now=3100;
  assert.equal(await session.preview(id,clip),'预览二');
  now=4000;
  assert.equal(await session.finishUtterance(id,clip),'第二句');
  now=80000;
  assert.equal(await session.preview(id,clip),'');
  await assert.rejects(session.finishUtterance(id,clip),/无效或已超时/);
  session.cancel();
  await assert.rejects(session.finishUtterance(id,clip),/录音已失效/);
  const plain=session.begin();
  session.permit(['audio']);
  await assert.rejects(session.finishUtterance(plain,clip),/录音已失效/);
  assert.equal(calls,4);
});

test('streaming duplex turns validate PCM chunks, delegate previews and keep stale turns out',async()=>{
  let now=0, calls=[];
  const stream={
    begin:id=>calls.push(['begin',id]),
    cancel:id=>calls.push(['cancel',id]),
    audio:(id,bytes)=>calls.push(['audio',id,bytes.length]),
    preview:async()=> '预览文本',
    finish:async()=> '最终指令'
  };
  const session=new VoiceSession({clock:()=>now,stream});
  const id=session.begin(true);
  assert.deepEqual(calls[0],['begin',id]);
  assert.equal(session.permit(['audio']),true);
  assert.equal(session.streamAudio(id,new Uint8Array(4)),true);
  assert.equal(calls[1][0],'audio');
  assert.throws(()=>session.streamAudio(id,new Uint8Array(3)),/音频片段无效/);
  assert.throws(()=>session.streamAudio(id,new Uint8Array(65538)),/音频片段无效/);
  for (let i=0;i<7;i++) session.streamAudio(id,new Uint8Array(65536));
  assert.throws(()=>session.streamAudio(id,new Uint8Array(65536)),/录音过长/);
  now=1000;
  assert.equal(await session.streamPreview(id),'预览文本');
  assert.equal(await session.streamFinish(id),'最终指令');
  session.cancel();
  assert.equal(calls.some(([type])=>type==='cancel'),true);
  assert.throws(()=>session.streamAudio(id,new Uint8Array(4)),/录音已失效/);
  const empty=new VoiceSession({stream:{...stream,finish:async()=>'',preview:async()=>''}});
  const turn=empty.begin(true);
  empty.permit(['audio']);
  assert.equal(await empty.streamPreview(turn),'');
  await assert.rejects(empty.streamFinish(turn),/未识别到语音/);
  const long=new VoiceSession({stream:{...stream,finish:async()=>'x'.repeat(129)}});
  const longId=long.begin(true);
  long.permit(['audio']);
  await assert.rejects(long.streamFinish(longId),/语音过长/);
});

test('cancel or replace suppresses stale transcripts, silence and oversized commands',async()=>{
  let resolve,signal;
  const session=new VoiceSession({recognize:(_,s)=>{signal=s;return new Promise(r=>{resolve=r;});}});
  for(const action of ['cancel','begin']) {
    const id=session.begin();
    session.permit(['audio']);
    const pending=session.finish(id,clip);
    session[action]();
    assert.equal(signal.aborted,true);
    resolve('打开文件');
    await assert.rejects(pending);
  }
  for(const text of ['','x'.repeat(129)]) {
    const id=session.begin();
    session.permit(['audio']);
    const pending=session.finish(id,clip);
    resolve(text);
    await assert.rejects(pending);
  }
});
