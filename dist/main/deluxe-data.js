import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);

// The Electron runtime has no node:sqlite. Only the optional T3 counters use
// the system Node installation. Never fetch titles, message bodies or paths.
function readTurns(summarizeRuns) {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(process.argv[1], { readOnly: true });
  const day = 86400000;
  const now = Date.now();
  const start = new Date(now-day).toISOString();
  const rows = db.prepare(
    "SELECT p.driver,t.status,t.started_at,t.completed_at FROM orchestration_v2_projection_provider_turns t "+
    "JOIN orchestration_v2_projection_provider_threads p USING(provider_thread_id) "+
    "JOIN orchestration_v2_projection_threads h ON h.thread_id=t.thread_id "+
    "WHERE h.deleted_at IS NULL AND (t.started_at>=? OR (t.status='running' AND t.completed_at IS NULL AND h.archived_at IS NULL)) "+
    "ORDER BY t.started_at DESC"
  ).all(start);
  const jobs = [], hours = Array(24).fill(0), status = {completed:0,failed:0,interrupted:0,running:0,other:0};
  for (const row of rows) {
    const ms = Date.parse(row.started_at);
    if (!Number.isFinite(ms) || ms>now) continue;
    if (row.status==='running') jobs.push({driver:row.driver,started:row.started_at});
    if (ms<=now-day) continue;
    hours[23-Math.floor((now-ms)/3600000)]++;
    status[Object.hasOwn(status,row.status)?row.status:'other']++;
  }
  db.close();
  console.log(JSON.stringify({jobs, status, hours, at:now,...summarizeRuns(rows,now)}));
}
export function summarizeRuns(rows,now){
 const durations=[],perDriver=new Map()
 for(const row of rows){
  const start=Date.parse(row.started_at)
  if(!(start>now-86400000&&start<=now))continue
  const counts=perDriver.get(row.driver)||{completed:0,failed:0,interrupted:0,running:0,other:0}
  counts[Object.hasOwn(counts,row.status)?row.status:'other']++
  perDriver.set(row.driver,counts)
  const end=Date.parse(row.completed_at)
  if(row.status==='completed'&&end>=start&&end<=now)durations.push(end-start)
 }
 durations.sort((a,b)=>a-b)
 const n=durations.length
 return {drivers:[...perDriver],timed:n,median:n?Math.round((durations[Math.floor((n-1)/2)]+durations[Math.floor(n/2)])/2):null,p95:n?durations[Math.ceil(n*.95)-1]:null}
}
async function turns(signal) {
  const node = path.join(process.env.ProgramFiles,'nodejs','node.exe');
  const db = path.join(os.homedir(),'.t3','userdata','statev2.sqlite');
  const {stdout} = await run(node,['--no-warnings','-e','('+readTurns.toString()+')('+summarizeRuns.toString()+')',db],
    {windowsHide:true,timeout:3500,signal});
  return JSON.parse(stdout);
}

async function t3(kind,signal) {
  const cli = path.join(os.homedir(),'.t3','bin','t3.cmd');
  if (!/^[a-z]:[\\a-z0-9_.-]+$/i.test(cli)) throw Error('T3 command path');
  const args=['/d','/c',cli,'usage',kind];
  if (kind==='tokens') args.push('--since',new Date(Date.now()-6*86400000).toISOString().slice(0,10));
  const {stdout} = await run(path.join(process.env.SystemRoot,'System32','cmd.exe'),args,
    {timeout:45000,windowsHide:true,maxBuffer:12*1024*1024,signal});
  return JSON.parse(stdout);
}
export function summarizeTokens(r) {
  const days = {}, models = new Map(), freshDays = {}, freshModels = new Map();
  const categories = {input:0,cache:0,write:0,output:0};
  const count = n => Number.isSafeInteger(n)&&n>=0 ? n : 0;
  for (const b of r.buckets) {
    if (!/^\d{4}-\d\d-\d\d$/.test(b.day)||!b.totals) continue;
    const t = b.totals;
    // Reasoning tokens are already included in output.
    const parts = {input:count(t.uncachedInputTokens),cache:count(t.cachedInputTokens),
      write:count(t.cacheCreationTokens),output:count(t.outputTokens)};
    const n = Object.values(parts).reduce((x,y)=>x+y,0);
    const k = /^[a-zA-Z0-9._:-]{1,80}$/.test(b.model)?b.model:'その他';
    models.set(k,(models.get(k)||0)+n);
    days[b.day]=(days[b.day]||0)+n;
    freshDays[b.day]=(freshDays[b.day]||0)+parts.input+parts.output;
    freshModels.set(k,(freshModels.get(k)||0)+parts.input+parts.output);
    for (const key in parts) categories[key]+=parts[key];
  }
  return {uncached:{days:freshDays,models:[...freshModels].sort((a,b)=>b[1]-a[1])},days,models:[...models].sort((a,b)=>b[1]-a[1]),categories,at:Date.now(),zone:r.timeZone,
    until:r.untilDay,missing:r.sources?.filter(s=>s.status!=='ok').length||0};
}
export function fresh(row,now=Date.now()){
  return !!row&&now-row.at<900000&&row.at<=now+60000&&row.windows.some(w=>w.reset==null||w.reset>now);
}
export function usageView(slice) {
  const r = slice?.data;
  const windows = (r?.buckets||[]).flatMap(b=>[b.primary,b.secondary].filter(Boolean).map(w=>({
    title:b.title, label:w.label?.split(' / ').at(-1).replace('枠','')||'残量',
    percent:w.remainingPercent,reset:w.resetsAt?w.resetsAt*1000:null
  }))).filter(w=>Number.isFinite(w.percent)&&w.percent>=0&&w.percent<=100);
  return {at:Date.parse(r?.updatedAt)||null,source:'AI Usage',plan:r?.plan,credits:r?.credits,
    status:r?.status,windows,failed:!!slice?.error,refreshing:!!slice?.refreshing};
}
export async function fallbackLimits(signal) {
  const {accounts} = await t3('limits',signal);
  const result={};
  for (const a of accounts) {
    if (!a.limits||!['claudeAgent','codex','antigravity','cursor','muse'].includes(a.driver)) continue;
    const windows = a.limits.windows.filter(w=>Number.isFinite(w.remainingPercent)&&w.remainingPercent>=0&&w.remainingPercent<=100&&w.id!=='monthly_spend')
      .map(w=>({title:w.id,label:({weekly:'週間',monthly:'月間',session:'5時間'})[w.kind]||w.kind,
        percent:w.remainingPercent,reset:Date.parse(w.resetsAt)||null}));
    const key=({cursor:'grok',claudeAgent:'claude'})[a.driver]||a.driver;
    result[key]={at:Date.parse(a.limits.checkedAt),source:'T3',windows};
  }
  return result;
}
export async function tokens(signal){return summarizeTokens(await t3('tokens',signal))}
let last;
function cpu(){
 const cpus=os.cpus()
 const idle=cpus.reduce((a,c)=>a+c.times.idle,0),total=cpus.reduce((a,c)=>a+Object.values(c.times).reduce((a,b)=>a+b),0)
 const load=last&&total>last.total?Math.min(100,Math.max(0,100*(1-(idle-last.idle)/(total-last.total)))):null
 last={idle,total}
 return {load,name:cpus[0]?.model,threads:cpus.length}
}
async function gpu(){
 const {stdout}=await run(path.join(process.env.SystemRoot,'System32','nvidia-smi.exe'),['--query-gpu=name,utilization.gpu,memory.used,memory.total,temperature.gpu,power.draw,power.limit,clocks.sm,fan.speed,utilization.memory,clocks.mem,driver_version','--format=csv,noheader,nounits'],{windowsHide:true,timeout:2500})
 const [name,...values]=stdout.split(/\r?\n/)[0].split(', ')
 const [load,used,total,temp,power,limit,mhz,fan,bandwidth,memClock]=values.map(v=>Number.isFinite(+v)?Math.round(+v):null)
 return {name,load,used,total,temp,power,limit,mhz,fan,bandwidth,memClock,driver:values[10]}
}
async function get(endpoint){
 try{
  const r=await fetch('http://127.0.0.1:'+endpoint,{redirect:'error',signal:AbortSignal.timeout(1000)})
  return r.ok?await r.json():null
 }catch{return null}
}
// These are the two loopback profiles used by Strata Desktop on this PC.
 // Never count arbitrary OpenAI-compatible servers on shared ports as Strata.
export function strataModels(replies){
 const ids=new Set()
 for(const [i,reply] of replies.entries()){
  if(!Array.isArray(reply?.data))continue
  for(const model of reply.data){
   if(typeof model?.id!=='string'||!model.id||model.id.length>200)continue
   if(/^strata$/i.test(model.owned_by)||model.id===['qwen3.8-flash-next-iq3_s','deepseek-v4.1-flash'][i])ids.add(model.id)
  }
 }
 return ids.size?[...ids]:null
}
let strataAt=0,strataLast=null
async function strata(){
 if(Date.now()-strataAt>10000){
  strataLast=strataModels(await Promise.all([get('8080/v1/models'),get('8082/v1/models')]))
  strataAt=Date.now()
 }
 return strataLast
}
export async function sample(){
 const [g,ollama,comfy,lm,localStrata]=await Promise.all([gpu().catch(()=>null),get('11434/api/ps'),get('8188/prompt'),get('1234/api/v1/models'),strata()])
 const mem=os.totalmem()
 return {strata:localStrata,gpu:g,cpu:cpu(),mem:{total:mem,used:mem-os.freemem()},up:os.uptime(),at:Date.now(),
 ollama:Array.isArray(ollama?.models)?ollama.models.map(m=>m.name):null,comfy:comfy?.exec_info?.queue_remaining??null,
 lm:Array.isArray(lm?.models)?lm.models.filter(m=>m.loaded_instances?.length).map(m=>m.key):null}
}

export {turns};
