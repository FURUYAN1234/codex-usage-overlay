const {contextBridge,ipcRenderer}=require('electron')
contextBridge.exposeInMainWorld('council',{
 members:()=>ipcRenderer.invoke('council:members'),
 start:(q,names)=>ipcRenderer.invoke('council:start',q,names),
 listen:fn=>ipcRenderer.on('council:event',(_,data)=>fn(data)),
 cancel:()=>ipcRenderer.send('council:cancel'),
 copy:text=>ipcRenderer.invoke('council:copy',text),
 save:(format,text)=>ipcRenderer.invoke('council:save',format,text),
 level:fn=>ipcRenderer.on('council:level',(_,level)=>fn(level)),
 settings:type=>ipcRenderer.invoke('council:settings',type),
 voices:()=>ipcRenderer.invoke('council:voices'),
 speech:(voice,text)=>ipcRenderer.invoke('council:speech',voice,text),
 dictate:()=>ipcRenderer.invoke('council:dictate')
})
