const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('regionBridge',{
  onImage:fn=>ipcRenderer.once('region-image',(_event,dataUrl)=>fn(dataUrl)),
  select:rect=>ipcRenderer.send('region-select',rect),
  cancel:()=>ipcRenderer.send('region-cancel')
});
