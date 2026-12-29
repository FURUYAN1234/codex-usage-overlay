import {execFile} from 'node:child_process'
import path from 'node:path'

// Only the fixed program is passed on the command line. User text goes to
// SynthesizeTextToStreamAsync as plain text via UTF-8 JSON on standard input.
const script=String.raw`
$ErrorActionPreference='Stop'
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$job=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd())
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$type=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$voices=@($type::AllVoices | Where-Object {$_.Language -eq 'ja-JP'})
function Get-LocalVoiceKey($item) { 'win:'+($item.Id -split '\\')[-1] }
if($job.action -eq 'list'){
 $items=@(foreach($item in $voices){@{id=(Get-LocalVoiceKey $item);name=$item.DisplayName}})
 [Console]::Write((ConvertTo-Json -InputObject $items -Compress))
 exit 0
}
$found=@($voices|Where-Object {(Get-LocalVoiceKey $_) -ceq $job.voice})
if($found.Count -ne 1){exit 3}
$s=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
try{
 $s.Voice=$found[0]
 if((Get-LocalVoiceKey $s.Voice) -cne $job.voice){exit 3}
 $op=$s.SynthesizeTextToStreamAsync($job.text)
 $async=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetGenericArguments().Count -eq 1 -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation' + [char]96 + '1'} | Select-Object -First 1
 $task=$async.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null,@($op))
 $stream=$task.GetAwaiter().GetResult()
 $bytes=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream)
 try{$bytes.CopyTo([Console]::OpenStandardOutput())}finally{$bytes.Dispose();$stream.Dispose()}
}finally{$s.Dispose()}
`
export const isLocalVoice=id=>typeof id==='string'&&/^win:[a-zA-Z0-9_.-]{1,120}$/.test(id)
function run(job,signal){
 return new Promise((resolve,reject)=>{
  const executable=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const child=execFile(executable,['-NoProfile','-NonInteractive','-Command',script],{
   windowsHide:true,signal,encoding:'buffer',maxBuffer:6*1024*1024,timeout:8500
  },(error,stdout)=>error?reject(new Error('Local voice unavailable')):resolve(stdout))
  child.stdin.on('error',()=>reject(new Error('Voice input unavailable')))
  child.stdin.end(JSON.stringify(job))
 })
}
let listing,cache,expires=0
export async function localVoices(){
 if(process.platform!=='win32')return []
 if(cache&&Date.now()<expires)return cache
 if(!listing){
  listing=run({action:'list'}).then(bytes=>{
   const list=JSON.parse(bytes.toString('utf8'))
   const voices=list.filter(v=>isLocalVoice(v.id)&&typeof v.name==='string'&&v.name.length<=80)
   if(voices.length){cache=voices;expires=Date.now()+60000}
   return voices
  }).catch(()=>[]).finally(()=>{listing=undefined})
 }
 return listing
}
const active=new Map()
export async function localSpeech(input,owner){
 if(process.platform!=='win32'||!isLocalVoice(input?.voice)||typeof input.text!=='string'||
    !input.text.trim()||input.text.length>100)return null
 // A new preview supersedes a pending one in the same window only.
 active.get(owner)?.abort()
 const controller=new AbortController()
 active.set(owner,controller)
 try{
  const wave=await run({voice:input.voice,text:input.text},controller.signal)
  if(wave.length<48||wave.toString('ascii',0,4)!=='RIFF'||wave.toString('ascii',8,12)!=='WAVE')return null
  return new Uint8Array(wave)
 }catch{return null}
 finally{if(active.get(owner)===controller)active.delete(owner)}
}
