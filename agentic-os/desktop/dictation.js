// Dictation only: no dispatch, no clipboard and no file or workspace access.
function attachDictation(api,field,hooks={}) {
  const mic=document.querySelector('#mic');
  const duplexBtn=document.querySelector('#duplex');
  const status=document.querySelector('#voice-status');
  if (!api.beginVoice) {
    mic.hidden=true;
    if (duplexBtn) duplexBtn.hidden=true;
    return ()=>{};
  }
  const streamMode=!!(api.streamVoice&&api.streamAudio&&api.streamPreview&&api.streamFinish);
  const duplexSupported=!!api.beginVoice&&(streamMode||!!(api.finishUtterance&&api.previewVoice));
  if (duplexBtn) duplexBtn.hidden=!duplexSupported&&!api.capsule;
  if (duplexBtn&&api.capsule) duplexBtn.textContent='对话 F9';
  let active, session, duplexEpoch=0, ttsSpeaking=false;
  window.addEventListener('autos-tts',event=>{ttsSpeaking=!!event.detail?.speaking;});

  function message(text='') {
    status.textContent=text;
    status.hidden=!text;
  }

  // ---- push-to-talk: unchanged single-turn semantics (F8 / hold the button) ----
  function stop(turn) {
    clearTimeout(turn.timer);
    cancelAnimationFrame(turn.animation);
    turn.audio?.close().catch(()=>{});
    mic.style.removeProperty('--volume');
    if (turn.recorder?.state==='recording') turn.recorder.stop();
    turn.stream?.getTracks().forEach(track=>track.stop());
    mic.setAttribute('aria-pressed','false');
    mic.textContent='按住说话 F8';
  }
  function cancelTalk(reason='') {
    const turn=active;
    active=null;
    if (turn) {
      stop(turn);
      api.cancelVoice();
    }
    message(reason);
  }
  function cancel(reason='') {
    cancelTalk(reason);
    if (session) stopDuplex(reason);
  }
  function meter(turn) {
    try {
      const audio=turn.audio=new AudioContext();
      const analyser=audio.createAnalyser();
      analyser.fftSize=256;
      audio.createMediaStreamSource(turn.stream).connect(analyser);
      const samples=new Float32Array(256);
      const draw=()=>{
        if (active!==turn || turn.released) return;
        analyser.getFloatTimeDomainData(samples);
        const rms=Math.sqrt(samples.reduce((total,x)=>total+x*x,0)/samples.length);
        mic.style.setProperty('--volume',`${Math.min(100,Math.round(700*rms))}%`);
        turn.animation=requestAnimationFrame(draw);
      };
      draw();
    } catch { /* Recording does not depend on the level meter. */ }
  }
  async function partial(turn) {
    if (turn.busy || turn.released || !api.previewVoice || performance.now()-turn.started<2100) return;
    turn.busy=true;
    try {
      const bytes=new Uint8Array(await new Blob(turn.parts).arrayBuffer());
      if (active!==turn || turn.released) return;
      const result=await api.previewVoice(turn.id,bytes);
      if (result.value && active===turn && !turn.released)
        message(`听写预览 · ${result.value}　/　仍在录音`);
    } finally {turn.busy=false;}
  }
  async function transcribe(turn) {
    if (active!==turn || !turn.released) return;
    try {
      const bytes=new Uint8Array(await new Blob(turn.parts).arrayBuffer());
      if (active!==turn) return;
      const {value,error}=await api.finishVoice(turn.id,bytes);
      if (active!==turn) return;
      if (error) return cancelTalk(error);
      active=null;
      field.value=value;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      field.focus();
      field.select();
      message('转写完成 · 请核对或修改后按回车执行');
    } catch {
      if (active===turn) cancelTalk('本地转写失败，请重试');
    }
  }
  function release(key) {
    const turn=active;
    if (!turn || turn.key!==key || turn.released) return;
    if (!turn.recorder || performance.now()-turn.started<250) return cancelTalk('请等待录音开始，再按住说话');
    turn.released=true;
    message('本地转写中 · 输入新内容即可取消');
    stop(turn);
  }
  async function begin(key) {
    if (active && !active.released) return;
    cancelTalk();
    const turn=active={key,parts:[]};
    message('正在准备麦克风…');
    turn.timer=setTimeout(()=>{if (active===turn) cancelTalk('麦克风启动超时');},5000);
    try {
      const {value,error}=await api.beginVoice();
      if (active!==turn) return;
      if (error) return cancelTalk(error);
      turn.id=value;
      const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if (active!==turn) return stream.getTracks().forEach(track=>track.stop());
      turn.stream=stream;
      const recorder=turn.recorder=new MediaRecorder(stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:32000});
      recorder.ondataavailable=e=>{
        if (active===turn) {
          turn.parts.push(e.data);
          void partial(turn).catch(()=>{});
        }
      };
      recorder.onstop=()=>transcribe(turn);
      recorder.onerror=()=>{if (active===turn) cancelTalk('录音失败');};
      stream.getAudioTracks()[0].onended=()=>{if (active===turn && !turn.released) cancelTalk('麦克风已断开');};
      if (api.previewVoice) recorder.start(800);
      else recorder.start();
      turn.started=performance.now();
      meter(turn);
      clearTimeout(turn.timer);
      turn.timer=setTimeout(()=>release(key),15000);
      mic.setAttribute('aria-pressed','true');
      mic.textContent='松开转写';
      message('正在录音 · 最长 15 秒 · 仅本地处理');
    } catch {
      if (active===turn) cancelTalk('无法录音，请检查麦克风和系统权限');
    }
  }

  // ---- explicit duplex session: continuous mic, VAD turns, partial read-only previews ----
  function stopDuplex(reason='') {
    duplexEpoch++;
    const current=session;
    session=null;
    if (!current) return;
    clearInterval(current.monitor);
    clearTimeout(current.maxTimer);
    if (current.utterance) current.utterance.cancelled=true;
    if (current.recorder) {
      const entry=current.recorder;
      current.recorder=null;
      entry.recorder.onstop=()=>{};
      try {if (entry.recorder.state==='recording') entry.recorder.stop();} catch { /* already closed */ }
    }
    try {current.processor?.disconnect();} catch { /* audio graph already closed */ }
    current.processor=null;
    current.audio?.close().catch(()=>{});
    current.stream?.getTracks().forEach(track=>track.stop());
    if (duplexBtn) duplexBtn.setAttribute('aria-pressed','false');
    api.cancelVoice();
    message(reason);
  }
  function downsample16k(input,rate) {
    if (rate===16000) {
      const out=new Int16Array(input.length);
      for (let i=0;i<input.length;i++) {
        const s=Math.max(-1,Math.min(1,input[i]));
        out[i]=s<0?s*0x8000:s*0x7FFF;
      }
      return out;
    }
    const ratio=rate/16000;
    const length=Math.max(1,Math.floor(input.length/ratio));
    const out=new Int16Array(length);
    for (let i=0;i<length;i++) {
      const start=Math.floor(i*ratio);
      const end=Math.max(start+1,Math.min(input.length,Math.floor((i+1)*ratio)));
      let sum=0;
      for (let j=start;j<end;j++) sum+=input[j];
      const s=Math.max(-1,Math.min(1,sum/(end-start)));
      out[i]=s<0?s*0x8000:s*0x7FFF;
    }
    return out;
  }
  function sendPcm(utterance,pcm) {
    if (!session||!utterance||utterance.stopping||utterance.cancelled) return;
    if (utterance.queuedBytes>=480000) return;
    const limit=Math.min(pcm.byteLength,480000-utterance.queuedBytes);
    const bytes=new Uint8Array(pcm.buffer,pcm.byteOffset,limit-(limit%2));
    if (!bytes.length) return;
    utterance.queuedBytes+=bytes.length;
    utterance.audioTail=utterance.audioTail.then(()=>api.streamAudio(session.id,bytes)).catch(()=>{});
  }
  function attachPcmTap(source,audio) {
    const processor=audio.createScriptProcessor(2048,1,1);
    session.processor=processor;
    processor.onaudioprocess=event=>{
      const current=session;
      if (!current||ttsSpeaking) return;
      const output=event.outputBuffer.getChannelData(0);
      output.fill(0);
      const input=event.inputBuffer.getChannelData(0);
      const pcm=downsample16k(input,audio.sampleRate);
      if (!current.utterance) {
        current.preRoll.push(pcm);
        current.preRollSamples+=pcm.length;
        while (current.preRollSamples>6400&&current.preRoll.length>1) {
          current.preRollSamples-=current.preRoll.shift().length;
        }
        return;
      }
      const utterance=current.utterance;
      if (utterance.mode!=='pcm'||utterance.stopping||utterance.seq!==current.seq) return;
      sendPcm(utterance,pcm);
    };
    source.connect(processor);
    processor.connect(audio.destination);
  }
  function startPcmUtterance() {
    if (!session||session.utterance) return;
    const utterance={seq:++session.seq,mode:'pcm',started:performance.now(),stopping:false,
      finishing:false,cancelled:false,previewPending:false,lastPreviewAt:0,silence:0,
      audioTail:Promise.resolve(),queuedBytes:0};
    session.utterance=utterance;
    for (const chunk of session.preRoll) sendPcm(utterance,chunk);
    session.preRoll=[];
    session.preRollSamples=0;
    hooks.onSpeechStart?.(utterance.seq);
    message('正在倾听 · 本地流式 ASR · 只提前核查已授权资料');
  }
  async function previewPcmUtterance(utterance) {
    if (!session||session.utterance!==utterance||utterance.stopping||utterance.previewPending) return;
    const now=performance.now();
    if (now-utterance.started<250||now-(utterance.lastPreviewAt||utterance.started)<250) return;
    utterance.previewPending=true;
    utterance.lastPreviewAt=now;
    try {
      await utterance.audioTail;
      if (!session||session.utterance!==utterance||utterance.stopping||session.seq!==utterance.seq) return;
      const result=await api.streamPreview(session.id);
      if (!session||session.utterance!==utterance||utterance.stopping||session.seq!==utterance.seq) return;
      const text=result?.value?.toString().trim();
      if (text) {
        message(`提前识别 · ${text}　/　仍在倾听`);
        hooks.onPartial?.(text,utterance.seq);
      }
    } catch { /* a partial can be temporarily empty */ }
    finally {utterance.previewPending=false;}
  }
  async function finalizePcmUtterance(utterance) {
    if (!session||session.utterance!==utterance||utterance.cancelled||utterance.finishing) return;
    utterance.finishing=true;
    message('本地转写中…');
    try {
      await utterance.audioTail;
      if (!session||session.utterance!==utterance||utterance.cancelled) return;
      const {value:text,error}=await api.streamFinish(session.id);
      if (!session||session.utterance!==utterance) return;
      session.utterance=null;
      if (error) {
        if (/录音已取消|录音已失效/.test(error)) return stopDuplex(error);
        message(/未识别到语音|无效/.test(error)?'继续倾听中…':error);
        return;
      }
      if (!text) { message('继续倾听中…'); return; }
      field.value=text;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      hooks.onFinal?.(text,utterance.seq);
      if (session) message('已识别 · 继续说话；按回车确认，或 F9 停止');
    } catch {
      if (session&&session.utterance===utterance) {
        session.utterance=null;
        message('本地转写失败，请重试');
      }
    }
  }
  // A recorder is armed while idle so speech onset is never clipped by encoder startup.
  function armDuplexRecorder() {
    if (!session || session.recorder) return null;
    const entry={chunks:[],startedAt:performance.now(),recorder:null,ending:false};
    try {
      const recorder=entry.recorder=new MediaRecorder(session.stream,{mimeType:'audio/webm;codecs=opus',audioBitsPerSecond:32000});
      session.recorder=entry;
      recorder.ondataavailable=e=>{
        if (!session || (session.recorder!==entry && !entry.ending)) return;
        if (!e.data.size) return;
        entry.chunks.push(e.data);
        const utterance=session.utterance;
        if (utterance && utterance.entry===entry && !utterance.stopping) void previewUtterance(utterance).catch(()=>{});
      };
      recorder.onerror=()=>{
        if (session && session.recorder===entry) {
          session.recorder=null;
          message('录音失败，继续倾听中');
        }
      };
      recorder.start(300);
      return entry;
    } catch {
      session.recorder=null;
      return null;
    }
  }
  function rotateIdleRecorder() {
    if (!session || !session.recorder || session.utterance) return;
    const old=session.recorder;
    session.recorder=null;
    old.recorder.onstop=()=>{};
    try {if (old.recorder.state==='recording') old.recorder.stop();} catch { /* ignore */ }
    armDuplexRecorder();
  }
  function endUtterance(utterance) {
    if (!session || session.utterance!==utterance || utterance.stopping) return;
    utterance.stopping=true;
    if (utterance.mode==='pcm') {
      void finalizePcmUtterance(utterance);
      return;
    }
    const entry=session.recorder;
    if (entry) {
      session.recorder=null;
      entry.ending=true;
      entry.recorder.onstop=()=>{if (session && session.utterance===utterance) void finalizeUtterance(utterance,entry.chunks);};
      try {if (entry.recorder.state==='recording') entry.recorder.stop(); else void finalizeUtterance(utterance,entry.chunks);}
      catch { void finalizeUtterance(utterance,entry.chunks); }
      armDuplexRecorder();
    } else void finalizeUtterance(utterance,utterance.parts||[]);
  }
  async function previewUtterance(utterance) {
    if (!session || session.utterance!==utterance || utterance.stopping || utterance.busyPreview) return;
    const now=performance.now();
    if (now-utterance.started<1100 || now-(utterance.lastPreviewAt||utterance.started)<650) return;
    utterance.busyPreview=true;
    try {
      const bytes=new Uint8Array(await new Blob(utterance.parts).arrayBuffer());
      if (!session || session.utterance!==utterance || utterance.stopping) return;
      utterance.lastPreviewAt=performance.now();
      const result=await api.previewVoice(session.id,bytes);
      if (!session || session.utterance!==utterance || utterance.stopping || session.seq!==utterance.seq) return;
      if (result?.value) {
        message(`提前核查 · ${result.value}　/　仍在倾听`);
        hooks.onPartial?.(result.value,utterance.seq);
      }
    } catch { /* an incomplete WebM prefix may be undecodable; the final still runs */ }
    finally {utterance.busyPreview=false;}
  }
  async function finalizeUtterance(utterance,chunks=utterance.parts||[]) {
    if (!session || session.utterance!==utterance || utterance.cancelled || utterance.finishing) return;
    utterance.finishing=true;
    try {
      const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
      if (!session || session.utterance!==utterance || utterance.cancelled) return;
      if (!bytes.length) {
        session.utterance=null;
        message('继续倾听中…');
        return;
      }
      message('本地转写中…');
      const {value:text,error}=await api.finishUtterance(session.id,bytes);
      if (!session || session.utterance!==utterance) return;
      session.utterance=null;
      if (error) {
        if (/录音已取消|录音已失效/.test(error)) return stopDuplex(error);
        message(/未识别到语音|无效/.test(error)?'继续倾听中…':error);
        return;
      }
      if (!text) { message('继续倾听中…'); return; }
      field.value=text;
      field.dispatchEvent(new Event('input',{bubbles:true}));
      hooks.onFinal?.(text,utterance.seq);
      if (session) message('已识别 · 继续说话；按回车确认，或 F9 停止');
    } catch {
      if (session && session.utterance===utterance) {
        session.utterance=null;
        message('本地转写失败，请重试');
      }
    }
  }
  function startUtterance() {
    if (!session || session.utterance) return;
    if (session.mode==='pcm') {
      startPcmUtterance();
      return;
    }
    const entry=session.recorder||armDuplexRecorder();
    if (!entry) { message('无法录音，请检查麦克风'); return; }
    const utterance={seq:++session.seq,entry,parts:entry.chunks,started:performance.now(),stopping:false,
      finishing:false,cancelled:false,busyPreview:false,lastPreviewAt:0,silence:0};
    session.utterance=utterance;
    hooks.onSpeechStart?.(utterance.seq);
    message('正在倾听 · 边听边做（只提前核查已授权资料）');
  }
  function tick() {
    const current=session;
    if (!current||ttsSpeaking) return;
    current.analyser.getFloatTimeDomainData(current.samples);
    let sum=0;
    for (let i=0;i<current.samples.length;i++) sum+=current.samples[i]*current.samples[i];
    const rms=Math.sqrt(sum/current.samples.length);
    const threshold=Math.max(0.015,current.noise*2+0.006);
    if (!current.utterance) {
      current.noise=current.noise*0.95+rms*0.05;
      if (rms>threshold) {
        current.speechFrames++;
        if (current.speechFrames>=1) {
          current.speechFrames=0;
          startUtterance();
        }
      } else {
        current.speechFrames=0;
        if (current.recorder && performance.now()-current.recorder.startedAt>5000) rotateIdleRecorder();
      }
      return;
    }
    if (current.utterance.stopping) return;
    const utterance=current.utterance;
    const elapsed=performance.now()-utterance.started;
    if (rms>threshold) utterance.silence=0;
    else utterance.silence++;
    if (utterance.mode==='pcm') void previewPcmUtterance(utterance);
    if (elapsed>=15000) return endUtterance(utterance);
    if (elapsed>400 && utterance.silence*25>=700) endUtterance(utterance);
  }
  async function startDuplex() {
    if (!duplexSupported) return message('当前环境未启用流式语音预览');
    if (session) return;
    cancelTalk();
    const token=++duplexEpoch;
    if (duplexBtn) duplexBtn.setAttribute('aria-pressed','true');
    message('正在准备持续倾听…');
    try {
      const {value:id,error}=await api.beginVoice(true);
      if (token!==duplexEpoch) { if (id) api.cancelVoice(); return; }
      if (error) throw new Error(error);
      const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
      if (token!==duplexEpoch) {
        stream.getTracks().forEach(track=>track.stop());
        api.cancelVoice();
        return;
      }
      const audio=new AudioContext();
      await audio.resume().catch(()=>{});
      const analyser=audio.createAnalyser();
      analyser.fftSize=256;
      const source=audio.createMediaStreamSource(stream);
      source.connect(analyser);
      session={id,stream,audio,analyser,samples:new Float32Array(256),seq:0,utterance:null,recorder:null,
        processor:null,mode:streamMode?'pcm':'recorder',preRoll:[],preRollSamples:0,
        noise:0,speechFrames:0,started:performance.now()};
      if (streamMode) attachPcmTap(source,audio);
      else armDuplexRecorder();
      session.monitor=setInterval(tick,25);
      session.maxTimer=setTimeout(()=>{if (session) stopDuplex('持续语音会话已到时');},60000);
      stream.getAudioTracks()[0].onended=()=>{if (session) stopDuplex('麦克风已断开');};
      if (duplexBtn) duplexBtn.setAttribute('aria-pressed','true');
      message(streamMode?'持续倾听中 · 本地流式 ASR · F9 停止':'持续倾听中 · 直接说话，F9 停止');
    } catch (err) {
      if (token===duplexEpoch) {
        if (duplexBtn) duplexBtn.setAttribute('aria-pressed','false');
        api.cancelVoice();
        message(err?.message||'无法开始持续倾听，请检查模型和麦克风');
      }
    }
  }
  function toggleDuplex() {
    if (api.capsule) { cancelTalk(); return void api.capsule(); }
    if (session) stopDuplex('已停止持续倾听');
    else void startDuplex();
  }

  mic.onpointerdown=e=>{
    if (!e.isTrusted || e.button!==0 || !e.isPrimary) return;
    if (session) stopDuplex('已切换到按住说话');
    mic.setPointerCapture(e.pointerId);
    begin(e.pointerId);
  };
  mic.onpointerup=e=>release(e.pointerId);
  mic.onpointercancel=()=>cancelTalk();
  mic.onlostpointercapture=e=>{if (active?.key===e.pointerId && !active.released) cancelTalk();};
  if (duplexBtn) duplexBtn.onclick=()=>toggleDuplex();
  document.addEventListener('keydown',e=>{
    if (e.isComposing || document.querySelector('dialog[open]')) return;
    if (e.code==='F9' && e.isTrusted) {
      e.preventDefault();
      if (!e.repeat) toggleDuplex();
      return;
    }
    if (e.code!=='F8' || !e.isTrusted) return;
    e.preventDefault();
    if (!e.repeat) {
      if (session) stopDuplex('已切换到按住说话');
      begin('F8');
    }
  });
  document.addEventListener('keyup',e=>{if (e.code==='F8' && e.isTrusted) release('F8');});
  field.addEventListener('input',event=>{
    if (session) {
      if (event.isTrusted) stopDuplex('已切换到键盘输入');
      return;
    }
    cancelTalk();
  });
  window.addEventListener('blur',()=>cancel());
  api.onVoiceReset(()=>cancel());
  return cancel;
}
