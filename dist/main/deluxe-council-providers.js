import {execFile} from 'node:child_process'
import {setTimeout as pause} from 'node:timers/promises'
import {access,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {homedir,tmpdir} from 'node:os'
import {join,delimiter,isAbsolute} from 'node:path'
import {resolveCodexExecutable} from '../monitor/account-usage.js'
import {resolveMuseCommand} from '../monitor/muse-usage.js'
import {resolveAgyExecutable} from '../monitor/antigravity-usage.js'
import {strataModels} from './deluxe-data.js'

// No command interpreter, project directory or question in argv. Keep the
// providers' own login stores, but don't opt into developer key billing.
export function runText(file,args,input,signal,cwd,isolateHome=false){
 signal.throwIfAborted()
 const env={...process.env}
 // Antigravity keeps its Windows sign-in. Exclude personal plugins, MCP and project rules.
 if(isolateHome)Object.assign(env,{USERPROFILE:cwd,HOME:cwd})
 for(const k of Object.keys(env))if(/^(OPENAI|ANTHROPIC|XAI|GEMINI|GOOGLE|GROK|MUSE|META|CLAUDE|CODEX)_(API_KEY|BASE_URL|API_BASE|AUTH_TOKEN)$/i.test(k))delete env[k]
 return new Promise((resolve,reject)=>{
  const child=execFile(file,args,{cwd,env,windowsHide:true,signal,maxBuffer:768*1024,encoding:'utf8'},(error,out,err)=>{
   if(error){
    const msg=out+'\n'+err
    const reason=/quota|rate.limit|usage limit|limit reached/i.test(msg)?'limit':/sign.in|log.in|login|authenticat|unauthoriz|token expired/i.test(msg)?'login':'failed'
    reject(new Error(reason))
   }else resolve(out.trim())
  })
  child.stdin?.on('error',()=>{})
  child.stdin?.end(input,'utf8')
 })
}
async function exe(...paths){
 for(const file of paths)if(isAbsolute(file)&&/\.exe$/i.test(file)){
  try{await access(file);return file}catch{}
 }
 throw Error('missing')
}
const search=name=>(process.env.PATH||'').split(delimiter).filter(isAbsolute).map(dir=>join(dir,name+'.exe'))
async function cli(name,make){
 try{
  const [file,commandArgs]=await make()
  if(!file||!file.endsWith('.exe'))throw Error('missing')
  return {name,async ask(text,signal){
   const cwd=await mkdtemp(join(tmpdir(),'ai-usage-council-'))
   try{
    let args=commandArgs
    if(name==='Muse Code'){
     await writeFile(join(cwd,'input.txt'),text,{mode:0o600})
     args=[...args,'--prompt-file','input.txt']
     text=''
    }
    const agy=name==='Antigravity'
    if(agy)text=JSON.stringify({event:'user',message:{content:text}})+'\n'
    const raw=await runText(file,args,text,signal,cwd,agy)
    if(agy){
     const result=raw.split(/\r?\n/).map(l=>JSON.parse(l)).find(e=>e.event==='result')?.result
     if(!result||result.error||result.status==='ERROR')throw Error('failed')
     return result.response
    }
    if(name!=='Codex')return raw
    const events=raw.split(/\r?\n/).map(line=>JSON.parse(line))
    return events.filter(e=>e.type==='item.completed'&&e.item?.type==='agent_message').at(-1)?.item.text
   }finally{await rm(cwd,{recursive:true,force:true,maxRetries:2}).catch(()=>{})}
  }}
 }catch{return {name,reason:'missing'}}
}
async function read(port,path){
 try{
  const res=await fetch('http://127.0.0.1:'+port+path,{redirect:'error',signal:AbortSignal.timeout(1600)})
  if(res.ok)return await res.json()
 }catch{}
}
function local(engine,port,id,cold=false){
 return {name:engine+' · '+id,local:true,async ask(text,signal){
  const body={model:id,messages:[{role:'user',content:text}],stream:false,max_tokens:850}
  if(cold)body.ttl=5
  // A warm Qwen model can consume the entire output budget before emitting an answer.
  if(engine==='Ollama'&&/qwen3/i.test(id))Object.assign(body,{reasoning_effort:'none',temperature:0.15,max_tokens:1024})
  if(engine==='LM Studio'){body.reasoning_effort='none';body.max_tokens=1700}
  const res=await fetch('http://127.0.0.1:'+port+'/v1/chat/completions',{method:'POST',redirect:'error',signal,headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  if(!res.ok){
   const oom=res.status===500&&/memory|VRAM|out of resources/i.test(await res.text())
   throw Error(oom||res.status===503||res.status===429?'busy':'failed')
  }
  const message=(await res.json()).choices?.[0]?.message?.content
  // Give only our on-demand instance time to expire before another GPU round.
  // Never issue an unload command for a model the user may be using elsewhere.
  if(cold){
   for(let i=0;i<12;i++){
    await pause(1000,undefined,{signal})
    const state=await read(port,'/api/v1/models')
    if(!state?.models?.some(m=>m.key===id&&m.loaded_instances?.length))break
   }
  }
  return message
 }}
}
export function localMembers([ollama,lm,s0,s1,quick]){
 const models=[]
 for(const m of ollama?.models||[])if(m.name&&!m.remote_host&&!m.remote_model&&!/:cloud$|-cloud$/.test(m.name))models.push(local('Ollama',11434,m.name))
 if(quick?.data?.some(m=>m.owned_by==='local-t3-fast'&&m.id==='qwen3.5-t3:4b')&&!models.some(m=>m.name.endsWith(' · qwen3.5-t3:4b')))models.push(local('Ollama',11435,'qwen3.5-t3:4b'))
 for(const m of lm?.models||[])if(m.key&&m.type!=='embedding'&&m.loaded_instances?.length)models.push(local('LM Studio',1234,m.key))
 // The registered LM Studio text model supports on-demand loading. Do not
 // pick a model arbitrarily from the downloaded catalog.
 if(!models.some(m=>m.name.startsWith('LM Studio · '))&&lm?.models?.some(m=>m.type==='llm'&&m.key==='qwen/qwen3.5-9b'))models.push(local('LM Studio',1234,'qwen/qwen3.5-9b',true))
 for(const id of strataModels([s0,s1])||[])models.push(local('Strata',strataModels([s0])?.includes(id)?8080:8082,id))
 return models
}
export async function discover(){
 const providers=await Promise.all([
  cli('Codex',async()=>[await resolveCodexExecutable(),['exec','--ignore-user-config','--ephemeral','--sandbox','read-only','--skip-git-repo-check','--disable','shell_tool','--disable','multi_agent','--disable','apps','--disable','plugins','-c','web_search="disabled"','-c','project_doc_max_bytes=0','--json','-']]),
  cli('Antigravity',async()=>[await resolveAgyExecutable(),['--no-server','--disable-slash-commands','--settings',JSON.stringify({toolPermission:'strict',agentMode:'plan'}),'--input-format','stream-json','--output-format','stream-json','--print-timeout','82s','--print=']]),
  cli('Muse Code',async()=>{
   const {command,args}=await resolveMuseCommand()
   const options=['exec','--preset','empty','--disable-write','--disable-shell','--disable-web-tools','--disable-reminders','--disable-request-user-input','--no-foreign-personal-context','--no-session-log','--approval-judge','off']
   return command==='wsl.exe'?[command,[...args.slice(0,3),'timeout','85',args[3],...options]]:[command,options]
  }),
  cli('Claude Code',async()=>[await exe(join(homedir(),'.local','bin','claude.exe'),join(process.env.APPDATA||'','npm','node_modules','@anthropic-ai','claude-code','bin','claude.exe'),...search('claude')),['-p','--tools','','--strict-mcp-config','--disable-slash-commands','--no-session-persistence','--setting-sources','']]),
  cli('Grok Build',async()=>[await exe(join(homedir(),'.grok','bin','grok.exe'),...search('grok')),['--no-memory','--disable-web-search','--permission-mode','dontAsk','--tools','','-p']]),
  Promise.all([read(11434,'/api/ps'),read(1234,'/api/v1/models'),read(8080,'/v1/models'),read(8082,'/v1/models'),read(11435,'/v1/models')]).then(localMembers)
 ])
 return providers.flat()
}
