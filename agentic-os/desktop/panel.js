const $ = selector => document.querySelector(selector);
const api = window.autos;
const field = $('input');
const cancelVoice=attachDictation(api,field,{onSpeechStart,onPartial,onFinal});
const commands = new Map();
let epoch = 0;
let picture=false;
let pictureQuery=null;
let liveSeq=0, liveToken=0, liveLastPartial='';
let ttsEnabled=false, ttsUtterance=null;
const synth=typeof speechSynthesis!=='undefined'?speechSynthesis:null;
function ttsStatus(speaking) {
  const status=$('#voice-status');
  if (!status) return;
  if (speaking) {
    status.textContent='本地播报中 · Esc 或关闭朗读停止';
    status.hidden=false;
  } else if (status.textContent.startsWith('本地播报中')) {
    status.textContent='';
    status.hidden=true;
  }
}
function stopSpeak() {
  try {synth?.cancel();} catch { /* no speech engine */ }
  ttsUtterance=null;
  ttsStatus(false);
  window.dispatchEvent(new CustomEvent('autos-tts',{detail:{speaking:false}}));
}
function speakSummary(title,lines=[]) {
  if (!ttsEnabled||!synth||typeof SpeechSynthesisUtterance!=='function'||!title) return;
  const clip=(`${title}${lines.length?'。'+lines.slice(0,2).join('；'):''}`).slice(0,180);
  try {
    synth.cancel();
    const utterance=new SpeechSynthesisUtterance(clip);
    utterance.lang='zh-CN';
    utterance.rate=1.05;
    const voices=synth.getVoices?.()||[];
    const voice=voices.find(v=>/^zh/i.test(v.lang))||voices[0];
    if (voice) utterance.voice=voice;
    utterance.onstart=()=>{
      ttsStatus(true);
      window.dispatchEvent(new CustomEvent('autos-tts',{detail:{speaking:true}}));
    };
    utterance.onend=utterance.onerror=()=>{
      if (ttsUtterance===utterance) ttsUtterance=null;
      ttsStatus(false);
      window.dispatchEvent(new CustomEvent('autos-tts',{detail:{speaking:false}}));
    };
    ttsUtterance=utterance;
    synth.speak(utterance);
  } catch { /* Optional local speech only. */ }
}
{
  const button=$('#tts');
  if (!button||!synth||typeof SpeechSynthesisUtterance!=='function') {
    if (button) button.hidden=true;
  } else {
    button.onclick=()=>{
      ttsEnabled=!ttsEnabled;
      button.setAttribute('aria-pressed',String(ttsEnabled));
      button.textContent=ttsEnabled?'朗读 开':'朗读 关';
      if (!ttsEnabled) stopSpeak();
      else {synth.getVoices?.();}
    };
  }
}
field.addEventListener('input',()=>{
  paintNext();
  if (!picture || pictureQuery===null || field.value.trim()===pictureQuery) return;
  pictureQuery=null;
  epoch++;
  display('AUTOS  /  VISION','核对新的描述','按回车重新匹配，图片仍仅限本次使用。');
});

function liveGrant() {
  return !$('#forget').hidden&&!picture;
}
function liveDisplay(label,title,detail,lines=[],active) {
  display(label,title,detail,lines,active);
}
function onSpeechStart(seq) {
  liveSeq=seq;
  liveLastPartial='';
  const token=++epoch;
  liveToken=token;
  field.value='';
  if (api.abortIntent) api.abortIntent().catch(()=>{});
  display('AUTOS  /  LIVE','正在倾听…','边听边做 · 仅提前核查已授权资料；写入、订阅、导出与导航仍需确认',[]);
}
function onPartial(raw,seq) {
  if (seq!==liveSeq) return;
  const text=raw.trim();
  if (!text||text===liveLastPartial) return;
  liveLastPartial=text;
  if (!liveGrant()||!api.previewIntent) return;
  if (/^(?:stop|cancel|停止|取消|撤销授权)[。.!！]?$/i.test(text)) return;
  const token=++epoch;
  liveToken=token;
  api.previewIntent(text).then(({value:result,error})=>{
    if (token!==liveToken||token!==epoch||seq!==liveSeq||error||!result) return;
    if (result.cleared) return;
    liveDisplay(`${result.level}  /  ${result.label}  ·  ${result.elapsed} ms`, result.summary,
      `提前核查 · ${result.method} · 仍在倾听`, result.lines, result.capability);
    if (['metric-comparison','section-comparison'].includes(result.surface?.type))
      showComparison(result.surface,result.capability);
  }).catch(()=>{});
}
function onFinal(raw,seq) {
  if (seq!==liveSeq) return;
  const text=raw.trim();
  if (/^(?:停止|暂停|stop|pause|cancel|取消)[。.!！]?$/i.test(text)) {
    field.value='';
    liveToken=++epoch;
    liveLastPartial='';
    if (api.abortIntent) api.abortIntent().catch(()=>{});
    display('AUTOS  /  LIVE','已停止当前核查','继续倾听中；按 F9 结束会话',[]);
    return;
  }
  if (/^(?:撤销授权|清空授权|forget)[。.!！]?$/i.test(text)) return $('#forget').click();
  const token=++epoch;
  liveToken=token;
  if (liveGrant()&&api.localIntent) {
    api.localIntent(text).then(({value:result,error})=>{
      if (token!==liveToken||token!==epoch||seq!==liveSeq) return;
      if (error||!result) {
        display('AUTOS  /  LIVE','已识别，等待确认',
          `「${text}」不是已授权资料的本地只读操作；按回车执行或选择下一步。`,[]);
        return;
      }
      if (result.cleared) return;
      liveDisplay(`${result.level}  /  ${result.label}  ·  ${result.elapsed} ms`, result.summary,
        `边听边做 · ${result.method}`, result.lines, result.capability);
      if (['metric-comparison','section-comparison'].includes(result.surface?.type))
        showComparison(result.surface,result.capability);
      speakSummary(result.summary,result.lines);
    }).catch(()=>{});
    return;
  }
  display('AUTOS  /  LIVE','已识别，等待确认','按回车执行，或选择下一步交接。');
}

function submit(command) {
  field.value=command;
  $('form').requestSubmit();
}

function nextActions() {
  const text=field.value.trim();
  if (!text||text.length>4000||text.includes('\0')||!text.isWellFormed()) return [];
  if (!$('#forget').hidden&&!picture) return [];
  const actions=[];
  if (api.onGoals&&/^(?:请|帮我)?(?:持续关注|持续监测|持续跟踪|关注|监测|跟踪|watch\s+)/i.test(text)) actions.push(['持续关注','goal']);
  if (text.length<=128) actions.push(['查找资料','search']);
  if (text.length<=80&&!/[\r\n]/.test(text)) actions.push(['作为画面线索','clue']);
  if (api.boardDraft) actions.push(['送到工作画布','board']);
  return actions;
}
function runNext(action) {
  const text=field.value.trim();
  if (!text) return;
  cancelVoice();
  if (action==='goal') return $('#canvas').click();
  if (action==='search') {
    api.canvas(text).then(({error})=>{if(error) display('AUTOS  /  SEARCH','无法打开检索资料',error);});
    return;
  }
  if (action==='clue') {
    api.canvas('订阅画面：'+text).then(({error})=>{if(error) display('AUTOS  /  DISCOVERY','无法打开主动发现',error);});
    return;
  }
  if (action==='board') {
    api.boardDraft(text).then(({error})=>{if(error) display('AUTOS  /  BOARD','无法送到工作画布',error);});
  }
}
function paintNext() {
  const detail=$('#detail');
  detail.querySelector('#next-actions')?.remove();
  const actions=nextActions();
  if (!actions.length) return;
  const rail=document.createElement('span');
  rail.id='next-actions';
  for (const [name,action] of actions) {
    const button=document.createElement('button');
    button.type='button';
    button.dataset.next=action;
    button.textContent=name;
    button.onclick=()=>runNext(action);
    rail.append(button);
  }
  detail.append(rail);
}

function menu(items) {
  commands.clear();
  const aside=$('aside');
  aside.replaceChildren();
  if (!items.length) {
    const hint=document.createElement('p');
    hint.textContent='选择文件后，这里会显示当前资料支持的操作。双报告支持正文对比，也可识别标准指标表。';
    aside.append(hint);
  }
  for (const {key,id,level,label,command,prompt} of items) {
    const button=document.createElement('button');
    button.dataset.command=command;
    button.dataset.id=id;
    const tier=document.createElement('em');
    tier.textContent=level;
    const shortcut=document.createElement('kbd');
    shortcut.textContent=`Alt ${key}`;
    button.append(tier,label,shortcut);
    button.onclick=()=>{
      if (!prompt) return submit(command);
      cancelVoice();
      field.value=command;
      field.focus();
      field.setSelectionRange(command.length,command.length);
    };
    commands.set(key,button);
    aside.append(button);
  }
}

function display(label, title, detail, lines = [],active) {
  $('#metrics').hidden=true;
  $('#metrics').replaceChildren();
  $('pre').hidden=false;
  $('label').textContent = label;
  $('h1').textContent = title;
  $('#detail').textContent = detail;
  $('pre').textContent = lines.join('\n');
  $('pre').scrollTop = 0;
  commands.forEach(btn=>btn.classList.toggle('active',btn.dataset.id===active));
  paintNext();
}

function showComparison({rows,actions,empty,type},capability) {
  $('pre').hidden=true;
  const container=$('#metrics');
  container.hidden=false;
  container.scrollTop=0;
  const controls=document.createElement('span');
  for (const command of actions) {
    const button=document.createElement('button');
    button.textContent=command;
    button.onclick=()=>submit(command);
    controls.append(button);
  }
  controls.append(' · 15 秒内');
  $('#detail').append(controls);
  const token=epoch;
  setTimeout(()=>{
    if (epoch!==token || !controls.isConnected) return;
    const refresh=document.createElement('button');
    refresh.textContent='重新对比快照';
    refresh.onclick=()=>[...commands.values()].find(btn=>btn.dataset.id===capability)?.click();
    controls.replaceChildren(refresh);
  },15000);
  if (!rows.length) container.textContent=empty;
  for (const row of rows) {
    const item=document.createElement('details');
    const summary=document.createElement('summary');
    const badge=document.createElement('strong');
    badge.textContent=row.status;
    badge.classList.toggle('regression',row.status==='退化');
    badge.classList.toggle('unmatched',!!row.unmatched);
    summary.append(badge,row.name);
    if (type==='metric-comparison') summary.append(`　${row.before} → ${row.after}`);
    item.append(summary);
    for (const ref of row.evidence || [row]) {
      const evidence=document.createElement('div');
      const source=ref.role?`${ref.role} · ${ref.name} · `:'';
      evidence.textContent=`${source}第 ${ref.line} 行 · ${ref.raw}`;
      item.append(evidence);
    }
    container.append(item);
  }
}

const preview=$('#preview');
const sources=[$('#source-a'),$('#source-b')];
const fromWindow=$('#import-window');
const toBoard=$('#to-board');
const visualQuery=$('#visual-query');
visualQuery.hidden=!api.boardDraft;
toBoard.hidden=!api.boardDraft;
let transferring=false;
function sending(value) {
  transferring=value;
  for (const source of sources) source.readOnly=value;
  previewSize();
}
fromWindow.hidden=!api.readWindowSelection;
let importing=null;
function stopImport() {
  if (!importing) return;
  importing=null;
  api.cancelWindowSelection();
}
function dismissPreview() {
  if (transferring) {
    api.cancelBoardDraft();
    sending(false);
  }
  stopImport();
  if (preview.open) preview.close();
  for (const source of sources) source.value='';
  $('#selection-info').textContent='';
  $('#accept').disabled=true;
}

function reset(title = '说出目标，或选择本次资料') {
  stopSpeak();
  picture=false;
  pictureQuery=null;
  field.placeholder='输入意图，例如：分析星舟项目过去半年的进展';
  dismissPreview();
  cancelVoice();
  epoch++;
  field.value = '';
  $('#name').textContent = '尚未授权';
  $('#name').title='';
  menu([]);
  $('#forget').hidden = true;
  display('AUTOS  /  INTENT',title,'按住 F8 听写，核对文字后按回车。Esc 清除临时授权。',
    api.boardDraft?[
      '首页　/　检索资料　/　工作画布　/　证据与时间',
      '持续意图　/　主动发现　/　创作室　/　能力中心　/　控制中心',
      'Ctrl I 选择图片　 ·　Ctrl Shift G 局部画面　 ·　Ctrl Shift V 导入选区　 ·　F9 边听边做'
    ]:[
      '支持 Markdown、TXT · UTF-8 · 最大 128 KiB',
      'Ctrl I 图片　 ·　Ctrl Shift G 局部画面　 ·　Ctrl Shift V 选区　 ·　F9 边听边做',
      '对比两份报告：按 Ctrl Shift O，先选基线，再选当前。'
    ]);
}

async function pick(pair) {
  reset(pair?'选择基线和当前报告':'等待选择文件');
  const token = epoch;
  const {value, error} = await (pair?api.choosePair():api.choose());
  if (token !== epoch) return;
  if (!value) return reset(error || '已取消 · 未读取文件');
  presentGrant(value,pair);
}
function presentGrant(value,pair) {
  $('#name').textContent = value.name;
  $('#name').title=value.name;
  menu(value.commands);
  $('#forget').hidden = false;
  if (pair) {
    field.focus();
    return submit(value.commands[0].command);
  }
  display('AUTOS  /  CONTEXT','已授权本次只读访问','选择左侧操作，或直接输入指令。',
    value.commands.map(item=>item.command));
  field.focus();
}
$('#pick').onclick=()=>pick(false);
$('#pair').onclick=()=>pick(true);
$('#picture').hidden=!api.image;
$('#picture').onclick=async()=>{
  reset('等待选择图片');
  const token=epoch;
  const {value,error}=await api.image();
  if (epoch!==token) return;
  if (!value) return reset(error||'已取消图片授权');
  picture=true;
  $('aside').replaceChildren();
  const img=document.createElement('img');
  img.alt='本次选择的图片';
  img.src=value.image;
  $('aside').append(img);
  $('#name').textContent=value.name;
  $('#forget').hidden=false;
  display('AUTOS  /  VISION','用一句话核对这张图','按住 F8 说出画面描述，核对文字后按回车。',[
    '本地 CLIP · 仅本次图片与描述',
    '没有自动截图，不写入长期索引。'
  ]);
  field.placeholder='描述画面，例如：海边的灯塔';
  field.focus();
};
$('#region').hidden=!api.region;
$('#region').onclick=async()=>{
  reset('等待选择局部画面');
  await api.clear().catch(()=>{});
  const token=epoch;
  const {value,error}=await api.region();
  if (epoch!==token) return;
  if (!value) return reset(error||'已取消局部画面');
  picture=true;
  pictureQuery=null;
  $('aside').replaceChildren();
  const img=document.createElement('img');
  img.alt='本次局部画面';
  img.src=value.image;
  $('aside').append(img);
  $('#name').textContent=value.name;
  $('#forget').hidden=false;
  const lines=value.ocr?.lines||[];
  display('AUTOS  /  REGION','局部画面 · 仅本次只读',
    `范围 ${value.scope.width}×${value.scope.height} 像素 · 本地 OCR ${lines.length} 行`,
    lines.slice(0,8).map(item=>`${item.text}${item.score?`  ·  ${Math.round(item.score*100)}%`:''}`));
  const recognized=value.ocr?.text||'';
  if (recognized) {
    const actions=document.createElement('span');
    actions.id='next-actions';
    const add=(name,run)=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=name;
      button.onclick=run;
      actions.append(button);
    };
    add('查找资料',()=>{cancelVoice();api.canvas(recognized.replace(/\s+/g,' ').slice(0,128));});
    if (recognized.length<=80&&!/[\r\n]/.test(recognized))
      add('作为画面线索',()=>{cancelVoice();api.canvas('订阅画面：'+recognized);});
    if (api.boardDraft) add('送到工作画布',()=>{cancelVoice();api.boardDraft(recognized);});
    if (actions.children.length) $('#detail').append(actions);
  }
  field.placeholder='描述画面，例如：海边的灯塔';
  field.focus();
};

function previewSize() {
  const bytes=sources.map(source=>new TextEncoder().encode(source.value).length);
  const invalid=sources.some((source,i)=>bytes[i]>131072 || source.value.includes('\0') ||
    ((i===0 || bytes[i]>0) && !source.value.trim()));
  $('#selection-info').textContent=bytes.some(n=>n>131072)?'单段超过 128 KiB，请缩短文本':
    `A · ${bytes[0]} 字节　 B · ${bytes[1]} 字节`;
  $('#accept').disabled=invalid || !!importing || transferring;
  toBoard.disabled=$('#accept').disabled || !!bytes[1] || sources[0].value.length>4000;
  visualQuery.disabled=toBoard.disabled || sources[0].value.length>80 || /[\r\n]/.test(sources[0].value);
  fromWindow.disabled=!!importing || transferring || sources.every(source=>source.value);
  $('#accept').textContent=bytes[1]?'仅本次对比':'仅本次使用';
}
sources.forEach(source=>source.oninput=()=>{
  stopImport();
  previewSize();
});
fromWindow.onclick=async()=>{
  const target=sources.find(source=>!source.value);
  if (!preview.open || importing || !target) return;
  const request=importing={};
  previewSize();
  $('#selection-info').textContent='正在读取上一窗口的选区…';
  try {
    const {value,error}=await api.readWindowSelection();
    if (importing!==request) return;
    if (error || !value) throw new Error();
    importing=null;
    target.value=value;
    previewSize();
    target.focus();
    $('#selection-info').textContent=`已导入选区 ${target===sources[0]?'A':'B'} · 核对后再确认`;
  } catch {
    if (importing!==request) return;
    importing=null;
    previewSize();
    $('#selection-info').textContent='选区不可用，请手动粘贴或重新唤起面板';
  }
};
window.addEventListener('blur',()=>{
  if (importing) {
    stopImport();
    previewSize();
    $('#selection-info').textContent='导入已取消，已有内容已保留';
  }
});
$('#selection').onclick=()=>{
  reset();
  api.clear();
  previewSize();
  preview.showModal();
};
preview.oncancel=event=>{
  event.preventDefault();
  dismissPreview();
};
$('#discard').onclick=dismissPreview;
visualQuery.onclick=async()=>{
  if (!preview.open || visualQuery.disabled) return;
  const query=sources[0].value.trim();
  dismissPreview();
  cancelVoice();
  const {error}=await api.canvas('订阅画面：'+query);
  if (error) display('AUTOS  /  DISCOVERY','无法打开主动发现',error);
};
toBoard.onclick=async()=>{
  if (!preview.open || toBoard.disabled) return;
  const token=++epoch;
  sending(true);
  $('#selection-info').textContent='正在打开本地工作画布…';
  const {error}=await api.boardDraft(sources[0].value);
  if (token!==epoch || !preview.open) return;
  sending(false);
  if (error) $('#selection-info').textContent=error;
};
$('#accept').onclick=async()=>{
  if (!preview.open || $('#accept').disabled) return;
  const parts=sources.map(source=>source.value).filter(Boolean);
  const token=++epoch;
  dismissPreview();
  const {value,error}=await api.useSelection(parts);
  if (token!==epoch) return;
  if (!value) return reset(error || '未授权选区');
  presentGrant(value,parts.length===2);
};

$('#forget').onclick = async () => {
  reset('已撤销授权');
  await api.clear();
};
$('#back').onclick = () => api.hide();
$('#canvas').onclick = async () => {
  cancelVoice();
  const {error} = await api.canvas(field.value.trim());
  if (error) display('AUTOS  /  CANVAS','画布不可用',error);
};
$('#tasks').onclick = async () => {
  cancelVoice();
  const {error} = await api.tasks();
  if (error) display('AUTOS  /  TASKS','任务中心不可用',error);
};
$('#quit').onclick = () => api.quit();
if (api.onGoals) {
  const goals=$('#goals');
  goals.hidden=false;
  const activity=$('#activity');
  activity.hidden=false;
  activity.onclick=async()=>{
    cancelVoice();
    const {error}=await api.canvas('主动发现');
    if (error) display('AUTOS / ACTIVITY','主动发现不可用',error);
  };
  api.onGoals((count,discoveries)=>{
    activity.textContent=discoveries?`新片段 · ${discoveries}`:'主动发现';
    goals.textContent=count?`待审草稿 · ${count}`:'持续意图';
    goals.classList.toggle('pending',!!count);
  });
  goals.onclick=async()=>{
    cancelVoice();
    const {error}=await api.canvas('持续意图');
    if (error) display('AUTOS / GOALS','持续意图不可用',error);
  };
}

$('form').onsubmit = async event => {
  event.preventDefault();
  cancelVoice();
  if (picture) {
    if (/^(?:stop|取消|停止|撤销授权)[。.!！]?$/i.test(field.value.trim())) return $('#forget').click();
    const token=++epoch;
    const text=field.value.trim();
    pictureQuery=text;
    display('AUTOS  /  VISION','正在本地核对…',text);
    const {value:match,error}=await api.matchImage(text);
    if (epoch!==token || field.value.trim()!==text) return;
    if (error) return display('AUTOS  /  VISION','无法匹配',error);
    display('AUTOS  /  VISION',`图文相似度 ${match.score.toFixed(3)}`,text,[
      '候选场景：'+match.labels.join(' · '),
      '余弦相似度不是识别概率，也不是开放式问答。',
      '可继续更换描述；Esc 清除本次图片。'
    ]);
    speakSummary(`图文相似度 ${match.score.toFixed(3)}`,match.labels);
    return;
  }
  if ($('#forget').hidden) {
    if (api.onGoals) return $('#canvas').click();
    if (/项目|里程碑|趋势|知识库|检索资料|视频|图片|照片|音频|录音|画面|说了什么|语音|字幕/.test(field.value))
      return $('#canvas').click();
  }
  const token = ++epoch;
  const {value, error} = await api.run(field.value);
  if (token !== epoch) return;
  if (error) return display('AUTOS  /  INTENT',error,'未执行其他操作');
  if (value.cleared) return reset(value.summary);
  display(`${value.level}  /  ${value.label}  ·  ${value.elapsed} ms`,
    value.summary,value.method,value.lines,value.capability);
  if (['metric-comparison','section-comparison'].includes(value.surface?.type))
    showComparison(value.surface,value.capability);
  speakSummary(value.summary,value.lines);
};
document.addEventListener('keydown', e => {
  if (preview.open || e.isComposing || e.repeat) return;
  if (e.key === 'Escape') { stopSpeak(); cancelVoice(); api.hide(); }
  else if (e.ctrlKey && e.key === 'Enter') $('#canvas').click();
  else if (e.ctrlKey && e.code === 'KeyO') $(e.shiftKey?'#pair':'#pick').click();
  else if (e.ctrlKey && e.code === 'KeyI') $('#picture').click();
  else if (e.ctrlKey && e.shiftKey && e.code==='KeyV') $('#selection').click();
  else if (e.ctrlKey && e.shiftKey && e.code==='KeyG') $('#region').click();
  else if (e.ctrlKey && e.code === 'KeyT') $('#tasks').click();
  else if (e.altKey && /^Digit[1-9]$/.test(e.code)) commands.get(Number(e.code.at(-1)))?.click();
  else if (e.ctrlKey && e.code === 'KeyD') $('#forget').click();
  else return;
  e.preventDefault();
});
window.addEventListener('blur',()=>stopSpeak());
api.onShow(key => {
  $('#key').textContent = key || '快捷键冲突 · 请设置 AUTOS_HOTKEY';
  field.focus();
});
api.onClear(() => reset());
reset();
