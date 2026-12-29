import {app,clipboard,powerMonitor,safeStorage,shell} from 'electron'
import {randomBytes} from 'node:crypto'
import path from 'node:path'
import {configStore} from '../config/store.js'
import {historyStore,project} from './deluxe-history.js'
import {listenLocal} from './deluxe-mcp.js'

export function diagnostics(testing){
 const dir=path.join(app.getPath('userData'),'diagnostics')
 const history=historyStore(dir)
 let data={failed:new Set()},live=false,logging=false,server,token,lastAccess,lastWrite,error,interval
 let pending=Promise.resolve(),session=0,applying=false
 const current=()=>project(data)
 const status=()=>({logging,mcp:!!server,lastAccess,lastWrite,error,url:server?.url})
 const queue=fn=>pending=pending.then(fn).catch(()=>{error='write'})
 let lastDay
 function record(kind){
  if(!logging)return
  const row=project(data,Date.now(),kind)
  queue(async()=>{
   const day=Math.floor(row.at/86400000)
   if(day!==lastDay){await history.rotate(row.at);lastDay=day}
   await history.append(row)
   lastWrite=row.at
   if(error==='write')error=undefined
  })
 }
 function update(key,value){
  if(!live)return
  const jobs=data.turns?.jobs?.length,failures=data.turns?.status?.failed
  if(['pc','turns','system','usage','tokens'].includes(key))data[key]=value
  if(key==='turns'&&value&&jobs!=null&&(jobs!==value.jobs?.length||failures!==value.status?.failed))record('activity')
  function flag(source,failed){
   if(data.failed.has(source)===failed)return
   if(failed)data.failed.add(source)
   else data.failed.delete(source)
   record(failed?'failure':'recovery')
  }
  if(key==='pc')flag('gpu',!value?.gpu)
  if(key==='usage')flag('usage',Object.values(value.rows).some(x=>x.failed))
  if(['turns','system','pc','tokens','calendar','renderer'].includes(key))flag(key,!value)
  if(key==='calendarError')flag('calendar',true)
  if(key==='tokenError'){data.tokens=null;flag('tokens',true)}
 }
 function stopServer(){
  server?.stop()
  token=server=lastAccess=undefined
 }
 async function openServer(){
  const id=session
  if(!safeStorage.isEncryptionAvailable())throw Error('Protected storage unavailable')
  const saved=configStore.get('diagnosticAuth')
  const secret=saved?safeStorage.decryptString(Buffer.from(saved,'base64')):randomBytes(32).toString('hex')
  if(!/^[0-9a-f]{64}$/.test(secret))throw Error('Invalid key')
  if(!saved)configStore.set('diagnosticAuth',safeStorage.encryptString(secret).toString('base64'))
  const instance=await listenLocal({port:testing?0:17643,token:secret,version:app.getVersion(),current,
   history:async at=>{
    if(!logging)return null
    await pending
    const result=await history.window(at)
    return logging?result:null
   },access:()=>{lastAccess=Date.now()}})
  if(id!==session||!live){instance.stop();return}
  token=secret;server=instance
 }
 async function apply(options){
  if(applying||!live||typeof options?.mcp!=='boolean'||typeof options.logging!=='boolean')return status()
  applying=true
  try{
   if(error==='connect')error=undefined
   if(!options.mcp)stopServer()
   if(logging!==options.logging){
    if(logging)record('stop')
    logging=options.logging
    if(logging)record('start')
   }
   configStore.set('diagnostics',{logging,mcp:options.mcp})
   if(options.mcp&&!server)await openServer()
  }catch{error='connect';stopServer();configStore.set('diagnostics',{logging,mcp:false})}
  finally{applying=false}
  return status()
 }
 const asleep=()=>record('sleep')
 const awake=()=>record('resume')
 function start(){
  session++;live=true;data={failed:new Set()}
  powerMonitor.on('suspend',asleep);powerMonitor.on('resume',awake)
  queue(()=>history.rotate(Date.now()))
  const opts=configStore.get('diagnostics')
  if(opts)void apply(opts)
  interval=setInterval(()=>record('sample'),15000)
 }
 function stop(){
  session++;live=false;stopServer()
  powerMonitor.removeListener('suspend',asleep);powerMonitor.removeListener('resume',awake)
  clearInterval(interval);record('stop');logging=false
 }
 const connection=()=>server&&{url:server.url,headers:{Authorization:'Bearer '+token}}
 async function handle(action,input){
  if(action==='apply')return apply(input)
  if(action==='status')return status()
  if(action==='config'&&server){
   if(!testing)clipboard.writeText(JSON.stringify({mcpServers:{'ai-usage':{type:'http',...connection()}}},null,2))
   return {ok:true}
  }
  if(action==='open'){
   await pending
   return {ok:testing||!(await shell.openPath(dir))}
  }
  if(action==='report'||action==='timeline'){
   if(input!==null&&(!Number.isSafeInteger(input)||input<=0||input>Date.now()))return {ok:false}
   await pending
   const result=await history.window(input??undefined)
   if(!result.rows.length)return {empty:true}
   if(action==='timeline')return result
   const text=JSON.stringify({application:'AI Usage',...result})
   if(!testing)clipboard.writeText(text)
   return {ok:true,count:result.rows.length}
  }
  return {ok:false}
 }
 return {start,stop,update,handle,...(testing?{connection}:{})}
}
