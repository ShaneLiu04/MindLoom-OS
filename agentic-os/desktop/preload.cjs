const {contextBridge, ipcRenderer} = require('electron');

contextBridge.exposeInMainWorld('autos', {
  choose: () => ipcRenderer.invoke('choose-file'),
  choosePair: () => ipcRenderer.invoke('choose-pair'),
  image:()=>ipcRenderer.invoke('choose-image'),
  region:()=>ipcRenderer.invoke('choose-region'),
  matchImage:text=>ipcRenderer.invoke('match-image',text),
  useSelection: parts => ipcRenderer.invoke('use-selection',parts),
  boardDraft: process.argv.includes('--autos-board')?text=>ipcRenderer.invoke('board-draft',text):undefined,
  cancelBoardDraft: ()=>ipcRenderer.invoke('cancel-board-draft'),
  readWindowSelection: process.platform==='win32'
    ? ()=>ipcRenderer.invoke('read-window-selection'):undefined,
  cancelWindowSelection: ()=>ipcRenderer.invoke('cancel-window-selection'),
  beginVoice: duplex => ipcRenderer.invoke('voice-begin',duplex===true),
  previewVoice: process.argv.includes('--autos-preview')?(id,bytes)=>ipcRenderer.invoke('voice-preview',{id,bytes}):undefined,
  cancelVoice: () => ipcRenderer.invoke('voice-cancel'),
  finishVoice: (id,bytes) => ipcRenderer.invoke('voice-finish',{id,bytes}),
  finishUtterance: (id,bytes) => ipcRenderer.invoke('voice-utterance',{id,bytes}),
  streamVoice: process.argv.includes('--autos-stream'),
  streamAudio: process.argv.includes('--autos-stream')?(id,bytes)=>ipcRenderer.invoke('voice-stream-audio',{id,bytes}):undefined,
  streamPreview: process.argv.includes('--autos-stream')?id=>ipcRenderer.invoke('voice-stream-preview',{id}):undefined,
  streamFinish: process.argv.includes('--autos-stream')?id=>ipcRenderer.invoke('voice-stream-finish',{id}):undefined,
  previewIntent: text => ipcRenderer.invoke('preview-intent',text),
  localIntent: text => ipcRenderer.invoke('run-local-intent',text),
  abortIntent: () => ipcRenderer.invoke('abort-intent'),
  onVoiceReset: fn => ipcRenderer.on('voice-reset',()=>fn()),
  clear: () => ipcRenderer.invoke('forget-file'),
  run: text => ipcRenderer.invoke('run-intent', text),
  hide: () => ipcRenderer.invoke('hide-panel'),
  // One voice, not two: the native desktop talks through the capsule.
  capsule: process.argv.includes('--autos-capsule')?()=>ipcRenderer.invoke('open-capsule'):undefined,
  tasks: () => ipcRenderer.invoke('open-tasks'),
  onGoals:process.argv.includes('--autos-board')?fn=>ipcRenderer.on('goal-inbox',(_e,count,discoveries)=>fn(count,discoveries)):undefined,
  canvas: intent => ipcRenderer.invoke('open-canvas',intent),
  quit: () => ipcRenderer.invoke('quit-panel'),
  onShow: fn => ipcRenderer.on('activate-panel', (_event, key) => fn(key)),
  onClear: fn => ipcRenderer.on('clear-panel', () => fn())
});
