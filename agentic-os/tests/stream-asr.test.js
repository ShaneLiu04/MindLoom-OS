import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {streamReady,StreamAsr} from '../desktop/stream-asr.js';

test('streamReady checks explicit local model files and falls back to whisper',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'autos-stream-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const python=path.join(root,'python.exe'); fs.writeFileSync(python,'');
  const asrDir=path.join(root,'asr'); fs.mkdirSync(asrDir);
  const senseDir=path.join(root,'sense'); fs.mkdirSync(senseDir);
  assert.equal(streamReady({python,asrDir,sensevoiceDir:senseDir}),false);
  for (const name of ['model.bin','tokenizer.json','config.json']) fs.writeFileSync(path.join(asrDir,name),'x');
  assert.equal(streamReady({python,asrDir,sensevoiceDir:senseDir}),true);
  fs.mkdirSync(senseDir,{recursive:true});
  for (const name of ['model.int8.onnx','tokens.txt']) fs.writeFileSync(path.join(senseDir,name),'x');
  assert.equal(streamReady({python,asrDir,sensevoiceDir:senseDir}),true);
  assert.equal(streamReady({python:path.join(root,'missing.exe'),asrDir,sensevoiceDir:senseDir}),false);
});

test('unavailable stream worker reports error and rejects pending work cleanly',async t=>{
  const worker=new StreamAsr({python:process.execPath,asrDir:'missing',sensevoiceDir:'missing'});
  t.after(()=>worker.close());
  await assert.rejects(worker.ensureReady(),/模型不可用|已退出/);
  assert.equal(worker.ready,false);
  assert.equal(worker.audio('x',new Uint8Array(2)),false);
  await assert.rejects(worker.finish('x'),/未就绪/);
  assert.equal(await worker.preview('x'),'');
});
