import {BrowserWindow,screen} from 'electron';
import {fileURLToPath} from 'node:url';

const page=new URL('../renderer/settings.html',import.meta.url);
const preload=fileURLToPath(new URL('./settings-preload.cjs',import.meta.url));

export function createSettingsWindow(){
  // A visible owner must get a visible dialog even in a verification profile.
  function present(child,parent){
    if(child.isDestroyed()||parent.isDestroyed()||!parent.isVisible())return;
    if(!child.isVisible())child.show();
    child.focus();
  }
  let current;
  function result(id,kind){
    if(!current||current.isDestroyed())return;
    current.webContents.send('settings:result',id,kind);
  }
  function open(parent){
    if(current&&!current.isDestroyed()){
      if(current.getParentWindow()===parent){
        present(current,parent);
        return;
      }
      current.destroy();
    }
    const bounds=parent.getBounds();
    const work=screen.getDisplayMatching(bounds).workArea;
    const width=Math.min(462,work.width),height=Math.min(714,work.height);
    const center=(p,size,max,min,len)=>Math.max(min,Math.min(min+len-max,Math.round(p+(size-max)/2)));
    const child=current=new BrowserWindow({
      parent,modal:true,show:false,width,height,minWidth:350,minHeight:390,
      x:center(bounds.x,bounds.width,width,work.x,work.width),
      y:center(bounds.y,bounds.height,height,work.y,work.height),
      frame:false,skipTaskbar:true,maximizable:false,minimizable:false,fullscreenable:false,
      alwaysOnTop:parent.isAlwaysOnTop(),backgroundColor:'#101e31',
      webPreferences:{preload,sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}
    });
    child.removeMenu();
    child.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    child.webContents.on('will-navigate',event=>event.preventDefault());
    child.once('closed',()=>{if(current===child)current=null});
    child.once('ready-to-show',()=>present(child,parent));
    child.loadURL(page.href).catch(()=>{if(!child.isDestroyed())child.destroy()});
  }
  function allowed(e){
    return current&&!current.isDestroyed()&&e.sender===current.webContents&&
      e.senderFrame===e.sender.mainFrame&&e.senderFrame?.url===page.href;
  }
  function publish(state){
    if(!current||current.isDestroyed()||current.webContents.isDestroyed())return;
    const {login,updateActivity,canAutoUpdate,autoInstall}=state.ui;
    current.webContents.send('settings:state',{ui:{login,updateActivity,canAutoUpdate,autoInstall},
      managed:Boolean(state.claude?.data?.integration?.managed)});
  }
  return {open,allowed,publish,result,get window(){return current}};
}
