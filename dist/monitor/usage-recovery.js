// Main-process policy. Renderer requests contain only the provider id.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {access,readFile,lstat,readdir,mkdir} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
import {CLAUDE_HELPER_SOURCE_PATH,resolveClaudePaths,buildManagedStatusLineCommand} from './claude-usage.js';

const run=promisify(execFile);
const providers=['codex','antigravity','muse','claude','grok'];
export const oneTurn='OKとだけ返して';

export function recoveryKind(state,id,now=Date.now()){
  if(!providers.includes(id)||state.ui?.login?.[id]?.active)return null;
  const s=id==='codex'?state:state[id];
  if(!s||s.refreshing)return null;
  const d=s.data;
  if(id==='claude'){
    if(state.ui?.claudeUpdate?.active)return null;
    if(s.error)return 'read';
    if(d?.status==='setup_required'||d?.status==='setup_custom')return 'setup';
    const expired=d?.buckets?.some(b=>[b.primary,b.secondary].some(w=>w?.resetsAt>0&&w.resetsAt*1000<=now));
    if(d?.status!=='waiting'&&!(d?.status==='ready'&&expired))return null;
    return d.integration?.managed&&d.integration?.cli?.supported?'claude':'setup';
  }
  if(state.signInNeeded?.[id]||d?.status==='signed-out')return 'login';
  if(s.error||d?.status==='unknown')return 'read';
  if(id==='muse'&&d?.status==='pending'&&d.reason==='server_sent_no_usage')return 'muse';
  if(d?.status==='ready'&&!d.buckets?.some(b=>b.primary||b.secondary))return 'read';
  return null;
}

export function recoveryView(state,active){
  return {...state,recovery:Object.fromEntries(providers.map(id=>[id,recoveryKind(state,id)])),activeRecovery:active};
}

// Only the first-party subscription is eligible. Never fall back to a key or gateway.
export function subscription(auth,env){
  const override=Object.keys(env).some(k=>env[k]&&/^(ANTHROPIC_|CLAUDE_CODE_(USE_|OAUTH_TOKEN|API_KEY|BASE_URL)|CLAUDE_CONFIG_DIR)/i.test(k));
  return !override&&auth?.loggedIn===true&&auth.authMethod==='claude.ai'&&auth.apiProvider==='firstParty'&&
    ['pro','max','ultra'].includes(String(auth.subscriptionType).toLowerCase());
}

export async function claudeExecutable(env=process.env){
  const candidates=[path.join(homedir(),'.local','bin','claude.exe')];
  candidates.push(path.join(env.APPDATA||path.join(homedir(),'AppData','Roaming'),'npm','node_modules','@anthropic-ai','claude-code','bin','claude.exe'));
  for(const exe of candidates){
    try{await access(exe);return exe;}catch{}
  }
  throw Error('CLI unavailable');
}

export function claudeOptions(helper){
  return ['--setting-sources','','--settings',JSON.stringify({statusLine:{type:'command',command:buildManagedStatusLineCommand(helper)}}),
    '--tools','','--strict-mcp-config','--disable-slash-commands','--no-chrome','--permission-mode','dontAsk'];
}

export async function emptyWorkspace(root=resolveClaudePaths().baseDir){
  const folder=path.join(root,'claude-recovery');
  await mkdir(folder,{recursive:true});
  const info=await lstat(folder);
  if(!info.isDirectory()||info.isSymbolicLink()||(await readdir(folder)).length)throw Error('workspace not empty');
  return folder;
}

export async function checkClaude({execute=run,env=process.env,signal,cwd}){
  const exe=await claudeExecutable(env);
  const {helperPath}=resolveClaudePaths({env});
  if(!(await readFile(helperPath)).equals(await readFile(CLAUDE_HELPER_SOURCE_PATH)))throw Error('helper');
  const args=claudeOptions(helperPath);
  const {stdout}=await execute(exe,[...args,'auth','status','--json'],{cwd,windowsHide:true,timeout:12000,signal,maxBuffer:32768});
  const auth=JSON.parse(stdout);
  if(!subscription(auth,env)||!(auth.email||auth.accountId))throw Error('subscription');
  return {exe,args,identity:auth.email||auth.accountId||null};
}

// The interactive CLI (not print mode) updates the managed statusLine.
// Pass Windows command-line arguments as data, not as PowerShell source.
export function quoteArg(arg){
  return '"'+arg.replace(/(\\*)"/g,'$1$1\\"').replace(/(\\+)$/,'$1$1')+'"';
}
export async function openClaudeTurn(target,cwd,signal,execute=run){
  const args=[...target.args,'--system-prompt','Reply only OK.','--effort','low',oneTurn];
  const options={cwd,windowsHide:true,timeout:15000,signal,maxBuffer:16384,
    env:{...process.env,AI_USAGE_CLI:target.exe,AI_USAGE_ARGS:args.map(quoteArg).join(' ')}};
  const ps=path.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  await execute(ps,['-NoProfile','-NonInteractive','-Command',
    "$ErrorActionPreference='Stop';$exe=$env:AI_USAGE_CLI;$argsLine=$env:AI_USAGE_ARGS;Remove-Item Env:AI_USAGE_CLI,Env:AI_USAGE_ARGS;Start-Process -FilePath $exe -ArgumentList $argsLine -WorkingDirectory (Get-Location).Path -WindowStyle Normal"],options);
}

export function createClaudeRecovery({eligible,refresh,confirm,progress,signal,check=checkClaude,open=openClaudeTurn,workspace=emptyWorkspace}){
  let busy=false;
  const needed=()=>!signal.aborted&&eligible();
  return async function(){
    if(busy||!needed())return;
    busy=true;
    let cwd,launched=false,message='';
    try{
      progress('残量を再確認中…');
      await refresh();
      if(!needed())return;
      cwd=await workspace();
      const before=await check({cwd,signal});
      if(!needed()||!await confirm(oneTurn)||!needed())return;
      const after=await check({cwd,signal});
      if(before.exe!==after.exe||before.identity!==after.identity||JSON.stringify(before.args)!==JSON.stringify(after.args))throw Error('changed');
      await refresh();
      if(!needed())return;
      if(cwd!==await workspace()||!needed())return;
      launched=true;
      await open(after,cwd,signal);
      message='Claude Codeで反映待ちです。端末の案内を確認してください。自動再送はしません。';
    }catch{
      message=launched?'起動結果が不明です。再送せず「更新」で確認してください。':
        '契約または連携を確認できません。送信せず停止しました。Claude Codeのログインと連携を確認してください。';
    }finally{
      busy=false;
      if(!signal.aborted)progress(message);
    }
  };
}
