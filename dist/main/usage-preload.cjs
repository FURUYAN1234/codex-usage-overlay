const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('codexUsage',{
  onState(handler){ipcRenderer.on('usage:state',(_event,value)=>handler(value));},
  ready(){ipcRenderer.send('usage:ready');},
  refresh(){ipcRenderer.send('usage:refresh');},
  pin(){ipcRenderer.send('usage:pin');},
  hide(){ipcRenderer.send('usage:hide');},
  toggleCollapse(providerId){ipcRenderer.send('usage:toggle-collapse',providerId);},
  moveProvider(providerId,direction){ipcRenderer.send('usage:move-provider',{providerId,direction});},
  toggleMiniMode(){ipcRenderer.send('usage:toggle-mini');},
  fitHeight(height){ipcRenderer.send('usage:fit-height',height);},
  login(providerId){ipcRenderer.send('usage:login',providerId);},
  cancelLogin(providerId){ipcRenderer.send('usage:cancel-login',providerId);}
});
