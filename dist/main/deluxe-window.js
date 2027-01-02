import {setupCouncil} from './deluxe-council-window.js';
import {diagnostics} from './deluxe-diagnostics.js';
import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolveCodexExecutable } from '../monitor/account-usage.js';
import { getConfig, updateConfig } from '../config/store.js';
import { sample, turns, tokens, fresh, fallbackLimits, usageView } from './deluxe-data.js';
import { createSystemProbe } from './deluxe-system.js';
import { validZone } from '../renderer/deluxe/time.js';
import { calendar } from './deluxe-calendar.js';

const page = fileURLToPath(new URL('../renderer/deluxe/index.html',import.meta.url));
const preload = fileURLToPath(new URL('deluxe-preload.cjs',import.meta.url));

export function createDeluxe({normal,read,refreshAll,move,restore,openSettings,closeSettings,testing}) {
  const diag=diagnostics(testing);
  let zone,calendarRequest;
  let target, win, stop, busy=false, fallback={}, last=0;
  const openCouncil=setupCouncil(testing,name=>{
    const id=({Codex:'codex',Antigravity:'antigravity','Muse Code':'muse','Claude Code':'claude','Grok Build':'grok'})[name];
    const state=read(),v=usageView(id==='codex'?state:state[id]);
    return (fresh(v)&&!v.failed)||fresh(fallback[id]);
  },()=>!(win&&!win.isDestroyed())&&Boolean(normal&&!normal.isDestroyed()&&normal.isVisible()&&!normal.isMinimized()&&normal.isAlwaysOnTop()));
  const syncCouncilTop=()=>openCouncil.syncTop();
  if(normal&&!normal.isDestroyed()){
    for(const event of ['always-on-top-changed','show','hide','minimize','restore','closed']){
      normal.on(event,syncCouncilTop);
    }
  }
  ipcMain.handle('deluxe:diagnostics',async(e,action,options)=>{
    if(!valid(e))return;
    try{return await diag.handle(action,options)}catch{return {ok:false}}
  });
  const valid=e=>win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame?.url===pathToFileURL(page).href;
  const send=(key,value)=>{
    diag.update(key,value);
    if(win&&!win.isDestroyed()&&!win.webContents.isCrashed())win.webContents.send('deluxe:data',key,value);
  };
  function publish(){
    syncCouncilTop();
    if(!win)return;
    const state=read();
    const rows={};
    for(const id of state.ui.providerOrder){
      const v=usageView(id==='codex'?state:state[id]);
      rows[id]=!fresh(v)&&fresh(fallback[id])?fallback[id]:v;
    }
    send('usage',{version:state.version,order:state.ui.providerOrder,rows});
  }
  function repeat(fn,period){
    const signal=stop.signal;
    let timer;
    async function run(){
      try{await fn(signal)}catch{/* A failed reading is handled independently. */}
      if(!signal.aborted)timer=setTimeout(run,period);
    }
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
    void run();
  }
  async function syncCalendar(){
    if(!zone||!win)return;
    calendarRequest?.abort();
    const controller=calendarRequest=new AbortController();
    const {signal}=controller, selected=zone;
    try{
      const exe=await resolveCodexExecutable();
      if(signal.aborted)return;
      const result=await calendar(exe,app.getVersion(),signal,new Date(),selected);
      if(!signal.aborted)send('calendar',result);
    }catch{if(!signal.aborted)send('calendarError',true)}
  }
  async function refresh(manual=false){
    if(!win||busy)return;
    if(manual&&Date.now()-last<10000){send('cooldown',last+10000);return}
    const signal=stop.signal;
    busy=true;last=Date.now();send('refreshing',true);
    const forward=(key,value)=>{if(!signal.aborted)send(key,value)};
    await Promise.allSettled([
      manual?refreshAll():null,
      fallbackLimits(signal).then(r=>{if(!signal.aborted){fallback=r;publish()}}),
      tokens(signal).then(t=>forward('tokens',t)).catch(()=>forward('tokenError',true)),
      syncCalendar()
    ]);
    if(!signal.aborted){busy=false;send('refreshing',false);publish()}
  }
  function open(withCouncil=false){
    if(win){
      syncCouncilTop();
      if(!testing){if(win.isMinimized())win.restore();win.show();win.focus()}
      if(withCouncil===true)openCouncil()
      return
    }
    closeSettings();
    const primary=screen.getPrimaryDisplay(),all=screen.getAllDisplays();
    const display=all.find(d=>d.id===getConfig().ui.deluxeDisplay)||
      [primary,...all].find(d=>d.size.width*d.scaleFactor>=1980&&d.size.height*d.scaleFactor>=1080)||primary;
    const {width,height,x,y}=display.workArea;
    const w=new BrowserWindow({x,y,width:Math.min(width,1570),height:Math.min(height,1000),
      minWidth:420,minHeight:500,show:false,autoHideMenuBar:true,backgroundColor:'#060913',
      webPreferences:{preload,additionalArguments:testing?['--deluxe-qa']:[],contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:!testing}});
    win=w;
    syncCouncilTop();
    diag.start();
    w.removeMenu();
    w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    w.webContents.on('will-navigate',e=>e.preventDefault());
    function scale(){
      if(w.isDestroyed())return;
      const [cw,ch]=w.getContentSize();
      w.webContents.setZoomFactor(w.isFullScreen()?Math.max(.5,Math.min(cw/1920,ch/1080)):1);
    }
    w.on('resize',scale);
    w.on('enter-full-screen',()=>setTimeout(scale,100));
    w.on('leave-full-screen',()=>setTimeout(scale,80));
    stop=new AbortController();
    w.on('closed',()=>{
      diag.stop();stop.abort();calendarRequest?.abort();zone=undefined;win=null;busy=false;fallback={};last=0;
      restore(target);target=undefined;
      syncCouncilTop();
    });
    w.webContents.once('did-finish-load',()=>{
      if(w!==win||w.isDestroyed())return;
      normal.hide();w.setFullScreen(true);
      if(!testing)w.show();
      syncCouncilTop();
      if(withCouncil===true)openCouncil()
      setTimeout(scale,250);
      publish();
      repeat(async signal=>{
        const pc=await sample().catch(()=>null);
        if(!signal.aborted){if(pc)send('pc',pc);else diag.update('pc',null)}
      },2500);
      repeat(async signal=>{
        const v=await turns(signal).catch(()=>null);
        if(!signal.aborted)send('turns',v);
      },5000);
      const probe=createSystemProbe();
      repeat(async signal=>{
        const details=await probe(signal).catch(()=>null);
        if(!signal.aborted)send('system',details);
      },10000);
      repeat(()=>refresh(false),300000);
    });
    w.webContents.on('render-process-gone',()=>{diag.update('renderer',null);if(!w.isDestroyed())w.close()});
    w.loadFile(page).catch(()=>{if(!w.isDestroyed())w.close()});
  }
  ipcMain.handle('deluxe:screens',e=>valid(e)?screen.getAllDisplays().map(d=>({
    name:d.label,w:Math.floor(d.size.width*d.scaleFactor),h:Math.floor(d.size.height*d.scaleFactor),
    current:screen.getDisplayMatching(win.getBounds()).id===d.id
  })):[]);
  ipcMain.on('deluxe:screen',(e,n)=>{
    if(!valid(e)||!Number.isInteger(n))return;
    const d=screen.getAllDisplays()[n];if(!d)return;
    updateConfig({ui:{deluxeDisplay:d.id}});
    const w=win;
    const go=()=>{
      if(w.isDestroyed())return;
      w.setBounds({...d.workArea,width:Math.min(1480,d.workArea.width),height:Math.min(900,d.workArea.height)});
      w.setFullScreen(true);
    };
    if(w.isFullScreen()){w.once('leave-full-screen',go);w.setFullScreen(false)}else go();
  });
  ipcMain.on('deluxe:action',(e,name,id)=>{
    if(!valid(e))return;
    if(name==='council'){openCouncil();return}
    if(name==='zone'&&validZone(id)&&id!==zone){zone=id;void syncCalendar();return}
    if(name==='settings'){openSettings(win);return}
    if(name==='normal'||name==='mini'||name==='hide'){target=name;win.close()}
    else if(name==='full')win.setFullScreen(!win.isFullScreen());
    else if(name==='escape')win.setFullScreen(false);
    else if(name==='refresh')void refresh(true);
    else if(name==='up'||name==='down')move(id,name);
    else if(name==='reorder')move(id?.id,name,id?.index);
  });
  return {open,openCouncil,closeCouncil:openCouncil.close,publish,councilOpen:openCouncil.isOpen,...(testing?{testConnection:diag.connection}:{}),get window(){return win},close(name){target=name;win?.close()}};
}
