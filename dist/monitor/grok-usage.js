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

// execFile may wait for inherited pipes even after the child timeout on Windows.
export async function readGrokUsage({signal,run=execute,timeoutMs=60000}={}) {
  const child=new AbortController();
  let timer;
  const cancel=()=>child.abort();
  const stopped=new Promise((_,reject)=>{
    child.signal.addEventListener('abort',()=>reject(new Error('cancelled')),{once:true});
    signal?.addEventListener('abort',cancel,{once:true});
    timer=setTimeout(cancel,timeoutMs);
  });
  const exe=join(homedir(),'.grok','bin',process.platform==='win32'?'grok.exe':'grok');
  try {
    if(signal?.aborted)return note('unknown','キャンセルされました。');
    const {stdout}=await Promise.race([stopped,run(exe,['usage','--json'],{
      cwd:homedir(),signal:child.signal,windowsHide:true,timeout:timeoutMs,maxBuffer:65536
    })]);
    return normalizeGrokUsage(JSON.parse(stdout.replace(/^\uFEFF/,'').trim()));
  } catch(error) {
    if(error?.code==='ENOENT')return note('missing','Grok CLI not found / 標準の場所にGrok CLIがありません。');
    if(/not (?:signed|logged) in|unauthenticated/i.test(String(error?.stderr||'')+' '+String(error?.stdout||'')))
      return note('signed-out','「ログイン」で公式認証を開きます。完了すると残量を自動更新します。');
    return note('unknown','Grok Buildの残量取得が遅れています。自動で再確認します。');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancel);
  }
}
