import {localVoices,localSpeech,isLocalVoice} from './deluxe-speech.js'
import {readFile} from 'node:fs/promises'
import {nextAlert} from '../renderer/deluxe/next.js'
import {app,BrowserWindow,ipcMain,screen,powerSaveBlocker} from 'electron'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {configStore} from '../config/store.js'
import {checkDue,normalizeAlarm} from './deluxe-schedule.js'
import {pcZone,validZone} from '../renderer/deluxe/time.js'

export function createAlarms(normal,deluxe,testing,settings){
 let rows=configStore.get('alarms',[]),popup,ringing=[]
 if(!Array.isArray(rows))rows=[]
 const page=fileURLToPath(new URL('../renderer/deluxe/ring.html',import.meta.url))
 const allowed=e=>[normal,deluxe.window,popup].some(w=>w&&!w.isDestroyed()&&e.sender===w.webContents&&e.senderFrame===w.webContents.mainFrame)
 let mode=configStore.get('sleepMode','off'),blocker=null,kind=null,next
 const currentZone=()=>{const z=configStore.get('alarmZone');return validZone(z)?z:pcZone()}
 function prevent(type){
  if(type===kind)return
  if(blocker!=null){powerSaveBlocker.stop(blocker);blocker=null}
  kind=type
  if(type)blocker=powerSaveBlocker.start(type)
 }
 app.once('will-quit',()=>prevent(null))
 function schedule(){
  next=nextAlert(rows,Date.now(),currentZone())
  prevent(mode==='display'?'prevent-display-sleep':mode==='alarms'&&(next||ringing.length)?'prevent-app-suspension':null)
  const win=deluxe.window
  if(win&&!win.isDestroyed())win.webContents.send('deluxe:data','nextAlert',next)
 }
 const persist=()=>{configStore.set('alarms',rows);schedule()}
 schedule()
 const signal=()=>{
  const w=deluxe.window
  if(w&&!w.isDestroyed())w.webContents.send('deluxe:data','ringing',!!ringing.length)
 }
 function clear(snooze){
  if(snooze){
   for(const a of rows)if(ringing.some(x=>x.id===a.id))a.snooze=Date.now()+(a.snoozeMinutes||5)*60000
   persist()
  }
  ringing=[];signal();schedule()
  if(popup&&!popup.isDestroyed())popup.destroy()
  popup=null
 }
 function notify(due){
  ringing.push(...due);signal();schedule()
  if(popup){popup.webContents.send('alarm:changed');return}
  const display=deluxe.window?screen.getDisplayMatching(deluxe.window.getBounds()):screen.getPrimaryDisplay()
  const {x,y,width,height}=display.bounds
  const w=new BrowserWindow({x:Math.round(x+(width-480)/2),y:Math.round(y+(height-400)/2),width:480,height:400,frame:false,show:false,alwaysOnTop:true,resizable:false,skipTaskbar:false,backgroundColor:'#080f20',
   webPreferences:{additionalArguments:testing?['--deluxe-qa']:[],preload:fileURLToPath(new URL('deluxe-preload.cjs',import.meta.url)),sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false,autoplayPolicy:'no-user-gesture-required'}})
  popup=w
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  w.webContents.on('will-navigate',e=>e.preventDefault())
  if(testing)w.webContents.setAudioMuted(true)
  w.once('ready-to-show',()=>{if(!testing&&!w.isDestroyed()){w.setAlwaysOnTop(true,'pop-up-menu');w.showInactive();w.flashFrame(true)}})
  w.on('closed',()=>{if(popup===w){popup=null;ringing=[];signal();schedule()}})
  w.loadFile(page).catch(()=>{if(!w.isDestroyed())w.close()})
 }
 ipcMain.handle('alarm:control',async(e,action,data)=>{
  if(!allowed(e)&&!(action==='sleepMode'&&settings?.allowed(e)))return
  if(action==='localVoices')return localVoices()
  if(action==='synthesize')return localSpeech(data,e.sender.id)
  if(action==='voice'){
   const voices={mini:'voice-16kb.lzma',mid:'voice-30kb.lzma',full:'voice.lzma'}
   if(typeof data!=='string'||!Object.hasOwn(voices,data))return
   const files={wasm:'kome.wasm',yomi:'mame-yomi.lzma',words:'words.lzma',voice:voices[data]}
   return Object.fromEntries(await Promise.all(Object.entries(files).map(async([k,f])=>[k,new Uint8Array(await readFile(new URL('../renderer/deluxe/kome/'+f,import.meta.url)))])))
  }
  if(action==='ringing')return ringing
  if(e.sender===popup?.webContents){
   if(e.senderFrame.url===pathToFileURL(page).href&&['stop','snooze'].includes(action))clear(action==='snooze')
   return
  }
  if(action==='zone'&&(data==='auto'||validZone(data))){configStore.set('alarmZone',data);schedule()}
  if(action==='sleepMode'){
   if(['off','alarms','display'].includes(data)){mode=data;configStore.set('sleepMode',mode);schedule()}
   return {mode,active:blocker!==null&&powerSaveBlocker.isStarted(blocker),kind}
  }
  if(action==='add'&&rows.length<24){
   const alarm=normalizeAlarm(data,Date.now(),currentZone())
   if(alarm&&isLocalVoice(alarm.voice)){
    const selected=(await localVoices()).find(v=>v.id===alarm.voice)
    if(!selected||!allowed(e))return rows
    alarm.voiceName=selected.name
   }
   if(alarm&&rows.length<24){rows.push(alarm);persist()}
  }
  if(action==='delete'){rows=rows.filter(a=>a.id!==data);persist()}
  if(action==='toggle'){
   const row=rows.find(a=>a.id===data)
   if(row){row.enabled=!row.enabled;row.snooze=null;row.created=Date.now();if(row.repeat==='timer'&&row.enabled)row.deadline=row.created+row.seconds*1000;persist()}
  }
  if(action==='cancel'){const row=rows.find(a=>a.id===data);if(row){row.snooze=null;persist()}}
  return rows
 })
 const timer=setInterval(()=>{
  if(!rows.length)return
  const zone=configStore.get('alarmZone')
  const due=checkDue(rows,Date.now(),zone&&zone!=='auto'?zone:pcZone())
  if(due.length){persist();notify(due)}
  else if(next&&next.at<Date.now()-60000)schedule()
 },1000)
 normal.once('closed',()=>{clearInterval(timer);clear(false)})
 return {get popup(){return popup}}
}
