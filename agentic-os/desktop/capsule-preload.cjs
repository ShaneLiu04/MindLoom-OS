const {contextBridge, ipcRenderer} = require('electron');
// Three verbs. The page can ask for the selection the person is talking about, fit its window, and hide.
contextBridge.exposeInMainWorld('capsule', {
  selection: () => ipcRenderer.invoke('capsule-selection'),
  size: height => ipcRenderer.send('capsule-size', Number(height)),
  hide: () => ipcRenderer.send('capsule-hide'),
  onToggle: run => ipcRenderer.on('capsule-toggle', () => run()),
});
