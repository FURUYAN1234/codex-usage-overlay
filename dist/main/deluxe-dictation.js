import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// One Windows recognizer supplies both the meter and the final transcript.
export const recognitionScript=String.raw`
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$engine=[System.Speech.Recognition.SpeechRecognitionEngine]::new([Globalization.CultureInfo]::GetCultureInfo('ja-JP'))
try{
 $engine.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
 $engine.InitialSilenceTimeout=[TimeSpan]::FromSeconds(8)
 foreach($root in 'HKCU:','HKLM:'){
  $key=$root+'/Software/Microsoft/Windows/CurrentVersion/CapabilityAccessManager/ConsentStore/microphone'
  foreach($path in $key,($key+'/NonPackaged')){
   if((Get-ItemPropertyValue -LiteralPath $path -Name Value -ErrorAction SilentlyContinue) -eq 'Deny'){[Console]::WriteLine('denied');return}
  }
 }
 $engine.SetInputToDefaultAudioDevice()
 Register-ObjectEvent -InputObject $engine -EventName RecognizeCompleted -SourceIdentifier Done | Out-Null
 Register-ObjectEvent -InputObject $engine -EventName AudioLevelUpdated -SourceIdentifier Meter | Out-Null
 $engine.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Single)
 [Console]::WriteLine('L0')
 do{
  Start-Sleep -Milliseconds 60
  $peak=[int]$engine.AudioLevel
  foreach($e in @(Get-Event -SourceIdentifier Meter -ErrorAction SilentlyContinue)){
   $peak=[Math]::Max($peak,[int]$e.SourceEventArgs.AudioLevel)
   Remove-Event -EventIdentifier $e.EventIdentifier
  }
  [Console]::WriteLine('L'+$peak)
  $done=Get-Event -SourceIdentifier Done -ErrorAction SilentlyContinue
 }while(!$done)
 if($done.SourceEventArgs.Error){throw $done.SourceEventArgs.Error}
 [Console]::WriteLine('T'+$done.SourceEventArgs.Result.Text)
}finally{
 Unregister-Event -SourceIdentifier Meter -ErrorAction SilentlyContinue
 Unregister-Event -SourceIdentifier Done -ErrorAction SilentlyContinue
 $engine.Dispose()
}
exit 0
`
export function dictate(signal,onLevel,fixture=false){
 const ps=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const script=fixture?recognitionScript.replace('$engine.SetInputToDefaultAudioDevice()',"$engine.SetInputToWaveFile((Join-Path $env:CODEX_USAGE_DELUXE_QA 'voice.wav'))"):recognitionScript
 return new Promise((resolve,reject)=>{
  const child=execFile(ps,['-NoProfile','-NonInteractive','-Command',script],{
   windowsHide:true,signal:AbortSignal.any([signal,AbortSignal.timeout(30000)]),cwd:tmpdir(),encoding:'utf8'
  },(error,stdout)=>{
   if(error)return reject(error)
   if(/^denied/m.test(stdout))return resolve({error:'denied'})
   resolve({text:stdout.match(/^T(.*)$/m)?.[1]||''})
  })
  let pending=''
  child.stdout.on('data',chunk=>{
   const lines=(pending+chunk).split(/\r?\n/)
   pending=lines.pop()
   for(const line of lines)if(/^L\d+$/.test(line))onLevel(Math.min(100,Number(line.slice(1))))
  })
 })
}
