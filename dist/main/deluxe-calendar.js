import {bounds,pcZone} from '../renderer/deluxe/time.js'
import {spawn} from 'node:child_process'
import readline from 'node:readline'
export async function calendar(exe,version,signal,day=new Date(),zone=pcZone()){
 const child=spawn(exe,['app-server','--listen','stdio://'],{windowsHide:true,signal,stdio:['pipe','pipe','ignore']})
 let id=0
 const pending=new Map()
 function fail(){for(const p of pending.values())p.reject(Error('Calendar connection closed'));pending.clear()}
 child.on('error',fail);child.on('exit',fail);child.stdin.on('error',fail)
 const lines=readline.createInterface({input:child.stdout})
 lines.on('line',line=>{
  try{const data=JSON.parse(line), p=pending.get(data.id)
   if(p){pending.delete(data.id);data.error?p.reject(Error('RPC '+data.error.code+' '+p.method)):p.resolve(data.result)}
   else if(data.id!=null&&data.method)child.stdin.write(JSON.stringify({id:data.id,error:{code:-32601,message:'Unsupported'}})+'\n')
  }catch{}
 })
 function rpc(method,params){
  return new Promise((resolve,reject)=>{
   pending.set(++id,{resolve,reject,method})
   child.stdin.write(JSON.stringify({method,id,params})+'\n')
  })
 }
 const timer=setTimeout(()=>{fail();child.kill()},60000)
 try{
  await rpc('initialize',{clientInfo:{name:'ai_usage_deluxe',version},capabilities:{experimentalApi:true}})
  child.stdin.write('{"method":"initialized"}\n')
  const {thread}=await rpc('thread/start',{ephemeral:true,approvalPolicy:'never',sandbox:'read-only'})
  const [from,until]=bounds(day,zone)
  let token,events=[]
  do{
   const res=await rpc('mcpServer/tool/call',{threadId:thread.id,server:'codex_apps',tool:'google_calendar.search_events',arguments:{time_min:from,time_max:until,timezone_str:zone,max_results:250,...(token?{next_page_token:token}:{})}})

   const data=res.structuredContent??JSON.parse(res.content[0].text)
   if(res.isError||!Array.isArray(data?.events))throw Error('Invalid response')
   for(const e of data.events)if(e.status!=='cancelled')events.push({start:e.start_date||e.start,end:e.end_date||e.end,title:e.summary||'予定あり'})
   token=data.next_page_token
  }while(token)
  return {events,at:Date.now(),from,until,zone}
 }finally{clearTimeout(timer);lines.close();child.stdin.end();setTimeout(()=>{if(child.exitCode===null)child.kill()},2000).unref()}
}