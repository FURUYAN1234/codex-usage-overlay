import {BrowserWindow,ipcMain,app,clipboard,dialog,shell} from 'electron'
import {readFile,writeFile} from 'node:fs/promises'
import {localSpeech,localVoices} from './deluxe-speech.js'
import {join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {discover} from './deluxe-council-providers.js'
import {convene,selectedMembers} from './deluxe-council.js'
import {dictate} from './deluxe-dictation.js'

const page=fileURLToPath(new URL('../renderer/deluxe/council.html',import.meta.url))
const preload=fileURLToPath(new URL('deluxe-council-preload.cjs',import.meta.url))
// Bound each session separately. Write one JSON array without joining the whole archive.
function* archiveChunks(records){
 yield '[\n'
 for(const [index,record] of records.entries()){
  if(index)yield ',\n'
  yield record
 }
 yield '\n]\n'
}
export function setupCouncil(testing,quotaSeen,shouldFloat=()=>false){
 const visible=!testing||process.argv.includes('--council-window-test')
 let win,job,roster,ready=false,closing=false
 const syncTop=()=>{
  if(!win||win.isDestroyed())return
  const top=Boolean(shouldFloat?.())
  if(win.isAlwaysOnTop()!==top)win.setAlwaysOnTop(top)
 }
 const valid=e=>win&&!win.isDestroyed()&&e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame&&e.senderFrame.url===pathToFileURL(page).href
 ipcMain.handle('council:voices',e=>valid(e)?localVoices():[])
 ipcMain.handle('council:speech',async(e,voice,text)=>{
  if(!valid(e))return
  if(voice!=='kome')return localSpeech({voice,text},e.sender.id)
  const files={wasm:'kome.wasm',yomi:'mame-yomi.lzma',words:'words.lzma',voice:'voice.lzma'}
  return Object.fromEntries(await Promise.all(Object.entries(files).map(async([key,file])=>
   [key,new Uint8Array(await readFile(new URL('../renderer/deluxe/kome/'+file,import.meta.url)))])))
 })
 ipcMain.handle('council:members',async e=>{
  if(!valid(e)||job)return []
  const list=await discover()
  if(!valid(e)||job)return []
  roster=list
  return list.map(({name,reason,local})=>({name,reason,local:!!local,quota:!local&&quotaSeen(name)}))
 })
 async function run(e,fn){
  if(!valid(e)||job)return {error:'busy'}
  const controller=job=new AbortController()
  try{return await fn(controller.signal)}
  catch(error){
   const reason=controller.signal.aborted?'stopped':error.message
   return {error:['input','quorum','summary','stopped','changed'].includes(reason)?reason:'failed'}
  }finally{if(job===controller)job=null}
 }
 const acceptable=s=>typeof s==='string'&&s.length>0&&s.length<=4000000
 ipcMain.handle('council:copy',(e,text)=>{
  if(!valid(e)||job||!acceptable(text)||text.includes('\0'))return false
  try{
   clipboard.writeText(text)
   // Windows may normalize line endings. Never expose clipboard contents over IPC.
   return clipboard.readText().replace(/\r\n/g,'\n')===text.replace(/\r\n/g,'\n')
  }catch{return false}
 })
 ipcMain.handle('council:save',async(e,format,text)=>{
  const archive=format==='json'&&Array.isArray(text)
  if(!valid(e)||job||!['txt','json'].includes(format))throw Error('invalid')
  if(archive){
   for(const item of text)if(!acceptable(item)||!JSON.parse(item)?.startedAt)throw Error('invalid record')
  }else if(!acceptable(text))throw Error('invalid')
  const name='AI-Usage-Council-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+format
  const dest=testing?{filePath:join(process.env.CODEX_USAGE_DELUXE_QA,'export.'+format)}:
   await dialog.showSaveDialog(win,{defaultPath:name,filters:[{name:format.toUpperCase(),extensions:[format]}]})
  if(dest.canceled||!dest.filePath||!valid(e))return false
  if(!dest.filePath.toLowerCase().endsWith('.'+format))throw Error('invalid extension')
  const content=archive?archiveChunks(text):format==='txt'?'\uFEFF'+text.replace(/\r?\n/g,'\r\n'):text
  await writeFile(dest.filePath,content,'utf8')
  return true
 })
 ipcMain.handle('council:settings',async(e,type)=>{
  if(!valid(e)||job||!['permission','sound'].includes(type))return
  await shell.openExternal(type==='permission'?'ms-settings:privacy-microphone':'ms-settings:sound')
 })
 ipcMain.handle('council:dictate',e=>run(e,signal=>dictate(signal,level=>{
  if(!signal.aborted&&valid(e))e.sender.send('council:level',level)
 },testing)))
 ipcMain.handle('council:start',(e,q,names)=>run(e,async signal=>{
  const list=selectedMembers(roster,await discover(),names)
  signal.throwIfAborted()
  return convene(list,q,data=>{
   if(!signal.aborted&&valid(e))e.sender.send('council:event',data)
  },signal)
 }))
 ipcMain.on('council:cancel',e=>{if(valid(e))job?.abort()})
 app.on('before-quit',()=>{closing=true;job?.abort()})
 const close=()=>{
  job?.abort()
  if(win&&!win.isDestroyed())win.close()
 }
 const open=()=>{
  if(closing)return
  if(win&&!win.isDestroyed()){
   syncTop()
   if(visible&&ready){
    if(win.isMinimized())win.restore()
    syncTop()
    win.show()
    win.moveTop()
    win.focus()
   }
   return
  }
  win=null;ready=false
  const w=win=new BrowserWindow({width:1110,height:820,minWidth:540,minHeight:550,show:false,autoHideMenuBar:true,
   alwaysOnTop:Boolean(shouldFloat?.()),
   backgroundColor:'#091321',webPreferences:{preload,contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}})
  w.removeMenu()
  w.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  w.webContents.on('will-navigate',e=>e.preventDefault())
  w.webContents.on('did-start-navigation',()=>{job?.abort();roster=null})
  w.webContents.on('render-process-gone',()=>{if(!w.isDestroyed())w.close()})
  w.on('restore',syncTop)
  w.once('closed',()=>{if(win!==w)return;job?.abort();win=null;ready=false;roster=null})
  w.once('ready-to-show',()=>{
   if(win!==w||w.isDestroyed())return
   ready=true
   syncTop()
   if(visible&&!closing){w.show();w.moveTop();w.focus()}
  })
  w.loadFile(page).catch(()=>{if(!w.isDestroyed())w.close()})
 }
 open.isOpen=()=>!!win&&!win.isDestroyed()
 open.close=close
 open.syncTop=syncTop
 return open
}
