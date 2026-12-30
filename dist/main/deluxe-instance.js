import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'

// Only the process that holds Electron's profile lock can decide to exit.
// No other process is terminated and no executable supplied by a peer is run.
export function newerRelease(next,current){
 const valid=s=>typeof s==='string'&&/^\d\.\d\.\d$/.test(s)
 return valid(next)&&valid(current)&&next>current
}
function alive(pid){
 if(!Number.isSafeInteger(pid)||pid<=0)return false
 try{process.kill(pid,0);return true}catch(e){return e.code!=='ESRCH'}
}
export function instanceHandoff(app){
 const info=join(app.getPath('userData'),'usage-instance.json')
 const version=app.getVersion()
 const executable=process.env.PORTABLE_EXECUTABLE_FILE||process.execPath
 const read=()=>{try{return JSON.parse(readFileSync(info,'utf8'))}catch{return null}}
 const prior=read()
 const latest=prior?.latest||{version:prior?.version,executable:prior?.executable}
 const previous=latest.executable
 const advance=newerRelease(version,latest.version)
 const managed=advance||!previous?{version,executable}:latest
 const write=extra=>{
  try{writeFileSync(info,JSON.stringify({pid:process.pid,version,executable,latest:managed,...extra}),{mode:0o600})}catch{}
 }
 async function acquire(onLegacy){
  const upgrade=newerRelease(version,prior?.version)&&alive(prior.pid)
  if(app.requestSingleInstanceLock(upgrade?{upgrade:version,owner:prior.pid,candidate:process.pid}:{}))return true
  if(!upgrade){
   if(onLegacy&&!alive(prior?.pid)){
    // Releases before 1.8.4 cannot receive an upgrade request.
    await delay(1400)
    if(alive(read()?.pid))return false
    if(app.requestSingleInstanceLock())return true
    while(await onLegacy())if(app.requestSingleInstanceLock())return true
   }
   return false
  }
  // The old process drains its requests and saves settings on normal quit.
  for(let i=0;i<450;i++){
   await delay(100)
   if(!alive(prior.pid))return app.requestSingleInstanceLock()
   const owner=read()
   if(owner?.declined===process.pid||owner?.pid!==prior.pid)return false
  }
  return false
 }
 function respond(data,blocked){
  if(data?.owner!==process.pid||!newerRelease(data.upgrade,version)||!alive(data.candidate))return false
  if(blocked)write({declined:data.candidate})
  else app.quit()
  return true
 }
 return {acquire,respond,previous,advance,ready:()=>write({})}
}
