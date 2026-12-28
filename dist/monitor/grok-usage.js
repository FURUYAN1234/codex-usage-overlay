import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {homedir} from 'node:os';
import {join} from 'node:path';

const execute=promisify(execFile);
const note=(status,message)=>({status,message,buckets:[],updatedAt:new Date().toISOString()});

export function normalizeGrokUsage(raw) {
  const used=raw?.usedPercent;
  if(raw?.status!=='ok'||!Number.isFinite(used)||used<0||used>100)
    return note('unknown','Plan usage unavailable / 利用枠を取得できません。時間をおいて再度更新してください。');
  const period=({weekly:'Weekly / 週間',monthly:'Monthly / 月間',daily:'Daily / 日間',hourly:'Hourly / 時間'})[raw.period]||'Plan / 契約枠';
  const plan=typeof raw.plan==='string'?raw.plan.slice(0,40):'';
  const resetsAt=typeof raw.resetsAt==='string'&&Number.isFinite(Date.parse(raw.resetsAt))?Math.floor(Date.parse(raw.resetsAt)/1000):null;
  return {...note('ok',''),buckets:[{id:'grok',title:'Grok Build',
    primary:{label:[plan,period].filter(Boolean).join(' · '),remainingPercent:Math.round((100-used)*100)/100,resetsAt},secondary:null}]};
}


export const GROK_TIMEOUT_MS=90000;
export const GROK_STARTUP_TIMEOUT_MS=165000;
export const GROK_RETRY_MS=20000;
const starting=/still waiting for (?:Grok's )?background service to start/i;
const failure=reason=>({...note('unknown',({
  'service-timeout':'Grokのサービス起動待ちがあり、残量取得がタイムアウトしました。',
  timeout:'Grokの残量取得がタイムアウトしました。',
  'invalid-response':'Grokから有効な残量が返りませんでした。',
  cancelled:'取得を中止しました。',
  command:'Grokの残量取得に失敗しました。'
})[reason]),reason});

export function grokRefreshResult(previous,data,{afterLogin=false,isRetry=false}={}){
  const transient=data.status==='unknown'||(afterLogin&&data.status==='signed-out');
  const retry=transient&&!isRetry&&data.reason!=='cancelled';
  const reason=data.status==='signed-out'?'ログインの反映を待っています。':data.message;
  const message=reason+(retry?'20秒後に再試行します。':'次の自動更新か「更新」で再試行します。');
  const retain=transient&&previous?.status==='ok';
  const showMessage=data.status==='unknown'||retry;
  return {retry,slice:{
    data:retain?previous:showMessage?{...data,message}:data,
    refreshing:false,error:retain?message:null
  }};
}

function parseResponse(stdout){
  try{
    const data=normalizeGrokUsage(JSON.parse(stdout.replace(/^\uFEFF/,'').trim()));
    return data.status==='ok'?data:failure('invalid-response');
  }catch{return failure('invalid-response');}
}

// A background service can inherit the CLI pipes. A clean CLI exit plus a
// complete, validated response is sufficient even if "close" never arrives.
export async function readGrokUsage({signal,run=execute,timeoutMs=GROK_TIMEOUT_MS,
  startupTimeoutMs=timeoutMs===GROK_TIMEOUT_MS?GROK_STARTUP_TIMEOUT_MS:timeoutMs,onProgress}={}) {
  if(signal?.aborted)return failure('cancelled');
  const child=new AbortController();
  const startedAt=Date.now();
  let timer,proc,finish,waiting=false,exited=false,stdout='',stderr='';
  const early=new Promise(resolve=>{finish=resolve;});
  const cancel=()=>{
    finish(failure(signal?.aborted?'cancelled':waiting?'service-timeout':'timeout'));
    child.abort();
  };
  const schedule=limit=>{
    clearTimeout(timer);
    timer=setTimeout(cancel,Math.max(0,limit-(Date.now()-startedAt)));
  };
  const checkExit=()=>{
    if(!exited||!stdout)return;
    const data=parseResponse(stdout);
    if(data.status==='ok')finish(data);
  };
  const onExit=code=>{exited=code===0;checkExit();};
  const onOutput=chunk=>{stdout=(stdout+chunk).slice(0,65537);checkExit();};
  const onErrorOutput=chunk=>{
    stderr=(stderr+chunk).slice(-4096);
    if(waiting||!starting.test(stderr))return;
    waiting=true;
    if(startupTimeoutMs>timeoutMs)schedule(startupTimeoutMs);
    onProgress?.('service-starting');
  };
  const exe=join(homedir(),'.grok','bin',process.platform==='win32'?'grok.exe':'grok');
  try {
    signal?.addEventListener('abort',cancel,{once:true});
    schedule(timeoutMs);
    const result=run(exe,['usage','--json'],{
      cwd:homedir(),signal:child.signal,windowsHide:true,
      // The CLI normally stops waiting after 60s, before our extended deadline.
      env:startupTimeoutMs>timeoutMs&&!process.env.GROK_AGENT_HOST_READY_TIMEOUT_SECS
        ?{...process.env,GROK_AGENT_HOST_READY_TIMEOUT_SECS:'120'}:process.env,
      timeout:Math.max(timeoutMs,startupTimeoutMs),maxBuffer:65536
    });
    proc=result.child;
    proc?.stderr?.on('data',onErrorOutput);
    proc?.stdout?.on('data',onOutput);
    proc?.once('exit',onExit);
    return await Promise.race([early,result.then(value=>parseResponse(value.stdout))]);
  } catch(error) {
    if(signal?.aborted)return failure('cancelled');
    if(error?.code==='ENOENT')return note('missing','Grok CLI not found / 標準の場所にGrok CLIがありません。');
    const text=stderr+' '+String(error?.stderr||'')+' '+String(error?.stdout||'');
    if(/not (?:signed|logged) in|unauthenticated/i.test(text))
      return note('signed-out','「ログイン」で公式認証を開きます。完了すると残量を自動更新します。');
    if(error?.killed||error?.code==='ETIMEDOUT'||/timed out|timeout|background service was not ready within/i.test(text))
      return failure(waiting||starting.test(text)||/background service was not ready within/i.test(text)?'service-timeout':'timeout');
    return failure('command');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancel);
    proc?.removeListener('exit',onExit);
    proc?.stderr?.removeListener('data',onErrorOutput);
    proc?.stdout?.removeListener('data',onOutput);
    proc?.stderr?.destroy();
    proc?.stdout?.destroy();
  }
}
