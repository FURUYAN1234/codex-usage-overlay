import {app,ipcMain,Menu,nativeImage,Tray,globalShortcut} from 'electron';
import {writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {getConfig,updateConfig} from '../config/store.js';
import {normalizeUsage,readAccountUsage,USAGE_APP_TITLE,UsageReadError,usageErrorMessage} from '../monitor/account-usage.js';
import {antigravityErrorMessage,AntigravityUsageReadError,normalizeAntigravityUsage,readAntigravityUsage} from '../monitor/antigravity-usage.js';
import {createUsageWindow} from './usage-window.js';

if(process.env.CODEX_USAGE_USER_DATA_DIR){
  app.setPath('userData',process.env.CODEX_USAGE_USER_DATA_DIR);
}

let win,tray,codexTimer,agTimer;
let quitting=false,codexInFlight=null,agInFlight=null,verified=false;
let initialCodexDone=false,initialAgDone=false;
let state={
  data:null,
  refreshing:false,
  error:null,
  pinned:true,
  antigravity:{data:null,refreshing:false,error:null}
};
let refreshRequests=0,successfulReads=0,successfulAgReads=0;
const controller=new AbortController();

function publish(){if(win&&!win.isDestroyed())win.webContents.send('usage:state',state);}
function allowed(event){return event.sender===win?.webContents&&event.senderFrame?.url===win.webContents.getURL();}
function togglePin(){state.pinned=!win.isAlwaysOnTop();win.setAlwaysOnTop(state.pinned);const config=getConfig();updateConfig({ui:{...config.ui,alwaysOnTop:state.pinned}});publish();rebuildTray();}

async function maybeVerify(){
  if(initialCodexDone&&initialAgDone)await verifyOnce();
}

async function refreshCodex(){
  if(codexInFlight)return codexInFlight;
  state={...state,refreshing:true};publish();
  codexInFlight=(async()=>{
    try{const data=await readAccountUsage({signal:controller.signal});successfulReads++;state={...state,data,error:null};}
    catch(error){state={...state,error:usageErrorMessage(error)};}
    finally{state={...state,refreshing:false};codexInFlight=null;initialCodexDone=true;publish();}
    await maybeVerify();
  })();
  return codexInFlight;
}

async function refreshAntigravity(){
  if(agInFlight)return agInFlight;
  state={...state,antigravity:{...state.antigravity,refreshing:true}};publish();
  agInFlight=(async()=>{
    try{const data=await readAntigravityUsage({signal:controller.signal});successfulAgReads++;state={...state,antigravity:{...state.antigravity,data,error:null}};}
    catch(error){state={...state,antigravity:{...state.antigravity,error:antigravityErrorMessage(error)}};}
    finally{state={...state,antigravity:{...state.antigravity,refreshing:false}};agInFlight=null;initialAgDone=true;publish();}
    await maybeVerify();
  })();
  return agInFlight;
}

async function refreshAll(){
  await Promise.allSettled([refreshCodex(),refreshAntigravity()]);
}

function rebuildTray(){tray.setContextMenu(Menu.buildFromTemplate([
  {label:'Show usage / 残量を表示',click:()=>{win.show();win.focus();}},
  {label:'Refresh now / 今すぐ更新',click:()=>void refreshAll()},
  {label:'Always on top / 常に手前に表示',type:'checkbox',checked:state.pinned,click:togglePin},
  {label:'Center window / 画面中央に戻す',click:()=>{win.center();win.show();win.focus();}},
  {type:'separator'},{label:'Quit / 終了',click:()=>app.quit()}
]));}

function trayImage(){
  const pixels=Buffer.alloc(32*32*4);
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const bar=(x>=7&&x<=10&&y>=17&&y<=24)||(x>=14&&x<=17&&y>=8&&y<=24)||(x>=21&&x<=24&&y>=13&&y<=24);
    const i=(y*32+x)*4;pixels[i]=bar?255:183;pixels[i+1]=bar?255:102;pixels[i+2]=bar?255:38;pixels[i+3]=255;
  }return nativeImage.createFromBitmap(pixels,{width:32,height:32});
}

async function verifyOnce(){
  const directory=process.env.CODEX_USAGE_VERIFY_DIR;
  if(!directory||verified||!win||!win.isVisible())return;
  verified=true;await mkdir(directory,{recursive:true});
  const pause=()=>new Promise(resolve=>setTimeout(resolve,120));
  const inspect=()=>win.webContents.executeJavaScript(`({
    title:document.title,
    text:document.body.innerText,
    overflow:[document.documentElement,...document.querySelectorAll('main,header,footer,.quota')].some(e=>e.scrollWidth>e.clientWidth),
    mainScroll:document.querySelector('main').scrollHeight>document.querySelector('main').clientHeight,
    refreshDisabled:document.querySelector('#refresh').disabled,
    codexQuotaCount:document.querySelectorAll('#buckets .quota').length,
    codexNumbers:[...document.querySelectorAll('#buckets .number')].map(e=>e.textContent),
    agQuotaCount:document.querySelectorAll('#ag-buckets .quota').length,
    agNumbers:[...document.querySelectorAll('#ag-buckets .number')].map(e=>e.textContent),
    agStatus:document.querySelector('#ag-status').textContent,
    agErrorVisible:!document.querySelector('#ag-error').hidden,
    credits:document.querySelector('#credits').textContent,
    errorVisible:!document.querySelector('#error').hidden,
    status:document.querySelector('#status').textContent,
    pin:document.querySelector('#pin').getAttribute('aria-pressed')
  })`);
  const capture=async name=>writeFile(path.join(directory,name),(await win.capturePage()).toPNG());
  const checks={};let failure=null;const originalPin=state.pinned,originalVisible=win.isVisible();
  try{
    await pause();let ui=await inspect();
    const codexWindows=state.data?.buckets.flatMap(bucket=>[bucket.primary,bucket.secondary].filter(Boolean))||[];
    const agWindows=state.antigravity?.data?.buckets.flatMap(bucket=>[bucket.primary,bucket.secondary].filter(Boolean))||[];
    const fmt=v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1}).format(v);
    checks.liveNumbers=codexWindows.length>0&&codexWindows.every((value,index)=>ui.codexNumbers[index]===fmt(value.remainingPercent));
    checks.agLiveNumbers=agWindows.length>0&&agWindows.every((value,index)=>ui.agNumbers[index]===fmt(value.remainingPercent));
    checks.liveLayout=!ui.overflow&&!ui.refreshDisabled&&ui.codexQuotaCount===codexWindows.length&&ui.agQuotaCount===agWindows.length;
    const liveState=structuredClone(state);
    const fixture=async value=>{win.webContents.send('usage:state',value);await pause();return inspect();};
    checks.bilingual=ui.title===USAGE_APP_TITLE&&['Usage remaining / 利用枠の残り','Credit balance / クレジット残高','Pin / 最前面','Refresh / 更新','Antigravity'].every(label=>ui.text.includes(label));
    ui=await fixture({data:null,refreshing:true,error:null,pinned:state.pinned,antigravity:{data:null,refreshing:true,error:null}});
    checks.loading=ui.text.includes('Checking… / 確認中…')&&ui.refreshDisabled&&!ui.codexNumbers.includes('100')&&!ui.agNumbers.includes('100');
    const networkError=usageErrorMessage(new UsageReadError('network'));
    const agError=antigravityErrorMessage(new AntigravityUsageReadError('timeout'));
    ui=await fixture({data:null,refreshing:false,error:networkError,pinned:state.pinned,antigravity:{data:null,refreshing:false,error:agError}});
    checks.missing=ui.text.includes('Unavailable / 取得不可')&&ui.text.includes(networkError)&&ui.text.includes(agError)&&ui.errorVisible&&ui.agErrorVisible;
    ui=await fixture({...liveState,error:networkError,antigravity:{...liveState.antigravity,error:agError}});
    checks.stale=ui.status.includes('Last values / 前回の値')&&ui.agStatus.includes('Last values / 前回の値')&&ui.errorVisible&&ui.agErrorVisible;
    const now=Date.now(),seconds=Math.floor(now/1000);
    const sample={
      planType:'plus',
      primary:{usedPercent:28,windowDurationMins:300,resetsAt:seconds+7200},
      secondary:{usedPercent:62,windowDurationMins:10080,resetsAt:seconds+259200},
      credits:{balance:'1250.5678'}
    };
    const agSamplePayload={
      status:'SUCCESS',
      command:{name:'usage',data:{groups:[
        {name:'Gemini Models',buckets:[
          {window:'5h',remaining_fraction:0.892,reset_time:new Date(now+14400000).toISOString()},
          {window:'weekly',remaining_fraction:0.973,reset_time:new Date(now+259200000).toISOString()}
        ]},
        {name:'Claude and GPT models',buckets:[
          {window:'5h',remaining_fraction:1},
          {window:'weekly',remaining_fraction:1}
        ]}
      ]}}
    };
    const example={
      data:normalizeUsage({rateLimits:sample},now),
      refreshing:false,
      error:null,
      pinned:true,
      antigravity:{data:normalizeAntigravityUsage(agSamplePayload,now),refreshing:false,error:null}
    };
    ui=await fixture(example);
    checks.twoWindows=ui.codexQuotaCount===2&&ui.codexNumbers.join(',')==='72,38'&&ui.credits==='1,250.56'
      &&ui.agQuotaCount===4&&ui.agNumbers.join(',')==='89.2,97.3,100,100'
      &&['5-hour window / 5時間枠','Weekly window / 週間枠','Reset / リセット'].every(label=>ui.text.includes(label))
      &&!ui.overflow;
    await capture('sample-integrated.png');
    const partial={...sample,primary:null,credits:null};
    ui=await fixture({...example,data:normalizeUsage({rateLimits:partial},now)});
    checks.oneWindow=ui.codexQuotaCount===1&&ui.credits==='Unavailable / 取得不可'
      &&ui.text.includes('Other usage windows are unavailable.')&&!ui.overflow;
    const expired={...sample,primary:{...sample.primary,usedPercent:100,resetsAt:seconds-60},credits:{balance:'0'}};
    ui=await fixture({...example,data:normalizeUsage({rateLimits:expired},now)});
    checks.expiredAndZero=ui.codexNumbers[0]==='0'&&ui.credits==='0'&&ui.text.includes('Reset passed, awaiting refresh');
    const longBalance={...sample,credits:{balance:'12345.678900'}};
    ui=await fixture({...example,data:normalizeUsage({rateLimits:longBalance},now)});
    checks.creditFormat=ui.credits==='12,345.67';
    const unlimited={...sample,credits:{unlimited:true}};
    ui=await fixture({...example,data:normalizeUsage({rateLimits:unlimited},now)});
    checks.unlimited=ui.credits==='Unlimited / 上限なし';
    publish();await pause();
    const pinned=state.pinned;await win.webContents.executeJavaScript(`document.querySelector('#pin').click()`);await pause();checks.pin=win.isAlwaysOnTop()!==pinned&&(await inspect()).pin===String(!pinned);
    await win.webContents.executeJavaScript(`document.querySelector('#pin').click()`);await pause();checks.pinRestored=win.isAlwaysOnTop()===pinned;
    await win.webContents.executeJavaScript(`document.querySelector('#hide').click()`);await pause();checks.hide=!win.isVisible();win.show();win.focus();await pause();checks.show=win.isVisible();
    const before=refreshRequests,readsBefore=successfulReads,agReadsBefore=successfulAgReads;
    await win.webContents.executeJavaScript(`document.querySelector('#refresh').click()`);await pause();
    checks.refresh=refreshRequests===before+1;
    await Promise.allSettled([codexInFlight,agInFlight]);await pause();ui=await inspect();
    const refreshedCodex=state.data?.buckets.flatMap(bucket=>[bucket.primary,bucket.secondary].filter(Boolean))||[];
    const refreshedAg=state.antigravity?.data?.buckets.flatMap(bucket=>[bucket.primary,bucket.secondary].filter(Boolean))||[];
    checks.refreshed=successfulReads>readsBefore&&successfulAgReads>agReadsBefore
      &&state.data?.status==='ready'&&!state.error&&!state.refreshing
      &&state.antigravity?.data?.status==='ready'&&!state.antigravity?.error&&!state.antigravity?.refreshing
      &&refreshedCodex.length>0&&refreshedCodex.every((value,index)=>ui.codexNumbers[index]===fmt(value.remainingPercent))
      &&refreshedAg.length>0&&refreshedAg.every((value,index)=>ui.agNumbers[index]===fmt(value.remainingPercent));
  }catch(error){failure=String(error?.message||'Verification failed').slice(0,300);}
  finally{if(state.pinned!==originalPin)togglePin();if(originalVisible){win.show();win.focus();}else win.hide();}
  publish();await pause();const ui=await inspect();
  await capture('app.png');
  await writeFile(path.join(directory,'live-verification.json'),JSON.stringify({
    observedAt:new Date().toISOString(),
    processId:process.pid,
    version:app.getVersion(),
    visible:win.isVisible(),
    windowId:win.webContents.id,
    url:win.webContents.getURL(),
    bounds:win.getBounds(),
    state,
    ui,
    checks,
    successfulReads,
    successfulAgReads,
    uiChecksPass:!failure&&Object.keys(checks).length===18&&Object.values(checks).every(Boolean),
    failure
  },null,2));
  if(process.env.CODEX_USAGE_EXIT_AFTER_VERIFY==='1')app.quit();
}

if(!app.requestSingleInstanceLock())app.quit();
else{
  app.on('second-instance',()=>{if(win){win.show();win.focus();}});
  app.whenReady().then(()=>{
    const config=getConfig();win=createUsageWindow(config);state.pinned=win.isAlwaysOnTop();
    tray=new Tray(trayImage());tray.setToolTip(USAGE_APP_TITLE);rebuildTray();
    tray.on('click',()=>win.isVisible()?win.hide():win.show());
    ipcMain.on('usage:ready',event=>{if(allowed(event))publish();});
    ipcMain.on('usage:refresh',event=>{if(allowed(event)){refreshRequests++;void refreshAll();}});
    ipcMain.on('usage:pin',event=>{if(allowed(event))togglePin();});
    ipcMain.on('usage:hide',event=>{if(allowed(event))win.hide();});
    win.on('close',event=>{if(!quitting){event.preventDefault();win.hide();}});
    win.webContents.once('did-finish-load',()=>{publish();void refreshAll();});
    globalShortcut.register('CommandOrControl+Shift+U',()=>win.isVisible()?win.hide():win.show());
    codexTimer=setInterval(()=>void refreshCodex(),300000);
    agTimer=setInterval(()=>void refreshAntigravity(),900000);
  });
  app.on('before-quit',event=>{
    if(quitting)return;
    event.preventDefault();
    quitting=true;
    clearInterval(codexTimer);
    clearInterval(agTimer);
    globalShortcut.unregisterAll();
    controller.abort();
    Promise.allSettled([codexInFlight,agInFlight]).finally(()=>app.quit());
  });
  app.on('window-all-closed',()=>{});
}
