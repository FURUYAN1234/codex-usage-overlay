const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('deluxe',{
  shortcut:(location,action)=>ipcRenderer.invoke('usage:shortcut',location,action),
  diagnostics:(action,input)=>ipcRenderer.invoke('deluxe:diagnostics',action,input),
  alarms:(action,data)=>ipcRenderer.invoke('alarm:control',action,data),
  onAlarms:fn=>ipcRenderer.on('alarm:changed',fn),
  testing:process.argv.includes('--deluxe-qa'),
  action:(name,id)=>ipcRenderer.send('deluxe:action',name,id),
  listen:callback=>ipcRenderer.on('deluxe:data',(_,key,value)=>callback(key,value)),
  screens:()=>ipcRenderer.invoke('deluxe:screens'),
  screen:n=>ipcRenderer.send('deluxe:screen',n)
});
