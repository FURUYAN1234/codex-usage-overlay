import {createSettingsWindow} from './settings-window.js';
import {createAlarms} from './deluxe-alarms.js';
import {instanceHandoff} from './deluxe-instance.js';
import {windowsShortcuts} from './deluxe-shortcuts.js';
import {createDeluxe} from './deluxe-window.js';
import {readGrokUsage,normalizeGrokUsage,grokRefreshResult,GROK_TIMEOUT_MS,GROK_STARTUP_TIMEOUT_MS,GROK_RETRY_MS} from '../monitor/grok-usage.js';
import {findUpdate,prepareUpdate,acknowledgeUpdate,repository} from './app-update.js';
import {app,dialog,clipboard,ipcMain,Menu,nativeImage,shell,Tray,globalShortcut} from 'electron';
import {spawn} from 'node:child_process';
import {appendFileSync,existsSync,renameSync,statSync} from 'node:fs';
import {access,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import chokidar from 'chokidar';
import {standalone,previewProfile,existingProfile,getConfig,normalizeCollapsed,normalizeProviderOrder,PROVIDER_IDS,updateConfig} from '../config/store.js';
import {normalizeUsage,readAccountUsage,USAGE_APP_TITLE,UsageReadError,usageErrorMessage} from '../monitor/account-usage.js';
import {
  antigravityErrorMessage,
  AntigravityUsageReadError,
  normalizeAntigravityUsage,
  readAntigravityAuthFingerprint,
  readAntigravityUsage,
  resolveAntigravitySessionPaths
} from '../monitor/antigravity-usage.js';
import {createClaudeRecovery,recoveryKind,recoveryView} from '../monitor/usage-recovery.js';
import {createMuseRecovery} from '../monitor/muse-recovery.js';
import {museErrorMessage,MuseUsageReadError,normalizeMuseUsage,readMuseUsage} from '../monitor/muse-usage.js';
import {
  buildCustomStatusLineSnippet,
  buildManualSettingsSnippet,
  CLAUDE_UPDATE_COMMAND,
  claudeErrorMessage,
  ClaudeUsageReadError,
  configureClaudeStatusLine,
  launchClaudeTerminal,
  normalizeClaudeUsage,
  readClaudeUsage,
  removeClaudeStatusLine,
  resolveClaudePaths,
  toPosixPath,
  updateClaudeCli
} from '../monitor/claude-usage.js';
import {pickTraySummary,renderTrayBitmap} from './tray-badge.js';
import {createLoginManager} from './provider-login.js';
import {applyWindowMode,createUsageWindow,fitFullWindowHeight,MINI_BOUNDS} from './usage-window.js';

if(process.env.CODEX_USAGE_USER_DATA_DIR){
  app.setPath('userData',process.env.CODEX_USAGE_USER_DATA_DIR);
}

let deluxe;
const deluxeTest=Boolean(process.env.CODEX_USAGE_DELUXE_QA && (process.env.CODEX_USAGE_USER_DATA_DIR||previewProfile));
const settings=createSettingsWindow();
const startDeluxe=process.argv.includes('--deluxe')||previewProfile||
  (app.isPackaged&&!deluxeTest&&!process.env.CODEX_USAGE_VERIFY_DIR&&
   (getConfig().ui.lastMode==='deluxe'||(!getConfig().ui.lastMode&&!getConfig().ui.miniMode&&(!existingProfile||standalone))));
let grokRetryTimer,grokLoginRevision=0;
let expiryTimer,lastClaudeKind;
let win,tray,codexTimer,agTimer,museTimer,grokTimer,claudeWatcher,claudeWatchDebounce,claudeUpdateController;
let agWatcher,agWatchDebounce,agAuthPollTimer,agPostLoginTimer;
let agAuthCheckInFlight=null,lastAgAuthFingerprint=null,lastFocusCheckAt=0;
let quitting=false,verified=false,verifying=false,fixtureActive=false,lastFullHeight=null;
let collapsedTouched={codex:false,antigravity:false,muse:false,claude:false,grok:false};
const inFlight={codex:null,antigravity:null,muse:null,claude:null,grok:null};
const initialDone={codex:false,antigravity:false,muse:false,claude:false,grok:false};
const successfulReads={codex:0,antigravity:0,muse:0,claude:0,grok:0};
let refreshRequests=0;

let grokReadController;
let state={
  version:app.getVersion(),startedAt:{},signInNeeded:{},
  data:null,
  refreshing:false,
  error:null,
  pinned:true,
  maximized:false,
  antigravity:{data:null,refreshing:false,error:null},
  muse:{data:null,refreshing:false,error:null},
  grok:{data:null,refreshing:false,error:null},
  claude:{data:null,refreshing:false,error:null},
  ui:{
    providerOrder:[...PROVIDER_IDS],
    collapsed:{codex:false,antigravity:false,muse:false,claude:false,grok:false},
    miniMode:false,
    login:{},
    claudeUpdate:null
  }
};

const controller=new AbortController();
const loginOptions={
  openExternal:url=>shell.openExternal(url),
  onStateChange:(providerId,status)=>{
    if(status?.preparing)settings.result(providerId,'');
    if(providerId==='grok'&&status?.preparing){
      grokLoginRevision++;
      grokReadController?.abort();
      clearTimeout(grokRetryTimer);
      state={...state,grok:{data:null,error:null,refreshing:true}};
    }
    const nextLogin={...(state.ui.login||{})};
    if(status)nextLogin[providerId]=status;
    else delete nextLogin[providerId];
    state={...state,ui:{...state.ui,login:nextLogin}};
    publish();
  },
  onComplete:(providerId,ok,meta)=>{
    settings.result(providerId,ok?'complete':meta?.cancelled?'cancelled':'failed');
    if(providerId==='grok'){
      if(!quitting){
        grokLoginRevision++;
        void Promise.resolve(inFlight.grok).then(()=>refreshGrok(true));
      }
      return;
    }
    if(!ok&&!meta?.maybeSignedIn)return;
    // A request already in progress can belong to the previous account.
    void Promise.resolve(inFlight[providerId]).then(()=>{
      if(quitting)return;
      if(providerId==='codex')void refreshCodex();
      else if(providerId==='antigravity'){
        void refreshAntigravity();
        clearTimeout(agPostLoginTimer);
        agPostLoginTimer=setTimeout(()=>void checkAntigravityAuthAndRefresh({forceWhenError:true}),2500);
      }else if(providerId==='muse')void refreshMuse();
    });
  }
};
const loginManager=createLoginManager(loginOptions);

// Keep only coarse lifecycle events. Never log provider output, accounts or paths.
function lifecycle(event,detail=''){
  try{
    const file=path.join(app.getPath('userData'),'usage-lifecycle.log');
    const row=[new Date().toISOString(),app.getVersion(),process.pid,event,detail].join(' ').trim()+'\n';
    if(existsSync(file)&&statSync(file).size>32768)renameSync(file,file+'.previous');
    appendFileSync(file,row,{encoding:'utf8',mode:0o600});
  }catch{/* A diagnostic write must never interrupt a refresh. */}
}

function watchRenderer(window){
  let lastRecovery=0;
  window.webContents.on('render-process-gone',(_event,details)=>{
    if(quitting||window.isDestroyed())return;
    lifecycle('renderer-gone',details.reason);
    if(Date.now()-lastRecovery<30000)return;
    lastRecovery=Date.now();
    // Reuse the same local UI and in-memory state. usage:ready republishes it.
    setTimeout(()=>{
      if(!quitting&&!window.isDestroyed()&&!window.webContents.isDestroyed()&&window.webContents.isCrashed()){
        window.webContents.reload();
      }
    },350);
  });
  window.webContents.on('did-finish-load',()=>lifecycle('renderer-ready'));
}

function updateTrayAndTitle(){
  const summary=pickTraySummary(state);
  if(tray&&!tray.isDestroyed()){
    const bmp=renderTrayBitmap(summary.primaryPercent,summary.primaryProvider);
    tray.setImage(nativeImage.createFromBitmap(bmp,{width:32,height:32}));
    tray.setToolTip(summary.tooltip.slice(0,127));
  }
  if(win&&!win.isDestroyed()){
    win.setTitle(summary.windowTitle);
  }
  return summary;
}

function publish(){
  deluxe?.publish();
  settings.publish(state);
  if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed()&&!win.webContents.isCrashed()){
    const view=recoveryView(state,activeRecovery);
    lastClaudeKind=view.recovery.claude;
    if(!fixtureActive)win.webContents.send('usage:state',view);
  }
  updateTrayAndTitle();
}

function allowed(event){
  return event.sender===win?.webContents&&event.senderFrame?.url===win.webContents.getURL();
}

function togglePin(){
  state.pinned=!win.isAlwaysOnTop();
  win.setAlwaysOnTop(state.pinned);
  const config=getConfig();
  updateConfig({ui:{...config.ui,alwaysOnTop:state.pinned}});
  publish();
  rebuildTray();
}

function visibleProviderCount(){
  const visible=PROVIDER_IDS.filter(id=>!state.ui.collapsed?.[id]).length;
  return visible>0?visible:PROVIDER_IDS.length;
}

function toggleCollapse(providerId){
  if(!PROVIDER_IDS.includes(providerId))return;
  const nextCollapsed=normalizeCollapsed({...state.ui.collapsed,[providerId]:!state.ui.collapsed[providerId]});
  collapsedTouched=normalizeCollapsed({...collapsedTouched,[providerId]:true});
  state={...state,ui:{...state.ui,collapsed:nextCollapsed}};
  const config=getConfig();
  updateConfig({ui:{...config.ui,collapsed:nextCollapsed,collapsedTouched}});
  publish();
}

function autoCollapseUnsubscribed(providerId,unsubscribed){
  if(!PROVIDER_IDS.includes(providerId)||collapsedTouched[providerId])return;
  if(unsubscribed&&!state.ui.collapsed[providerId]){
    const nextCollapsed=normalizeCollapsed({...state.ui.collapsed,[providerId]:true});
    state={...state,ui:{...state.ui,collapsed:nextCollapsed}};
    if(state.ui.miniMode)applyWindowMode(win,true,lastFullHeight,visibleProviderCount());
  }else if(!unsubscribed&&state.ui.collapsed[providerId]){
    const nextCollapsed=normalizeCollapsed({...state.ui.collapsed,[providerId]:false});
    state={...state,ui:{...state.ui,collapsed:nextCollapsed}};
    if(state.ui.miniMode)applyWindowMode(win,true,lastFullHeight,visibleProviderCount());
  }
}

function moveProvider(providerId,direction,index){
  const order=normalizeProviderOrder(state.ui.providerOrder);
  const from=order.indexOf(providerId);
  const to=direction==='up'?from-1:direction==='down'?from+1:direction==='reorder'?index:null;
  if(from<0||!Number.isInteger(to)||to<0||to>=order.length||from===to)return;
  order.splice(from,1);
  order.splice(to,0,providerId);
  updateConfig({ui:{providerOrder:order}});
  state={...state,ui:{...state.ui,providerOrder:order}};
  publish();
}

function toggleMiniMode(){
  const nextMini=!state.ui.miniMode;
  state={...state,ui:{...state.ui,miniMode:nextMini}};
  const config=getConfig();
  updateConfig({ui:{...config.ui,miniMode:nextMini,lastMode:nextMini?'mini':'normal'}});
  applyWindowMode(win,nextMini,lastFullHeight,visibleProviderCount());
  publish();
  rebuildTray();
}

async function maybeVerify(){
  if(Object.values(initialDone).every(Boolean))await verifyOnce();
}

function beginRead(id){
  state.startedAt={...state.startedAt,[id]:Date.now()};
  state.signInNeeded={...state.signInNeeded,[id]:false};
}
const recoveryTimers=new Map();
function retryOnce(id,err,refresh){
  state.signInNeeded[id]=id==='muse'?err.code==='auth':err.code==='account';
  if(!['connection','timeout','network','cleanup','pending'].includes(err.code)||recoveryTimers.has(id))return;
  const timer=setTimeout(async()=>{
    if(!quitting)await refresh();
    recoveryTimers.delete(id);
  },20000);
  recoveryTimers.set(id,timer);
}
function clearRecovery(id){
  clearTimeout(recoveryTimers.get(id));
  recoveryTimers.delete(id);
}
async function refreshCodex(){
  if(inFlight.codex)return inFlight.codex;
  beginRead('codex');
  state={...state,refreshing:true};publish();
  inFlight.codex=(async()=>{
    try{const data=await readAccountUsage({signal:controller.signal});successfulReads.codex++;clearRecovery('codex');state={...state,data,error:null};}
    catch(error){retryOnce('codex',error,refreshCodex);state={...state,error:usageErrorMessage(error)};}
    finally{state={...state,refreshing:false};inFlight.codex=null;initialDone.codex=true;publish();}
    await maybeVerify();
  })();
  return inFlight.codex;
}

async function refreshAntigravity(){
  if(inFlight.antigravity)return inFlight.antigravity;
  beginRead('antigravity');
  state={...state,antigravity:{...state.antigravity,refreshing:true}};publish();
  inFlight.antigravity=(async()=>{
    try{const data=await readAntigravityUsage({signal:controller.signal,maxAttempts:1});successfulReads.antigravity++;clearRecovery('antigravity');state={...state,antigravity:{...state.antigravity,data,error:null}};}
    catch(error){retryOnce('antigravity',error,refreshAntigravity);state={...state,antigravity:{...state.antigravity,error:antigravityErrorMessage(error)}};}
    finally{state={...state,antigravity:{...state.antigravity,refreshing:false}};inFlight.antigravity=null;initialDone.antigravity=true;publish();}
    await maybeVerify();
  })();
  return inFlight.antigravity;
}

const recoverMuse=createMuseRecovery({
  current:()=>quitting||state.ui.login?.muse?.active||state.ui.updateActivity==='installing'
    ?{refreshing:true}:state.muse,
  signal:controller.signal,
  refresh:target=>refreshMuse(target),
  progress:(recovering,recoveryMessage)=>{
    state={...state,muse:{...state.muse,recovering,recoveryMessage}};
    publish();
  },
  confirm:async prompt=>{
    if(!win||win.isDestroyed()||verifying)return false;
    const {response}=await dialog.showMessageBox(win,{
      type:'question',title:'AI Usage · Muse Code',
      message:'Muse Codeを1回使って残量を取得しますか？',
      detail:'契約の利用枠を消費します。空の作業フォルダーで「'+prompt+'」を1回送ります。\n残量が届いた場合は送信を省きます。自動再送はしません。\n\nSend one prompt using your Muse Code allowance? No automatic resend.',
      buttons:['キャンセル / Cancel','1回送信 / Send once'],defaultId:0,cancelId:0,noLink:true
    });
    return response===1;
  }
});


let activeRecovery=null;
const recoverClaude=createClaudeRecovery({
  signal:controller.signal,
  eligible:()=>!quitting&&!verifying&&state.ui.updateActivity!=='installing'&&recoveryKind(state,'claude')==='claude',
  refresh:refreshClaude,
  progress:message=>{
    state.claude.recoveryMessage=message;
    publish();
  },
  confirm:async prompt=>{
    if(!win||win.isDestroyed()||verifying)return false;
    const {response}=await dialog.showMessageBox(win,{
      type:'question',title:'AI Usage · Claude Code',
      message:'Claude Code の契約枠を使って残量を更新しますか？',
      detail:'空の作業フォルダーで端末を開き、「'+prompt+'」を1回送ります。初回は端末に確認が出る場合があります。使用履歴が残ることがあります。自動再送はしません。\n\nOpen Claude Code and use your subscription for one prompt? No automatic resend.',
      buttons:['キャンセル / Cancel','1回送信 / Send once'],defaultId:0,cancelId:0,noLink:true
    });
    return response===1;
  }
});
async function recoverUsage(id){
  if(activeRecovery||verifying||updateBlocked()||state.ui.updateActivity==='installing')return;
  const kind=recoveryKind(state,id);
  if(!kind)return;
  activeRecovery=id;publish();
  try{
    if(kind==='muse')await recoverMuse();
    else if(kind==='claude')await recoverClaude();
    else{
      await ({codex:refreshCodex,antigravity:refreshAntigravity,muse:refreshMuse,claude:refreshClaude,grok:refreshGrok})[id]();
      if(!quitting&&kind==='login'&&recoveryKind(state,id)==='login')startProviderLogin(id);
    }
  }finally{activeRecovery=null;if(!quitting)publish();}
}

async function refreshMuse(target){
  if(inFlight.muse)return inFlight.muse;
  beginRead('muse');
  if(!state.muse.recovering)state.muse.recoveryMessage='';
  state={...state,muse:{...state.muse,refreshing:true}};publish();
  inFlight.muse=(async()=>{
    try{
      const data=await readMuseUsage({target,signal:controller.signal});
      if(data.status==='pending'){
        retryOnce('muse',{code:'pending'},refreshMuse);
      }else{
        if(data.status==='ready')successfulReads.muse++;
        clearRecovery('muse');
      }
      state={...state,muse:{...state.muse,data,error:null}};
      autoCollapseUnsubscribed('muse',data?.status==='unavailable');
    }catch(error){retryOnce('muse',error,refreshMuse);
      const previous=state.muse.data?.status==='ready'&&!state.signInNeeded.muse?state.muse.data:null;
      state={...state,muse:{...state.muse,data:previous,error:museErrorMessage(error)}};
      if(error instanceof MuseUsageReadError&&error.code==='missing'){
        autoCollapseUnsubscribed('muse',true);
      }
    }finally{state={...state,muse:{...state.muse,refreshing:false}};inFlight.muse=null;initialDone.muse=true;publish();}
    await maybeVerify();
  })();
  return inFlight.muse;
}

async function refreshGrok(afterLogin=false,isRetry=false){
  if(quitting||state.ui.login?.grok?.active)return;
  if(inFlight.grok)return inFlight.grok;
  beginRead('grok');
  clearTimeout(grokRetryTimer);
  grokRetryTimer=null;
  const revision=grokLoginRevision;
  const previous=state.grok.data?.status==='ok'?state.grok.data:null;
  state={...state,grok:{data:previous,refreshing:true,error:null}};publish();
  inFlight.grok=(async()=>{
    try{
      grokReadController=new AbortController();
      const data=await readGrokUsage({
        signal:grokReadController.signal,
        startupTimeoutMs:isRetry?GROK_TIMEOUT_MS:GROK_STARTUP_TIMEOUT_MS,
        onProgress:stage=>{
          if(quitting||revision!==grokLoginRevision)return;
          state={...state,grok:{...state.grok,stage}};publish();
        }
      });
      if(quitting||revision!==grokLoginRevision)return;
      if(data.status==='ok')successfulReads.grok++;
      const {retry,slice}=grokRefreshResult(previous,data,{afterLogin,isRetry});
      if(retry){
        grokRetryTimer=setTimeout(()=>{
          if(revision===grokLoginRevision)void refreshGrok(afterLogin,true);
        },GROK_RETRY_MS);
      }
      state={...state,grok:slice};
      autoCollapseUnsubscribed('grok',data.status==='missing');
    }finally{
      grokReadController=null;
      if(revision===grokLoginRevision)state.grok.refreshing=false;
      inFlight.grok=null;initialDone.grok=true;if(!quitting)publish();
    }
    if(!quitting)await maybeVerify();
  })();
  return inFlight.grok;
}

async function refreshClaude(){
  if(inFlight.claude)return inFlight.claude;
  beginRead('claude');
  if(activeRecovery!=='claude')state.claude.recoveryMessage='';
  state={...state,claude:{...state.claude,refreshing:true}};publish();
  inFlight.claude=(async()=>{
    try{const data=await readClaudeUsage({signal:controller.signal});successfulReads.claude++;state={...state,claude:{...state.claude,data,error:null}};}
    catch(error){state={...state,claude:{...state.claude,error:claudeErrorMessage(error)}};}
    finally{state={...state,claude:{...state.claude,refreshing:false}};inFlight.claude=null;initialDone.claude=true;publish();rebuildTray();}
    await maybeVerify();
  })();
  return inFlight.claude;
}

async function handleClaudeSetup(){
  try{
    const result=await configureClaudeStatusLine();
    settings.result('claude',result.ok?'changed':result.reason==='custom_existing'?'custom':'failed');
    if(!result.ok&&result.reason==='custom_existing'){
      state={...state,claude:{...state.claude,error:claudeErrorMessage(new ClaudeUsageReadError('custom_existing'))}};
      publish();
    }else{
      state={...state,claude:{...state.claude,error:null}};
    }
  }catch(error){
    settings.result('claude','failed');
    state={...state,claude:{...state.claude,error:claudeErrorMessage(error instanceof ClaudeUsageReadError?error:new ClaudeUsageReadError('setup_failed'))}};
    publish();
  }
  await refreshClaude();
}

async function handleClaudeRemove(){
  try{
    const result=await removeClaudeStatusLine();
    settings.result('claude',result.ok?'changed':result.reason==='custom_existing'?'custom':'failed');
    if(!result.ok&&result.reason==='custom_existing'){
      state={...state,claude:{...state.claude,error:claudeErrorMessage(new ClaudeUsageReadError('custom_existing'))}};
      publish();
    }else{
      state={...state,claude:{...state.claude,data:null,error:null}};
    }
  }catch(error){
    settings.result('claude','failed');
    state={...state,claude:{...state.claude,error:claudeErrorMessage(error instanceof ClaudeUsageReadError?error:new ClaudeUsageReadError('remove_failed'))}};
    publish();
  }
  await refreshClaude();
}

async function handleClaudeUpdate(){
  if(state.ui.updateActivity==='installing')return;
  if(claudeUpdateController)return;
  claudeUpdateController=new AbortController();
  state={...state,claude:{...state.claude,error:null},ui:{...state.ui,claudeUpdate:{active:true,phase:'updating'}}};
  publish();
  try{
    const res=await updateClaudeCli({signal:claudeUpdateController.signal});
    // statusLine が未設定ならこのタイミングで自動設定まで完了させる
    await configureClaudeStatusLine().catch(()=>{});
    claudeUpdateController=null;
    state={...state,ui:{...state.ui,claudeUpdate:{active:true,phase:'restarting',version:res.cli?.version||null}}};
    publish();
    await refreshClaude();
    if(!process.env.CODEX_USAGE_VERIFY_DIR&&!quitting){
      setTimeout(async()=>{
        quitting=true;
        clearInterval(codexTimer);
        clearInterval(agTimer);
        clearInterval(expiryTimer);clearInterval(museTimer);clearInterval(grokTimer);clearTimeout(grokRetryTimer);
        clearTimeout(claudeWatchDebounce);
        globalShortcut.unregisterAll();
        loginManager.cancelAll();
        controller.abort();
        if(claudeWatcher)await claudeWatcher.close().catch(()=>{});
        app.releaseSingleInstanceLock();
        lifecycle('claude-update-relaunch');
        app.relaunch();
        app.exit(0);
      },700);
    }else{
      state={...state,ui:{...state.ui,claudeUpdate:null}};
      publish();
    }
  }catch(error){
    const cancelled=error instanceof ClaudeUsageReadError&&error.code==='cancelled';
    const errMsg=cancelled?null:claudeErrorMessage(error);
    claudeUpdateController=null;
    state={
      ...state,
      claude:{...state.claude,error:errMsg},
      ui:{...state.ui,claudeUpdate:null}
    };
    publish();
  }
}

function cancelClaudeUpdate(){
  if(!claudeUpdateController)return;
  claudeUpdateController.abort();
}

async function checkAntigravityAuthAndRefresh({forceWhenError=true}={}){
  if(quitting||verifying||agAuthCheckInFlight||inFlight.antigravity)return;
  agAuthCheckInFlight=(async()=>{
    try{
      const status=await readAntigravityAuthFingerprint({signal:controller.signal});
      if(!status||quitting)return;
      const prev=lastAgAuthFingerprint;
      lastAgAuthFingerprint=status.fingerprint;
      const changed=prev!==null&&prev!==status.fingerprint;
      const needsRecover=forceWhenError&&status.signedIn&&(Boolean(state.antigravity.error)||!state.antigravity.data);
      if(changed||needsRecover){
        await refreshAntigravity();
      }
    }finally{
      agAuthCheckInFlight=null;
    }
  })();
  return agAuthCheckInFlight;
}

function startAntigravityWatcher(){
  if(quitting)return;
  const targets=resolveAntigravitySessionPaths();
  const scheduleCheck=()=>{
    if(quitting||verifying)return;
    clearTimeout(agWatchDebounce);
    agWatchDebounce=setTimeout(()=>void checkAntigravityAuthAndRefresh({forceWhenError:true}),500);
  };
  try{
    agWatcher=chokidar.watch(targets,{
      ignoreInitial:true,
      depth:0,
      awaitWriteFinish:{stabilityThreshold:250,pollInterval:80}
    });
    agWatcher.on('add',scheduleCheck);
    agWatcher.on('change',scheduleCheck);
    agWatcher.on('unlink',scheduleCheck);
    agWatcher.on('error',()=>{});
  }catch{}
  // 未ログイン・エラー中やログイン待機中のみ 15 秒間隔で軽量な認証変化検知を行い、サインイン完了を自動反映する
  agAuthPollTimer=setInterval(()=>{
    if(quitting||verifying)return;
    const watching=Boolean(state.signInNeeded.antigravity||state.ui.login?.antigravity?.active);
    if(watching)void checkAntigravityAuthAndRefresh({forceWhenError:true});
  },15000);
}

function handleWindowReturn(){
  if(quitting||verifying)return;
  const now=Date.now();
  if(now-lastFocusCheckAt<12000)return;
  lastFocusCheckAt=now;
  // サインイン・アカウント切替後に画面へ戻ったタイミングで自動検知＆再取得
  void checkAntigravityAuthAndRefresh({forceWhenError:true});
  if(state.signInNeeded.codex)void refreshCodex();
  if(state.signInNeeded.muse)void refreshMuse();
}

async function startClaudeWatcher(){
  const paths=resolveClaudePaths();
  await mkdir(paths.baseDir,{recursive:true}).catch(()=>{});
  if(quitting)return;
  const scheduleRefresh=()=>{
    if(quitting)return;
    clearTimeout(claudeWatchDebounce);
    claudeWatchDebounce=setTimeout(()=>void refreshClaude(),200);
  };
  claudeWatcher=chokidar.watch([paths.cachePath,paths.settingsPath],{
    ignoreInitial:true,
    awaitWriteFinish:{stabilityThreshold:150,pollInterval:50}
  });
  claudeWatcher.on('add',scheduleRefresh);
  claudeWatcher.on('change',scheduleRefresh);
  claudeWatcher.on('unlink',scheduleRefresh);
  claudeWatcher.on('error',()=>{});
}

async function refreshAll(){
  await Promise.allSettled([refreshCodex(),refreshAntigravity(),refreshMuse(),refreshClaude(),refreshGrok()]);
}

const currentMainDir=path.dirname(fileURLToPath(import.meta.url));
const MANUAL_PDF_FILENAME='AI_Usage_Manual_JA_EN.pdf';
const MANUAL_PDF_FALLBACK_URL='https://github.com/FURUYAN1234/codex-usage-overlay/blob/main/docs/AI_Usage_Manual_JA_EN.pdf';

async function resolveWindowsPdfBrowser(){
  if(process.platform!=='win32')return null;
  const pf=process.env.ProgramFiles||'C:\\Program Files';
  const pf86=process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)';
  const localAppData=process.env.LOCALAPPDATA||'';
  const candidates=[
    path.join(pf86,'Microsoft','Edge','Application','msedge.exe'),
    path.join(pf,'Microsoft','Edge','Application','msedge.exe'),
    path.join(pf,'Google','Chrome','Application','chrome.exe'),
    path.join(pf86,'Google','Chrome','Application','chrome.exe'),
    ...(localAppData?[path.join(localAppData,'Google','Chrome','Application','chrome.exe')]:[])
  ];
  for(const exe of candidates){
    try{await access(exe);return exe;}catch{}
  }
  return null;
}

async function openManualPdf(){
  const candidates=[
    path.join(path.dirname(process.execPath),'docs',MANUAL_PDF_FILENAME),
    path.resolve(currentMainDir,'..','..','docs',MANUAL_PDF_FILENAME)
  ];
  for(const pdfPath of candidates){
    try{
      await access(pdfPath);
      const browser=await resolveWindowsPdfBrowser();
      if(browser){
        const fileUrl=pathToFileURL(pdfPath).href;
        const child=spawn(browser,['--new-window',fileUrl],{detached:true,windowsHide:false,stdio:'ignore'});
        child.unref?.();
        return true;
      }
      const err=await shell.openPath(pdfPath);
      if(!err)return true;
    }catch{ /* 次候補へ */ }
  }
  await shell.openExternal(MANUAL_PDF_FALLBACK_URL).catch(()=>{});
  return false;
}

const appVersion=app.getVersion();
const installDir=standalone?process.env.PORTABLE_EXECUTABLE_FILE:path.dirname(process.execPath);
const updateMarker=process.argv.find(a=>a.startsWith('--ai-usage-updated='))?.split('=')[1];
const rollback=process.argv.includes('--ai-usage-rollback');
const portable=app.isPackaged&&!previewProfile&&process.platform==='win32'&&process.arch==='x64'&&
  (standalone?path.isAbsolute(installDir)&&path.extname(installDir).toLowerCase()==='.exe':
   path.basename(process.execPath)==='Codex Usage.exe'&&existsSync(path.join(installDir,'SHA256SUMS.json')));
let updating=false,postponedVersion='',postponedUntil=0,recheckTimer;
function scheduleUpdateCheck(ms){
  clearTimeout(recheckTimer);
  recheckTimer=setTimeout(()=>void checkAppUpdate(),ms);
  recheckTimer.unref();
}
function updateBlocked(){
  return quitting||deluxe?.councilOpen()||Boolean(activeRecovery)||state.muse.recovering||state.ui.claudeUpdate?.active||Object.values(state.ui.login||{}).some(entry=>entry?.active);
}
function setAppAuto(enable){
  if(updating||!portable)return;
  updateConfig({autoInstallUpdates:enable,updatePreferenceSet:true});
  state.ui.autoInstall=enable;
  publish();
  rebuildTray();
}
function updateNotice(message,detail,type='info'){
  return dialog.showMessageBox(settings.window||deluxe?.window||win,{type,title:'AI Usage v'+appVersion,message,detail,buttons:['OK']});
}
async function checkAppUpdate(manual=false){
  if(updating||quitting||process.env.CODEX_USAGE_VERIFY_DIR)return;
  if(!portable){
    if(manual)void shell.openExternal(repository);
    return;
  }
  if(!manual&&updateBlocked()){scheduleUpdateCheck(60000);return;}
  updating=true;
  let phase='checking',committed=false;
  const busy=value=>{state.ui.updateActivity=value;publish();};
  busy(phase);
  try{
    const asset=await findUpdate(appVersion,standalone);
    if(quitting)return;
    if(!asset){
      if(manual)await updateNotice('最新版です / Up to date','AI Usage v'+appVersion);
      return;
    }
    if(!manual&&asset.version===postponedVersion&&Date.now()<postponedUntil)return;
    if(updateBlocked()){
      if(!manual)scheduleUpdateCheck(60000);
      if(manual)await updateNotice('処理中です / Busy','合議画面を閉じ、認証や更新が終わったら、もう一度お試しください。');
      return;
    }
    if(manual||!state.ui.autoInstall){
      const choice=await dialog.showMessageBox(settings.window||deluxe?.window||win,{
        type:'info',title:'AI Usage',message:'AI Usage v'+asset.version+' を利用できます',
        detail:'v'+appVersion+' → v'+asset.version+'  ·  '+Math.ceil(asset.size/1048576)+' MB\n公式GitHubからWindows版を取得し、整合性を確認して再起動します。設定は引き継がれます。\nDownload, verify and restart with your settings.',
        buttons:['更新して再起動 / Update','後で / Later'],cancelId:1,defaultId:0,
        checkboxLabel:'次回から自動適用 / Install future updates automatically',checkboxChecked:state.ui.autoInstall
      });
      if(choice.response!==0||quitting){
        postponedVersion=asset.version;
        postponedUntil=Date.now()+24*60*60*1000;
        return;
      }
      updateConfig({autoInstallUpdates:choice.checkboxChecked,updatePreferenceSet:true});
      state.ui.autoInstall=choice.checkboxChecked;
      rebuildTray();
    }
    if(updateBlocked()){scheduleUpdateCheck(60000);return;}
    phase='installing';
    busy(phase);
    await prepareUpdate({install:installDir,current:appVersion,asset,canCommit:()=>!updateBlocked()});
    committed=true;
    lifecycle('update-restart');
    app.quit();
  }catch(error){
    if(!quitting&&error?.message==='busy'){
      scheduleUpdateCheck(60000);
      return;
    }
    lifecycle('update-failed',phase);
    if(!quitting&&(manual||phase==='installing')){
      if(phase==='checking'){
        await updateNotice('更新を確認できません / Check failed','現在の版をそのまま使えます。しばらくしてから再度お試しください。','warning');
      }else{
        const result=await dialog.showMessageBox(settings.window||deluxe?.window||win,{
          type:'warning',title:'AI Usage v'+appVersion,message:'更新を見送りました / Update skipped',
          detail:'現在の版を引き続き使えます。通信、保存先の書き込み権限、PCの実行制限を確認してください。配布元に手動更新の手順があります。\nCheck your connection, write access and PC policies. See GitHub for manual update instructions.',
          buttons:['閉じる / Close','GitHubで手順を見る / Instructions'],cancelId:0,defaultId:0
        });
        if(result.response===1)void shell.openExternal(repository);
      }
    }
  }finally{
    if(!committed){updating=false;if(!quitting)busy(null);}
  }
}
function startAppUpdates(){
  if(process.env.CODEX_USAGE_VERIFY_DIR||!portable)return;
  setInterval(()=>void checkAppUpdate(),6*60*60*1000).unref();
  if(rollback){
    setAppAuto(false);
    void updateNotice('旧版に戻しました / Restored previous version','新版の起動を確認できなかったため、自動適用をオフにしました。','warning');
  }else if(updateMarker){
    void acknowledgeUpdate(installDir,appVersion,updateMarker).catch(()=>lifecycle('update-ack-failed'));
  }else{
    scheduleUpdateCheck(3500);
  }
}

function startProviderLogin(providerId,keepMode=false){
  if(state.muse.recovering||activeRecovery==='claude'||state.ui.updateActivity==='installing'){
    if(keepMode)settings.result(providerId,'busy');
    return;
  }
  if(!['codex','antigravity','muse','grok'].includes(providerId))return;
  if(!keepMode&&win&&!win.isDestroyed()){
    if(state.ui.miniMode)toggleMiniMode();
    if(state.ui.collapsed?.[providerId])toggleCollapse(providerId);
    win.show();
    win.focus();
  }
  void loginManager.start(providerId).then(started=>{
    if(!started&&keepMode)settings.result(providerId,'missing');
    if(!started&&providerId==='grok')void refreshGrok();
  });
}

function buildCommonMenuItems(){
  const claudeIntegration=state.claude?.data?.integration;
  const claudeItems=[];
  if(claudeIntegration?.managed){
    claudeItems.push({label:'Claude statusLine: Disable / Claude連携を解除',click:()=>void handleClaudeRemove()});
  }else if(claudeIntegration?.mode==='unconfigured'){
    claudeItems.push({label:'Claude statusLine: Enable / Claude連携を設定',click:()=>void handleClaudeSetup()});
  }
  return [
    {label:'Check for updates / アプリの更新を確認',click:()=>void checkAppUpdate(true)},
    ...(portable?[{label:'Auto-install / アプリ更新を自動適用',type:'checkbox',checked:Boolean(state.ui.autoInstall),click:item=>setAppAuto(item.checked)}]:[]),
    {label:'Manual PDF / マニュアルPDFを開く',click:()=>void openManualPdf()},
    {
      label:'Re-sign in / 再ログイン（アカウント切替）',
      submenu:[
        {label:'Codex',click:()=>startProviderLogin('codex')},
        {label:'Antigravity',click:()=>startProviderLogin('antigravity')},
        {label:'Muse Code',click:()=>startProviderLogin('muse')},
        {label:'Grok Build',click:()=>startProviderLogin('grok')}
      ]
    },
    ...claudeItems
  ];
}

function openAppMenu(){
  if(!win||win.isDestroyed())return;
  const menu=Menu.buildFromTemplate([
    ...buildCommonMenuItems(),
    {type:'separator'},
    {label:'Refresh now / 今すぐ更新',click:()=>void refreshAll()},
    {label:'Center window / 画面中央に戻す',click:()=>{win.center();win.show();win.focus();}},
    {type:'separator'},
    {label:'Quit / 終了',click:()=>app.quit()}
  ]);
  menu.popup({window:win});
}

function showAndFocusWindow(){
  if(deluxe?.window){deluxe.close('normal');return}
  if(!win||win.isDestroyed())return;
  if(win.webContents.isCrashed())win.webContents.reload();
  if(win.isMinimized())win.restore();
  win.show();
  win.focus();
}

function toggleWindowVisibility(){
  settings.window?.close();
  if(deluxe?.window){deluxe.close('hide');return}
  if(!win||win.isDestroyed())return;
  if(win.isMinimized()||!win.isVisible())showAndFocusWindow();
  else win.hide();
}

let trayLanguage='ja';
function localMenu(rows){
  return rows.map(row=>({...row,...(row.label?{label:row.label.split(' / ')[trayLanguage==='en'?0:1]||row.label}:{}),...(row.submenu?{submenu:localMenu(row.submenu)}:{})}));
}
function showMode(mode){
  settings.window?.close();
  if(deluxe?.window){deluxe.close(mode);return}
  if(state.ui.miniMode!==(mode==='mini'))toggleMiniMode();
  showAndFocusWindow();
}
function rebuildTray(){
  if(!tray||tray.isDestroyed())return;
  tray.setContextMenu(Menu.buildFromTemplate(localMenu([
    {label:'Mini / 小型',click:()=>showMode('mini')},
    {label:'Standard / 標準',click:()=>showMode('normal')},
    {label:'Deluxe / デラックス',click:()=>deluxe.open()},
    {label:'Refresh now / 今すぐ更新',click:()=>void refreshAll()},
    ...buildCommonMenuItems(),
    {label:'Always on top / 常に手前に表示',type:'checkbox',checked:state.pinned,click:togglePin},
    {label:'Center window / 画面中央に戻す',click:()=>{if(win.isMinimized())win.restore();win.center();win.show();win.focus();}},
    {type:'separator'},
    {label:'Quit / 終了',click:()=>app.quit()}
  ])));
}

async function verifyOnce(){
  const directory=process.env.CODEX_USAGE_VERIFY_DIR;
  if(!directory||verified||!win||!win.isVisible()||settings.window)return;
  verified=true;verifying=true;await mkdir(directory,{recursive:true});
  const pause=()=>new Promise(resolve=>setTimeout(resolve,140));
  const inspect=()=>win.webContents.executeJavaScript(`({
    recoveryIds:[...document.querySelectorAll('button[id^="recover-"]')].map(b=>b.id),
    title:document.title,
    text:document.body.innerText,
    overflow:[document.documentElement,...document.querySelectorAll('main,header,footer,.quota,.mini-bar')].some(e=>!e.hidden&&e.offsetParent!==null&&e.scrollWidth>e.clientWidth),
    refreshDisabled:document.querySelector('#refresh').disabled,
    order:[...document.querySelectorAll('.provider-section')].map(e=>e.dataset.provider),
    collapsed:[...document.querySelectorAll('.provider-section.collapsed')].map(e=>e.dataset.provider),
    miniVisible:!document.querySelector('#mini-bar').hidden,
    miniChips:[...document.querySelectorAll('.mini-gauge')].map(e=>e.textContent.trim()),
    codexNumbers:[...document.querySelectorAll('#buckets .number')].map(e=>e.textContent),
    agNumbers:[...document.querySelectorAll('#antigravity-buckets .number')].map(e=>e.textContent),
    museNumbers:[...document.querySelectorAll('#muse-buckets .number')].map(e=>e.textContent),
    grokNumbers:[...document.querySelectorAll('#grok-buckets .number')].map(e=>e.textContent),
    claudeNumbers:[...document.querySelectorAll('#claude-buckets .number')].map(e=>e.textContent),
    credits:document.querySelector('#credits')?.textContent||'',
    errorVisible:!document.querySelector('#error')?.hidden,
    pin:document.querySelector('#pin').getAttribute('aria-pressed')
  })`);
  const capture=async name=>writeFile(path.join(directory,name),(await win.capturePage()).toPNG());
  const checks={};let failure=null;
  const originalPin=state.pinned,originalVisible=win.isVisible(),originalUi=structuredClone(state.ui);
  try{
    await pause();let ui=await inspect();
    const fmt=v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1}).format(v);
    const codexWin=state.data?.buckets.flatMap(b=>[b.primary,b.secondary].filter(Boolean))||[];
    const agWin=state.antigravity?.data?.buckets.flatMap(b=>[b.primary,b.secondary].filter(Boolean))||[];
    checks.liveCodexAndAg=codexWin.length>0&&codexWin.every((v,i)=>ui.codexNumbers[i]===fmt(v.remainingPercent))
      &&agWin.length>0&&agWin.every((v,i)=>ui.agNumbers[i]===fmt(v.remainingPercent));
    const liveGrok=state.grok?.data;
    checks.liveGrok=liveGrok?.status==='ok'
      ?ui.grokNumbers[0]===fmt(liveGrok.buckets[0].primary.remainingPercent)
      :liveGrok?.status==='signed-out'||liveGrok?.status==='missing';
    const museMatches=page=>{
      const data=state.muse.data;
      // A first-use CLI may explicitly report server_sent_no_usage. Require the
      // matching empty state and recovery control. Never count it as a quota read.
      if(data?.status==='pending')return data.reason==='server_sent_no_usage'&&
        !state.muse.error&&data.buckets.length===0&&page.museNumbers.length===0&&
        page.text.includes('利用枠の反映待ち')&&page.text.includes('残量を復旧')&&
        !page.text.includes('Museにログイン')&&!page.text.includes('未契約');
      if(data?.status!=='ready')return false;
      const numbers=data.buckets.flatMap(b=>[b.primary,b.secondary].filter(Boolean)).map(b=>fmt(b.remainingPercent));
      return numbers.length>0&&page.museNumbers.join(',')===numbers.join(',')&&(!data.plan||page.text.includes(data.plan));
    };
    checks.liveMuse=museMatches(ui);
    checks.liveLayout=!ui.overflow&&!ui.refreshDisabled&&ui.order.join(',')==='codex,antigravity,muse,claude,grok';

    checks.versionAndManual=ui.text.includes('v'+app.getVersion())&&await win.webContents.executeJavaScript(`(()=>{
      const b=document.querySelector('#manual');
      return b.getBoundingClientRect().width>0&&b.getAttribute('aria-label')==='マニュアル'&&!b.disabled;
    })()`);
    const before={...successfulReads};
    const previousMuseTime=state.muse.data?.updatedAt;
    const pressedAt=Date.now();
    await win.webContents.executeJavaScript("document.querySelector('#refresh').click()");
    await new Promise(resolve=>setTimeout(resolve,1600));
    const during=await inspect();
    checks.refreshResponsive=refreshRequests===1&&!during.refreshDisabled&&!during.overflow;
    while(Object.values(inFlight).some(Boolean)&&Date.now()-pressedAt<GROK_STARTUP_TIMEOUT_MS+5000)await pause();
    await pause();
    ui=await inspect();
    const museUpdated=state.muse.data?.status==='pending'
      ? Date.parse(state.muse.data.updatedAt)>=pressedAt&&state.muse.data.updatedAt!==previousMuseTime
      : successfulReads.muse>before.muse;
    checks.liveManualRefresh=museUpdated&&['codex','antigravity','grok'].every(id=>successfulReads[id]>before[id])
      &&museMatches(ui)&&!state.muse.error&&!state.muse.refreshing
      &&!ui.refreshDisabled&&!state.grok.refreshing&&!state.grok.error&&!state.error&&!state.antigravity.error;
    const liveState=structuredClone(state);
    const fixture=async value=>{
      // A late live refresh must not overwrite the simulated state during inspection.
      fixtureActive=true;
      try{
        win.webContents.send('usage:state',recoveryView(value,null));
        await pause();
        return await inspect();
      }finally{fixtureActive=false;}
    };
    const now=Date.now(),sec=Math.floor(now/1000);
    const sampleCodex=normalizeUsage({rateLimits:{
      planType:'pro',
      primary:{usedPercent:28,windowDurationMins:300,resetsAt:sec+7200},
      secondary:{usedPercent:62,windowDurationMins:10080,resetsAt:sec+259200},
      credits:{balance:'1250.5678'}
    }},now);
    const sampleAg=normalizeAntigravityUsage({status:'SUCCESS',command:{name:'usage',data:{groups:[
      {name:'Gemini Models',buckets:[
        {window:'5h',remaining_fraction:0.86,reset_time:new Date(now+14400000).toISOString()},
        {window:'weekly',remaining_fraction:0.96,reset_time:new Date(now+259200000).toISOString()}
      ]},
      {name:'Claude and GPT models',buckets:[
        {window:'5h',remaining_fraction:1},
        {window:'weekly',remaining_fraction:1}
      ]}
    ]}}},now);
    const sampleMuse=normalizeMuseUsage({schemaVersion:1,allowance:{
      tier:'pro',
      window:{usedPercent:18,resetsAtMs:now+10800000,windowDurationMins:300},
      weekly:{usedPercent:35,resetsAtMs:now+345600000}
    }},now);
    const sampleClaude=normalizeClaudeUsage({
      rate_limits:{
        five_hour:{used_percentage:24,resets_at:sec+9000},
        seven_day:{used_percentage:41,resets_at:sec+432000}
      }
    },{now,integration:{mode:'managed',managed:true,hasCustom:false}});

    const allFive={version:app.getVersion(),
      data:sampleCodex,refreshing:false,error:null,pinned:true,
      antigravity:{data:sampleAg,refreshing:false,error:null},
      muse:{data:sampleMuse,refreshing:false,error:null},
      grok:{data:normalizeGrokUsage({status:'ok',plan:'Pro',period:'weekly',usedPercent:43,resetsAt:new Date(Date.now()+3600000).toISOString()}),refreshing:false,error:null},
      claude:{data:sampleClaude,refreshing:false,error:null},
      ui:{providerOrder:[...PROVIDER_IDS],collapsed:{codex:false,antigravity:false,muse:false,claude:false,grok:false},miniMode:false}
    };
    ui=await fixture(allFive);
    checks.noRecoveryWhenHealthy=ui.recoveryIds.length===0;
    const expiredClaude=structuredClone(sampleClaude);
    expiredClaude.integration.cli={status:'supported',supported:true};
    expiredClaude.buckets[0].primary.resetsAt=sec-10;
    const faultUi=await fixture({...allFive,error:'Connection interrupted',
      antigravity:{...allFive.antigravity,error:'Network timeout'},
      muse:{data:normalizeMuseUsage({schemaVersion:1,allowance:null,reason:'server_sent_no_usage'})},
      claude:{...allFive.claude,data:expiredClaude},
      grok:{data:{status:'unknown',message:'Timeout',buckets:[]}}});
    checks.allRecoveryButtons=PROVIDER_IDS.every(id=>faultUi.recoveryIds.includes('recover-'+id))&&!faultUi.overflow;
    expiredClaude.updatedAt=new Date(now-86400000).toISOString();
    const resetUi=await fixture({...allFive,claude:{...allFive.claude,data:expiredClaude}});
    const previousSession=new Date(expiredClaude.updatedAt);
    checks.claudeRecovery=resetUi.recoveryIds.join()==='recover-claude'&&resetUi.text.includes('確認後に1回')&&resetUi.text.includes('前回 · '+(previousSession.getMonth()+1)+'/'+previousSession.getDate()+' ')&&!resetUi.overflow;
    const {checkStandardPalette}=await import('./deluxe-check.js');
    checks.quotaContrast=await checkStandardPalette(win,directory,'quota');
    await capture('sample-claude-recovery.png');
    const signedOut=await fixture({...allFive,error:'Sign in',signInNeeded:{codex:true,antigravity:true,muse:true},
      antigravity:{error:'Sign in'},muse:{error:'Sign in'},grok:{data:{status:'signed-out',buckets:[]}}});
    checks.authRecoveryRoutes=['codex','antigravity','muse','grok'].every(id=>signedOut.recoveryIds.includes('recover-'+id))
      &&signedOut.text.includes('Codexにログイン')&&!signedOut.text.includes('確認後に1回');
    const custom=await fixture({...allFive,claude:{data:{status:'setup_custom',integration:{hasCustom:true},buckets:[]}}});
    checks.guideContrast=await checkStandardPalette(win,directory,'guide');
    const low=normalizeUsage({rateLimits:{
      primary:{usedPercent:85,windowDurationMins:300,resetsAt:sec+7200},
      secondary:{usedPercent:96,windowDurationMins:10080,resetsAt:sec+259200}
    }},now);
    await fixture({...allFive,data:low});
    checks.lowContrast=await checkStandardPalette(win,directory,'low');
    await fixture({...allFive,data:low,grok:{data:{status:'unknown',buckets:[]}},
      ui:{...allFive.ui,collapsed:{codex:true,grok:true}}});
    checks.lowCollapsedContrast=await checkStandardPalette(win,directory,'low-collapsed');
    checks.claudeSetupPreserved=custom.text.includes('既存設定保護')&&!custom.text.includes('確認後に1回');
    const isolated=await fixture({...allFive,error:'Connection interrupted'});
    checks.retryOnlyOnFailure=isolated.recoveryIds.join()==='recover-codex'&&isolated.text.includes('このサービスだけ再照会');
    checks.errorContrast=await checkStandardPalette(win,directory,'retry');
    const startingUi=await fixture({...allFive,grok:{...allFive.grok,refreshing:true,stage:'service-starting'}});
    checks.grokWaiting=startingUi.text.includes('サービス起動待ち')&&startingUi.text.includes('前回 ')
      &&startingUi.grokNumbers[0]==='57'&&!startingUi.text.includes('Grok Buildにログイン')&&!startingUi.overflow;
    const stale=grokRefreshResult(allFive.grok.data,{status:'unknown',message:'残量取得がタイムアウトしました。'});
    const staleUi=await fixture({...allFive,grok:stale.slice});
    checks.grokRetryNotice=staleUi.text.includes('前回の値')&&staleUi.text.includes('20秒後に再試行')
      &&staleUi.grokNumbers[0]==='57'&&!staleUi.text.includes('Grok Buildにログイン')&&!staleUi.overflow;
    await capture('sample-grok-retry.png');
    const pendingMuse=normalizeMuseUsage({schemaVersion:1,allowance:null,reason:'server_sent_no_usage'});
    const museWait=await fixture({...allFive,muse:{data:pendingMuse,refreshing:false,error:null}});
    checks.museFirstUse=museWait.text.includes('残量を復旧')&&museWait.text.includes('利用枠の反映待ち')&&!museWait.text.includes('Museにログイン')
      &&!museWait.text.includes('未契約')&&!museWait.museNumbers.length&&!museWait.overflow;
    await capture('sample-muse-wait.png');
    const museAuth=await fixture({...allFive,signInNeeded:{muse:true},muse:{data:null,refreshing:false,error:'Sign in'}});
    checks.museLogin=museAuth.text.includes('Museにログイン')&&!museAuth.overflow;
    const authFixture=await fixture({...allFive,grok:{data:{status:'signed-out',message:'Sign in',buckets:[]},refreshing:false,error:null}});
    checks.grokLogin=authFixture.text.includes('Grok Buildにログイン')&&!authFixture.text.includes('grok login');
    ui=await fixture(allFive);
    checks.grokSample=ui.grokNumbers.join(',')==='57'&&ui.text.includes('Grok Build');
    checks.allFiveSample=ui.codexNumbers.join(',')==='72,38'&&ui.agNumbers.join(',')==='86,96,100,100'
      &&ui.museNumbers.join(',')==='82,65'&&ui.claudeNumbers.join(',')==='76,59'
      &&ui.credits==='1,250.56'&&!ui.overflow;
    await capture('sample-all-five.png');

    // 折りたたみ検証（未加入サービスの折りたたみを模擬）
    ui=await fixture({...allFive,ui:{...allFive.ui,collapsed:{codex:false,antigravity:false,muse:true,claude:true}}});
    checks.collapseSample=ui.collapsed.join(',')==='muse,claude'&&!ui.overflow;
    checks.collapsedContrast=await checkStandardPalette(win,directory,'collapsed');
    await capture('sample-collapsed.png');

    // 実際の IPC 経由で折りたたみ・並び替え・ミニモード・Pin・Hide を確認
    publish();await pause();
    const beforeMuseCollapsed=Boolean(state.ui.collapsed.muse);
    await win.webContents.executeJavaScript(`document.querySelector('[data-provider="muse"] .collapse-btn').click()`);await pause();
    checks.collapseIpc=state.ui.collapsed.muse===!beforeMuseCollapsed&&(await inspect()).collapsed.includes('muse')===!beforeMuseCollapsed;
    await win.webContents.executeJavaScript(`document.querySelector('[data-provider="antigravity"] .order-btn').click()`);await pause();
    checks.reorderIpc=state.ui.providerOrder[0]==='antigravity'&&(await inspect()).order[0]==='antigravity';

    // ミニモード切替とサイズ確認
    // Restore the fifth card so the sample uses the same width as a real five-provider window.
    if(state.ui.collapsed.muse)toggleCollapse('muse');
    await pause();
    await win.webContents.executeJavaScript(`document.querySelector('#mini-toggle').click()`);await pause();
    const miniBounds=win.getBounds();
    ui=await inspect();
    checks.miniMode=state.ui.miniMode===true&&ui.miniVisible&&Math.abs(miniBounds.height-MINI_BOUNDS.height)<=1&&ui.miniChips.length>=1&&!ui.overflow;
    const miniDetails=()=>win.webContents.executeJavaScript(`(()=>{
      const bar=document.querySelector('#mini-bar');
      const tiles=[...bar.querySelectorAll('.mini-gauge')];
      return {
        brand:document.querySelector('h1').firstChild.textContent.trim(),
        modes:[...bar.querySelectorAll('#miniModes button')].map(n=>n.textContent).join(','),
        manual:bar.querySelector('#mini-manual').getAttribute('aria-label'),
        names:tiles.map(t=>t.querySelector('.mini-name').innerText),
        values:tiles.map(t=>[...t.querySelectorAll('.mini-value')].map(v=>v.innerText)),
        fits:[bar,...bar.querySelectorAll('.mini-chips,.mini-gauge,.mini-group,.mini-row')].every(el=>
          el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1)
      };
    })()`);
    ui=await fixture({...allFive,ui:{...allFive.ui,miniMode:true}});
    checks.miniSample=ui.miniChips.length===5&&ui.miniChips[4].includes('57%')&&!ui.overflow;
    const sample=await miniDetails();
    checks.miniAllWindows=sample.fits&&sample.brand==='AI Usage'&&sample.modes==='小型,標準,デラックス'&&sample.manual==='マニュアル'
      &&sample.names.join(',')==='Codex,Antigravity,Muse Code,Claude Code,Grok Build'
      &&JSON.stringify(sample.values)===JSON.stringify([['72%','38%'],['86%','96%','100%','100%'],['82%','65%'],['76%','59%'],['57%']])
      &&ui.miniChips[0].includes('1,250.56')&&ui.miniChips[1].includes('Claude+GPT');
    await capture('sample-mini.png');
    const edge=structuredClone(allFive);
    edge.ui.miniMode=true;
    edge.data.buckets[0].primary=null;
    edge.grok.data.buckets[0].primary.remainingPercent=99.9;
    edge.antigravity.data.buckets[1].secondary.remainingPercent=48.2;
    edge.muse.data.buckets[0].primary.remainingPercent=0;
    ui=await fixture(edge);
    const precise=await miniDetails();
    checks.miniPrecision=precise.fits&&ui.miniChips[0].includes('週間38%')
      &&ui.miniChips[4].includes('週間99.9%')&&precise.values[1][3]==='48.2%'&&precise.values[2][0]==='0%';
    await capture('sample-mini-precision.png');
    await win.webContents.executeJavaScript(`document.querySelector('#mini-expand').click()`);await pause();
    checks.miniRestore=state.ui.miniMode===false&&win.getBounds().height>=360;

    // アプリ内「設定」メニュー開閉と再ログイン項目の表示確認
    await win.webContents.executeJavaScript(`document.querySelector('#app-menu').click()`);await pause();
    for(let i=0;i<30&&(!settings.window||settings.window.webContents.isLoading());i++)await pause();
    const panel=settings.window;
    await pause();
    checks.appUpdatesMenu=await panel.webContents.executeJavaScript(`(()=>{
      const check=document.querySelector('#menu-check-version'),automatic=document.querySelector('#menu-auto-install');
      return check.getBoundingClientRect().width>0&&check.textContent.includes('アプリの更新')&&automatic.hidden!==${portable};
    })()`);
    const items=await panel.webContents.executeJavaScript(`[...document.querySelectorAll('[data-relogin]')].map(b=>b.dataset.relogin)`);
    checks.appMenu=panel.isVisible()&&panel.getParentWindow()===win&&items.join(',')==='codex,antigravity,muse,grok';
    await writeFile(path.join(directory,'sample-menu.png'),(await panel.webContents.capturePage(undefined,{stayHidden:true})).toPNG());
    panel.close();await pause();

    // 最前面 ON/OFF 表示切替と Windows 標準の最大化・元に戻す確認
    const pinBefore=state.pinned;
    await win.webContents.executeJavaScript(`document.querySelector('#pin').click()`);await pause();
    const pinAfterText=await win.webContents.executeJavaScript("document.querySelector('#pin').title");
    const pinPressed=await win.webContents.executeJavaScript("document.querySelector('#pin').getAttribute('aria-pressed')");
    checks.pinToggle=state.pinned===!pinBefore&&pinPressed===String(state.pinned)&&pinAfterText.includes(state.pinned?'ON':'OFF');
    await win.webContents.executeJavaScript(`document.querySelector('#pin').click()`);await pause();

    await win.webContents.executeJavaScript(`document.querySelector('#maximize').click()`);await pause();
    const wasMax=win.isMaximized();
    await win.webContents.executeJavaScript(`document.querySelector('#maximize').click()`);await pause();
    checks.windowMaxRestore=wasMax&&!win.isMaximized();

    await win.webContents.executeJavaScript(`document.querySelector('#minimize').click()`);await pause();
    const wasMin=win.isMinimized();
    showAndFocusWindow();await pause();
    checks.windowMinRestore=wasMin&&!win.isMinimized();

    // 並び替え・折りたたみを元へ戻す
    state={...state,ui:structuredClone(originalUi)};
    updateConfig({ui:{...getConfig().ui,...originalUi}});
    applyWindowMode(win,false);
    publish();await pause();

    // トレイサマリー確認
    const traySummary=updateTrayAndTitle();
    checks.traySummary=traySummary.tooltip.includes('Codex')&&traySummary.tooltip.includes('Antigravity')&&traySummary.windowTitle.includes('%');

    // エラー・ローディング確認
    const netErr=usageErrorMessage(new UsageReadError('network'));
    ui=await fixture({...liveState,data:null,refreshing:false,error:netErr});
    checks.errorState=ui.errorVisible&&ui.text.includes(netErr);
    publish();await pause();
  }catch(error){failure=String(error?.message||'Verification failed').slice(0,300);}
  finally{
    if(state.pinned!==originalPin)togglePin();
    state={...state,ui:structuredClone(originalUi)};
    updateConfig({ui:{...getConfig().ui,...originalUi}});
    applyWindowMode(win,Boolean(originalUi.miniMode));
    if(originalVisible){win.show();win.focus();}else win.hide();
    verifying=false;
  }
  publish();await pause();const ui=await inspect();
  await capture('app.png');
  const report={
    observedAt:new Date().toISOString(),
    processId:process.pid,
    version:app.getVersion(),
    visible:win.isVisible(),
    bounds:win.getBounds(),
    state,
    ui,
    checks,
    successfulReads,
    uiChecksPass:!failure&&
      ["liveCodexAndAg","liveGrok","liveMuse","liveLayout","versionAndManual","appUpdatesMenu","refreshResponsive","liveManualRefresh","noRecoveryWhenHealthy","allRecoveryButtons","claudeRecovery","grokWaiting","grokRetryNotice","museFirstUse","museLogin","grokLogin","grokSample","allFiveSample","collapseSample","collapseIpc","reorderIpc","miniMode","miniSample","miniAllWindows","miniPrecision","miniRestore","appMenu","pinToggle","windowMaxRestore","windowMinRestore","traySummary","errorState","authRecoveryRoutes","claudeSetupPreserved","retryOnlyOnFailure","quotaContrast","errorContrast","collapsedContrast","guideContrast","lowContrast","lowCollapsedContrast"].every(name=>checks[name]===true)&&Object.values(checks).every(Boolean),
    failure
  };
  await writeFile(path.join(directory,'live-verification.json'),JSON.stringify(report,null,2));
  if(process.env.CODEX_USAGE_EXIT_AFTER_VERIFY==='1'){
    if(!report.uiChecksPass)return app.exit(1);
    app.quit();
  }
}

const handoff=instanceHandoff(app);
async function retryLegacy(){
  await app.whenReady();
  if(deluxeTest)return false;
  return dialog.showMessageBoxSync({
    type:'info',title:'AI Usage',buttons:['再試行 / Retry','キャンセル / Cancel'],cancelId:1,defaultId:0,
    message:'起動中のAI Usageを終了してから再試行してください。\nQuit the running AI Usage from the system tray, then retry.',
    detail:'通知領域のAI Usageを右クリックして「終了」を選んでください。初回の切り替えに必要です。'
  })===0;
}
void handoff.acquire(retryLegacy).then(acquired=>{
  if(!acquired){app.quit();return;}
  lifecycle('started');
  process.on('uncaughtExceptionMonitor',()=>lifecycle('uncaught-exception'));
  app.on('quit',(_event,code)=>lifecycle('quit',code));
  app.on('second-instance',(_,args,_dir,data)=>{
    const blocked=updateBlocked()||updating;
    if(handoff.respond(data,blocked)){
      if(blocked&&!quitting)void updateNotice('新版への切り替えを保留しました / Update deferred','合議画面を閉じ、認証や更新が終わってから新版を開いてください。\nClose the council and finish any sign-in or update, then reopen the new version.');
      return;
    }
    if(previewProfile||args.includes('--deluxe')||deluxe?.window)deluxe?.open(previewProfile&&args.includes('--council'));
    else showAndFocusWindow();
  });
  app.whenReady().then(()=>{
    if(startDeluxe&&!deluxeTest)updateConfig({ui:{lastMode:'deluxe'}});
    const config=getConfig();
    collapsedTouched=normalizeCollapsed(config.ui.collapsedTouched);
    state.ui={
      providerOrder:normalizeProviderOrder(config.ui.providerOrder),
      collapsed:normalizeCollapsed(config.ui.collapsed),
      miniMode:Boolean(config.ui.miniMode),
      login:{},canAutoUpdate:portable,autoInstall:config.updatePreferenceSet===true&&config.autoInstallUpdates===true
    };
    win=createUsageWindow(config,startDeluxe||deluxeTest);
    deluxe=createDeluxe({normal:win,read:()=>state,refreshAll,move:moveProvider,testing:deluxeTest,
      openSettings:settings.open,closeSettings:()=>settings.window?.close(),
      restore:mode=>{
        if(quitting||win.isDestroyed()||mode==='hide')return;
        if((mode==='normal'&&state.ui.miniMode)||(mode==='mini'&&!state.ui.miniMode))toggleMiniMode();
        updateConfig({ui:{lastMode:state.ui.miniMode?'mini':'normal'}});
        if(!deluxeTest)showAndFocusWindow();
      }});
    const pages=['usage.html','deluxe/index.html','settings.html'].map(name=>new URL('../renderer/'+name,import.meta.url).href);
    ipcMain.on('usage:language',(event,lang)=>{if(allowed(event)&&['ja','en'].includes(lang)){trayLanguage=lang;rebuildTray()}});
    ipcMain.on('usage:deluxe',event=>{if(allowed(event))deluxe.open()});
    ipcMain.on('usage:council',event=>{
      if(quitting||!allowed(event)||event.senderFrame!==event.sender.mainFrame||event.senderFrame?.url!==pages[0])return;
      deluxe.openCouncil();
    });
    ipcMain.on('usage:settings',event=>{
      if(allowed(event)&&event.senderFrame===event.sender.mainFrame)settings.open(deluxe.window||win);
    });
    ipcMain.on('settings:action',(event,action,id)=>{
      if(!settings.allowed(event))return;
      switch(action){
        case 'ready': settings.publish(state);break;
        case 'login': startProviderLogin(id,true);break;
        case 'cancel': if(PROVIDER_IDS.includes(id)){loginManager.cancel(id);settings.result(id,'cancelled')}break;
        case 'claude':
          if(activeRecovery!=='claude'&&id===Boolean(state.claude?.data?.integration?.managed))
            void (id?handleClaudeRemove():handleClaudeSetup());
          else settings.result('claude','busy');
          break;
        case 'update': void checkAppUpdate(true);break;
        case 'auto': setAppAuto(!state.ui.autoInstall);break;
        case 'quit': app.quit();break;
      }
    });
    const shortcuts=windowsShortcuts(app,shell,handoff.previous,deluxeTest?app.getPath('userData'):null);
    ipcMain.handle('usage:shortcut',(e,location,action)=>{
      const page=e.sender===win?.webContents?0:e.sender===deluxe?.window?.webContents?1:settings.allowed(e)?2:-1;
      if(page<0||e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==pages[page]||
         !['status','create','remove','switch','edition'].includes(action))return 'invalid';
      if(action==='edition')return app.isPackaged?(standalone?'single':'folder'):'unsupported';
      return shortcuts(location,action);
    });
    const alarms=createAlarms(win,deluxe,deluxeTest,settings);
    watchRenderer(win);
    state.pinned=win.isAlwaysOnTop();
    const initialBmp=renderTrayBitmap(null,'codex');
    tray=new Tray(nativeImage.createFromBitmap(initialBmp,{width:32,height:32}));
    tray.setToolTip(USAGE_APP_TITLE);
    rebuildTray();
    tray.on('click',toggleWindowVisibility);

    ipcMain.on('usage:ready',event=>{if(allowed(event))publish();});
    ipcMain.on('usage:recover',(event,id)=>{if(allowed(event)&&PROVIDER_IDS.includes(id)&&!verifying)void recoverUsage(id);});
    ipcMain.on('usage:refresh',event=>{if(allowed(event)){refreshRequests++;void refreshAll();}});
    ipcMain.on('usage:pin',event=>{if(allowed(event))togglePin();});
    ipcMain.on('usage:minimize',event=>{if(allowed(event)&&win&&!win.isDestroyed())win.minimize();});
    ipcMain.on('usage:maximize',event=>{
      if(!allowed(event)||!win||win.isDestroyed())return;
      if(state.ui.miniMode)toggleMiniMode();
      if(win.isMaximized())win.unmaximize();
      else win.maximize();
    });
    ipcMain.on('usage:hide',event=>{if(allowed(event))win.hide();});
    ipcMain.on('usage:toggle-collapse',(event,id)=>{if(allowed(event))toggleCollapse(id);});
    ipcMain.on('usage:move-provider',(event,payload)=>{if(allowed(event)&&payload)moveProvider(payload.providerId,payload.direction);});
    ipcMain.on('usage:toggle-mini',event=>{if(allowed(event))toggleMiniMode();});
    ipcMain.on('usage:fit-height',(event,height)=>{
      if(!allowed(event)||state.ui.miniMode)return;
      if(typeof height!=='number'||!Number.isFinite(height)||height<200||height>2400)return;
      lastFullHeight=Math.ceil(height);
      if(!settings.window)fitFullWindowHeight(win,lastFullHeight);
    });
    ipcMain.on('usage:login',(event,id)=>{if(allowed(event)&&PROVIDER_IDS.includes(id)&&id!=='claude')startProviderLogin(id);});
    ipcMain.on('usage:cancel-login',(event,id)=>{if(allowed(event)&&PROVIDER_IDS.includes(id))loginManager.cancel(id);});
    ipcMain.on('usage:claude-setup',event=>{if(allowed(event)&&activeRecovery!=='claude')void handleClaudeSetup();});
    ipcMain.on('usage:claude-remove',event=>{if(allowed(event)&&activeRecovery!=='claude')void handleClaudeRemove();});
    ipcMain.on('usage:claude-update',event=>{if(allowed(event)&&activeRecovery!=='claude')void handleClaudeUpdate();});
    ipcMain.on('usage:claude-cancel-update',event=>{if(allowed(event))cancelClaudeUpdate();});
    ipcMain.on('usage:claude-open-terminal',event=>{if(allowed(event))void launchClaudeTerminal({openPath:p=>shell.openPath(p)});});
    ipcMain.on('usage:open-manual',event=>{if(allowed(event))void openManualPdf();});
    ipcMain.on('usage:check-update',event=>{if(allowed(event))void checkAppUpdate(true);});
    ipcMain.on('usage:auto-install',event=>{if(allowed(event))setAppAuto(!state.ui.autoInstall);});
    ipcMain.on('usage:quit',event=>{if(allowed(event))app.quit();});
    ipcMain.handle('usage:claude-copy',(event,kind)=>{
      if(!allowed(event))return false;
      const paths=resolveClaudePaths();
      if(kind==='settings')clipboard.writeText(buildManualSettingsSnippet(paths.helperPath));
      else if(kind==='custom')clipboard.writeText(buildCustomStatusLineSnippet(paths.cachePath));
      else if(kind==='cachePath')clipboard.writeText(toPosixPath(paths.cachePath));
      else if(kind==='updateCmd')clipboard.writeText(CLAUDE_UPDATE_COMMAND);
      else return false;
      return true;
    });

    win.on('hide',()=>{if(!quitting&&deluxe?.window)updateConfig({ui:{lastMode:'deluxe'}})});
    win.on('show',()=>{if(!quitting&&!deluxe?.window)updateConfig({ui:{lastMode:state.ui.miniMode?'mini':'normal'}})});
    win.on('maximize',()=>{state={...state,maximized:true};publish();});
    win.on('unmaximize',()=>{state={...state,maximized:false};publish();});
    win.on('focus',handleWindowReturn);
    win.on('show',handleWindowReturn);
    win.on('close',event=>{if(!quitting){event.preventDefault();win.hide();}});
    win.webContents.once('did-finish-load',()=>{
      handoff.ready();
      if(handoff.advance&&handoff.previous&&handoff.previous!==(process.env.PORTABLE_EXECUTABLE_FILE||process.execPath)){
        for(const where of ['desktop','startup'])void shortcuts(where,'refresh');
      }
      publish();
      if(startDeluxe)deluxe.open(previewProfile&&process.argv.includes('--council'));
      if(deluxeTest)import('./deluxe-check.js').then(m=>m.verify(win,deluxe,()=>state,alarms,settings,{loginManager,loginOptions,successfulReads,refreshCodex}));
      else startAppUpdates();
      void refreshAll();
      void checkAntigravityAuthAndRefresh({forceWhenError:false});
    });
    if(!deluxeTest&&!previewProfile&&!process.env.CODEX_USAGE_VERIFY_DIR)globalShortcut.register('CommandOrControl+Shift+U',toggleWindowVisibility);

    // Refresh expiration UI without starting a CLI or making a request.
    expiryTimer=setInterval(()=>{if(!verifying&&!quitting&&recoveryKind(state,'claude')!==lastClaudeKind)publish();},30000);
    codexTimer=setInterval(()=>void refreshCodex(),300000);
    grokTimer=setInterval(()=>void refreshGrok(),300000);
    museTimer=setInterval(()=>void refreshMuse(),600000);
    agTimer=setInterval(()=>void refreshAntigravity(),900000);
    startClaudeWatcher();
    startAntigravityWatcher();
  });
  app.on('before-quit',event=>{
    if(quitting)return;
    event.preventDefault();
    quitting=true;
    deluxe?.closeCouncil();
    deluxe?.close('hide');
    lifecycle('before-quit');
    clearInterval(codexTimer);
    clearInterval(agTimer);
    clearInterval(expiryTimer);clearInterval(museTimer);clearInterval(grokTimer);clearTimeout(grokRetryTimer);
    clearInterval(agAuthPollTimer);
    clearTimeout(claudeWatchDebounce);
    clearTimeout(agWatchDebounce);
    clearTimeout(agPostLoginTimer);
    cancelClaudeUpdate();
    globalShortcut.unregisterAll();
    loginManager.cancelAll();
    controller.abort();
    grokReadController?.abort();
    for(const timer of recoveryTimers.values())clearTimeout(timer);
    const closeClaudeWatcher=claudeWatcher?claudeWatcher.close().catch(()=>{}):Promise.resolve();
    const closeAgWatcher=agWatcher?agWatcher.close().catch(()=>{}):Promise.resolve();
    Promise.allSettled([...Object.values(inFlight),agAuthCheckInFlight,closeClaudeWatcher,closeAgWatcher].filter(Boolean)).finally(()=>app.quit());
  });
  app.on('window-all-closed',()=>{});
});
