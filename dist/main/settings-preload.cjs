const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('settings',{
  sleepMode:mode=>ipcRenderer.invoke('alarm:control','sleepMode',mode),
  shortcut:(location,action)=>ipcRenderer.invoke('usage:shortcut',location,action),
  action:(name,value)=>ipcRenderer.send('settings:action',name,value),
  onResult:callback=>ipcRenderer.on('settings:result',(_event,id,kind)=>callback(id,kind)),
  onState:callback=>ipcRenderer.on('settings:state',(_event,value)=>callback(value))
});
