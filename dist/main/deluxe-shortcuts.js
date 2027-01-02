import {execFile} from 'node:child_process'
import {constants,copyFileSync,statSync,lstatSync,mkdtempSync,rmSync,unlinkSync} from 'node:fs'
import {join,dirname,win32} from 'node:path'
import {tmpdir} from 'node:os'
import {promisify} from 'node:util'

const locations=['desktop','startup']
const filenames=['AI Usage.lnk','Codex Usage.lnk']
const marker='AI Usage · Windows shortcut'
const same=(a,b)=>!!a&&!!b&&win32.resolve(a).toLowerCase()===win32.resolve(b).toLowerCase()

// Respect redirected Windows known folders. No path or command comes from the UI.
async function startupFolder(){
 const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const {stdout}=await promisify(execFile)(ps,['-NoProfile','-NonInteractive','-Command',
  '[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);[Environment]::GetFolderPath("Startup")'],
  {windowsHide:true,timeout:7000,encoding:'utf8'})
 return stdout.trim()
}

export function shortcutManager({shell,exe,folders,legacy,previous}){
 function inspect(dir){
  if(!dir||!win32.isAbsolute(dir)||!statSync(dir).isDirectory())throw Error('folder')
  const found=filenames.filter(name=>lstatSync(join(dir,name),{throwIfNoEntry:false}))
  if(found.length>1)return {state:'duplicate'}
  for(const name of found){
   const file=join(dir,name)
   const info=lstatSync(file,{throwIfNoEntry:false})
   if(!info)continue
   if(!info.isFile()||info.isSymbolicLink()||info.nlink!==1)return {state:'conflict'}
   let link
   try{link=shell.readShortcutLink(file)}catch{return {state:'conflict'}}
   if(link.args)return {state:'conflict'}
   if(link.description!==marker){
    if(name===filenames[1]&&same(link.target,legacy)&&link.description==='Codexの利用枠とクレジット残高を表示')return {state:'legacy',file}
    return {state:'conflict'}
   }
   if(same(link.target,exe))return {state:'present',file}
   if(link.description===marker&&same(link.target,previous))return {state:'previous',file}
   if(win32.isAbsolute(link.target||'')&&/\.exe$/i.test(link.target))return {state:'other',file}
   return {state:'conflict'}
  }
  return {state:'absent',file:join(dir,filenames[0])}
 }
 function change(dir,action){
  const {state,file}=inspect(dir)
  if(action==='remove'&&state==='present'){
   unlinkSync(file)
  }else if(action==='create'&&state==='absent'){
   const temp=mkdtempSync(join(tmpdir(),'ai-usage-link-'))
   try{
    const source=join(temp,filenames[0])
    if(!shell.writeShortcutLink(source,'create',options))throw Error('create')
    copyFileSync(source,file,constants.COPYFILE_EXCL)
   }finally{rmSync(temp,{recursive:true,force:true})}
  }else if((action==='switch'&&['legacy','other'].includes(state))||state==='previous'&&['refresh','switch'].includes(action)){
   if(!shell.writeShortcutLink(file,'update',options))throw Error('replace')
  }else if(action==='refresh')return state
  else if(action!=='status')throw Error('changed')
  const after=inspect(dir).state
  if(action!=='status'&&after!==(action==='remove'?'absent':'present'))throw Error('verify')
  return after
 }
 const options={target:exe,cwd:dirname(exe),description:marker,args:'',icon:exe,iconIndex:0}
 return async(location,action='status')=>{
  if(!locations.includes(location)||!['status','create','remove','switch','refresh'].includes(action))return 'invalid'
  try{return change(await folders[location](),action)}
  catch{return 'error'}
 }
}

export function windowsShortcuts(app,shell,previous,testRoot){
 const exe=process.env.PORTABLE_EXECUTABLE_FILE||process.execPath
 if(process.platform!=='win32'||!app.isPackaged||!win32.isAbsolute(exe)||!exe.toLowerCase().endsWith('.exe'))return async()=>'unsupported'
 const folders=testRoot?{
  desktop:()=>join(testRoot,'Desktop'),startup:()=>join(testRoot,'Startup')
 }:{desktop:()=>app.getPath('desktop'),startup:startupFolder}
 const legacy=process.env.LOCALAPPDATA&&join(process.env.LOCALAPPDATA,'Programs','Codex Usage','Codex Usage.exe')
 return shortcutManager({shell,exe,folders,previous,legacy})
}
