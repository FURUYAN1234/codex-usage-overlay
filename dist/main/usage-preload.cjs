const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('codexUsage',{
  onState(handler){ipcRenderer.on('usage:state',(_event,value)=>handler(value));},
  ready(){ipcRenderer.send('usage:ready');},
  refresh(){ipcRenderer.send('usage:refresh');},
  pin(){ipcRenderer.send('usage:pin');},
  minimize(){ipcRenderer.send('usage:minimize');},
  maximize(){ipcRenderer.send('usage:maximize');},
  hide(){ipcRenderer.send('usage:hide');},
  toggleCollapse(providerId){ipcRenderer.send('usage:toggle-collapse',providerId);},
  moveProvider(providerId,direction){ipcRenderer.send('usage:move-provider',{providerId,direction});},
  toggleMiniMode(){ipcRenderer.send('usage:toggle-mini');},
  fitHeight(height){ipcRenderer.send('usage:fit-height',height);},
  login(providerId){ipcRenderer.send('usage:login',providerId);},
  cancelLogin(providerId){ipcRenderer.send('usage:cancel-login',providerId);},
  setupClaudeStatusLine(){ipcRenderer.send('usage:claude-setup');},
  removeClaudeStatusLine(){ipcRenderer.send('usage:claude-remove');},
  updateClaudeCli(){ipcRenderer.send('usage:claude-update');},
  cancelClaudeUpdate(){ipcRenderer.send('usage:claude-cancel-update');},
  openClaudeTerminal(){ipcRenderer.send('usage:claude-open-terminal');},
  openManual(){ipcRenderer.send('usage:open-manual');},
  quit(){ipcRenderer.send('usage:quit');},
  copyClaudeConfig(kind){return ipcRenderer.invoke('usage:claude-copy',kind);}
});
