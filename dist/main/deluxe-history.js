import {appendFile, mkdir, readdir, unlink, lstat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
import {createInterface} from 'node:readline'
import path from 'node:path'

const day=86400000
const dayKey=ms=>new Date(ms).toISOString().slice(0,10)
const number=n=>Number.isFinite(n)&&n>=0?Math.round(n*100)/100:null
const count=x=>Array.isArray(x)?x.length:null
const fields=['cpuPct','gpuPct','gpuC','gpuW','vramMiB','vramFreeMiB','ramMiB','ramFreeMiB','upSeconds','diskFreeMinMiB','readBps','writeBps','rxBps','txBps','processes','running','failed24h','ollamaModels','lmModels','strataModels','comfyQueue','tokens7d']
const providers=['codex','antigravity','muse','claude','grok']
const alarms=['pc','gpu','turns','system','tokens','calendar','usage','renderer']
const kinds=['sample','start','stop','failure','recovery','activity','sleep','resume','gap']
const MB=1048576
const firstDay=now=>dayKey(now-6*day)

// The same allow-list applies to live readings and data read back from disk.
// Never store raw events, model names, credentials, paths, messages or exceptions.
export function project(s,now=Date.now(),kind='sample'){
 const {pc:p,system:d,turns:t,usage:u,tokens}=s
 const g=p?.gpu
 const drives=(d?.drives||[]).map(x=>x.free).filter(Number.isFinite)
 const metrics={
  cpuPct:p?.cpu?.load,gpuPct:g?.load,gpuC:g?.temp,gpuW:g?.power,
  vramMiB:g?.used,vramFreeMiB:Number.isFinite(g?.used)&&Number.isFinite(g?.total)?g.total-g.used:null,
  ramMiB:p?.mem?.used/MB,ramFreeMiB:(p?.mem?.total-p?.mem?.used)/MB,upSeconds:p?.up,
  diskFreeMinMiB:Math.min(...drives)/MB,readBps:d?.read,writeBps:d?.write,rxBps:d?.rx,txBps:d?.tx,processes:d?.processes,
  running:count(t?.jobs),failed24h:t?.status?.failed,ollamaModels:count(p?.ollama),lmModels:count(p?.lm),
  strataModels:count(p?.strata),comfyQueue:p?.comfy,tokens7d:tokens?.categories?Object.values(tokens.categories).reduce((a,b)=>a+b,0):null
 }
 const quota={}
 for(const key of providers){
  const row=u?.rows?.[key]
  if(row?.at&&now-row.at<=900000)quota[key]=row.windows.filter(w=>!w.reset||w.reset>now).map(w=>w.percent)
 }
 return clean({at:now,kind,...metrics,quota,failed:[...s.failed]})
}
function clean(row){
 if(!row||!Number.isSafeInteger(row.at)||row.at<0||!kinds.includes(row.kind))return null
 const out={at:row.at,kind:row.kind}
 for(const name of fields)out[name]=number(row[name])
 out.failed=alarms.filter(k=>Array.isArray(row.failed)&&row.failed.includes(k))
 out.quota={}
 for(const key of providers){
  const v=row.quota?.[key]
  if(Array.isArray(v))out.quota[key]=v.filter(x=>Number.isFinite(x)&&x>=0&&x<=100).slice(0,8).map(number)
 }
 return out
}

export function historyStore(dir){
 const file=key=>path.join(dir,'metrics-'+key+'.jsonl')
 async function rotate(now){
  await mkdir(dir,{recursive:true})
  for(const name of await readdir(dir)){
   const key=/^metrics-(\d{4}-\d\d-\d\d)\.jsonl$/.exec(name)?.[1]
   if(key&&key<firstDay(now))await unlink(file(key))
  }
 }
 async function append(record){
  const safe=clean(record)
  if(!safe)throw Error('Invalid reading')
  const dest=file(dayKey(safe.at))
  const stat=await lstat(dest).catch(e=>{if(e.code!=='ENOENT')throw e})
  if(stat&&(!stat.isFile()||stat.nlink!==1||stat.size>12*1024*1024))throw Error('Log unavailable')
  await appendFile(dest,JSON.stringify(safe)+'\n',{mode:0o600})
 }
 async function window(center,now=Date.now()){
  const end=Math.min(now,(center??(now-300000))+300000)
  const start=(center??(now-300000))-300000
  if(end<start||!Number.isSafeInteger(start)||start<0||start>now)throw Error('Invalid time')
  const rows=[]
  for(const key of new Set([dayKey(start),dayKey(end)])){
   if(key<firstDay(now))continue
   const dest=file(key)
   const stat=await lstat(dest).catch(e=>{if(e.code!=='ENOENT')throw e})
   if(!stat)continue
   if(!stat.isFile()||stat.size>13*1024*1024)throw Error('Invalid file')
   const stream=createReadStream(dest,{encoding:'utf8'})
   const lines=createInterface({input:stream,crlfDelay:Infinity})
   try{
    for await(const line of lines){
     if(line.length>4096)continue
     let row
     try{row=JSON.parse(line)}catch{continue}
     if(row?.at<start||row?.at>end)continue
     const safe=clean(row)
     if(safe)rows.push(safe)
    }
   }finally{lines.close();stream.destroy()}
  }
  rows.sort((a,b)=>a.at-b.at)
  const gaps=[]
  for(let i=1;i<rows.length;i++)if(rows[i].at-rows[i-1].at>35000)gaps.push([rows[i-1].at,rows[i].at])
  return {from:new Date(start).toISOString(),to:new Date(end).toISOString(),sampleSeconds:15,
   note:'Unix milliseconds UTC. Null means unavailable. Quota values are remaining percentages. Gaps are not evidence of a crash. Observations only.',
   changes:annotate(rows.slice(-64)),gaps:gaps.slice(-20),truncated:rows.length>64,rows:rows.slice(-64)}
 }
 return {rotate,append,window}
}

// Infer changes only between adjacent samples with a continuous observation.
// Never attribute a timeout, a missing counter or a job count change to a crash.
export function annotate(rows){
 const marks=[]
 let before
 for(const row of rows){
  const events=[]
  const gap=before&&(row.at-before.at>35000||row.upSeconds!=null&&before.upSeconds!=null&&row.upSeconds<before.upSeconds)
  if(gap)events.push('gap')
  if(row.kind==='start'||row.kind==='resume'||gap||before?.kind==='stop')before=undefined
  if(['start','stop','resume','sleep'].includes(row.kind))events.push(row.kind)
  const old=before?.failed||[]
  for(const name of row.failed)if(!old.includes(name))events.push('missing:'+name)
  for(const name of old)if(!row.failed.includes(name))events.push('restored:'+name)
  if(before){
   if(before.running!=null&&row.running!=null&&row.running!==before.running)events.push('running:'+before.running+'→'+row.running)
   if(row.failed24h!=null&&before.failed24h!=null&&row.failed24h>before.failed24h)events.push('failed24h:+'+(row.failed24h-before.failed24h))
   for(const name of ['ollamaModels','lmModels','strataModels','comfyQueue']){
    if((row[name]==null)!==(before[name]==null))events.push((row[name]==null?'offline:':'online:')+name)
   }
  }
  for(const [field,code] of [['ramFreeMiB','ram'],['vramFreeMiB','vram']]){
   const low=x=>x?.[field]!=null&&x[field]<512
   if(low(row)&&!low(before))events.push(code+'Below512MiB')
   if(row[field]!=null&&!low(row)&&low(before))events.push(code+'Recovered')
  }
  if(events.length)marks.push({at:row.at,events})
  before=row
 }
 return marks
}
