// The standard toolbar includes a button named "deluxe". A named DOM element
// must not shadow the preload bridge used by Mini and Standard.
export const alarmBridge=()=>typeof window.codexUsage?.alarms==='function'?window.codexUsage:window.deluxe
import {t} from './locale.js'
export const voices={off:'OFF',mini:'kome-min · 15.8 KB',mid:'kome-30k · 30.4 KB',full:'kome · 58.9 KB'}
export function tones(){return {pulse:t('パルス','Pulse'),echo:t('エコー','Echo'),bell:t('ベル','Bell'),off:t('なし','None')}}
export function playAlert(a,repeat=false,onError=()=>{},onEnd=()=>{}){
 const ctx=new AudioContext(),meter=ctx.createAnalyser()
 meter.connect(ctx.destination)
 const samples=new Float32Array(meter.fftSize)
 let interval,worker,deadline,stopped=false
 function stop(){
  if(stopped)return
  stopped=true;onEnd()
  clearTimeout(deadline);clearInterval(interval);clearInterval(test)
  worker?.terminate()
  if(ctx.state!=='closed')void ctx.close()
 }
 const test=setInterval(()=>{
  meter.getFloatTimeDomainData(samples)
  if(samples.some(s=>Math.abs(s)>.002)){document.body.dataset.signal='ok';clearInterval(test)}
 },30)
 function ping(at){
  if(a.tone==='off')return
  const preset={pulse:[740,990,.26,2],echo:[510,390,.38,2],bell:[1080,1078,.7,1]}[a.tone]||[740,990,.26,2]
  const [start,end,length,count]=preset
  for(let i=0;i<count;i++){
   const when=at+i*(length+.04),osc=ctx.createOscillator(),gain=ctx.createGain()
   osc.frequency.setValueAtTime(start,when)
   osc.frequency.exponentialRampToValueAtTime(end,when+length*.8)
   gain.gain.setValueAtTime(.0001,when)
   gain.gain.exponentialRampToValueAtTime(.105/(i+1),when+.025)
   gain.gain.exponentialRampToValueAtTime(.0001,when+length)
   osc.connect(gain);gain.connect(meter);osc.start(when);osc.stop(when+length+.01)
  }
 }
 function play(pcm){
  if(stopped)return
  const sound=a.tone!=='off'&&a.sequence!=='voiceOnly'
  let buffer
  if(pcm?.length){
   buffer=ctx.createBuffer(1,pcm.length,24000);buffer.copyToChannel(pcm,0)
   document.body.dataset.voice=String(pcm.length)
   if(window.deluxe?.testing)window.qaVoice=pcm
  }
  const limit=!repeat?1:a.plays==='three'?3:a.plays==='loop'?Infinity:1
  let count=0
  function cycle(){
   if(stopped)return
   const at=ctx.currentTime+.025
   const speechStart=sound&&a.sequence!=='voiceFirst'?.94:0
   const toneStart=buffer&&a.sequence==='voiceFirst'?buffer.duration+.25:0
   if(sound)ping(at+toneStart)
   if(buffer){
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    gain.gain.value=.58;source.buffer=buffer;source.connect(gain);gain.connect(meter)
    source.start(at+speechStart)
   }
   count++
   if(window.deluxe?.testing)document.body.dataset.cycles=String(count)
   const length=Math.max(buffer?speechStart+buffer.duration:0,sound?toneStart+.86:0)
   if(count<limit&&(sound||buffer))deadline=setTimeout(cycle,(length+1)*1000)
   else if(repeat&&!a.plays&&sound){
    interval=setInterval(()=>ping(ctx.currentTime),Math.max(3000,(length+.85)*1000))
    deadline=setTimeout(stop,60000)
   }else deadline=setTimeout(stop,(length+.16)*1000)
  }
  cycle()
 }
 async function start(){
 await ctx.resume()
 if(stopped)return
 if(a.voice&&a.voice!=='off'){
  const local=a.voice.startsWith('win:')
  let settled=false
  function fail(){
   if(stopped||settled)return
   settled=true
   clearTimeout(deadline);worker?.terminate()
   onError(local?t('選択したWindows音声が使えません。日本語音声を確認してください。','Selected Windows voice unavailable. Check installed Japanese voices.'):t('音声を合成できません。日本語の文章を確認してください。','Speech unavailable. Check your Japanese text.'))
   play()
  }
  deadline=setTimeout(fail,10000)
  try{
   const api=alarmBridge()
   if(local){
    const wave=await api.alarms('synthesize',{voice:a.voice,text:a.phrase})
    if(stopped||settled)return
    if(!wave?.byteLength){fail();return}
    const decoder=new OfflineAudioContext(1,1,24000)
    const audio=await decoder.decodeAudioData(wave.buffer)
    if(stopped||settled)return
    if(!audio.length){fail();return}
    clearTimeout(deadline);play(audio.getChannelData(0));settled=true
    return
   }
   worker=new Worker(new URL('voice-worker.js',import.meta.url),{type:'module'})
   worker.onerror=fail
   worker.onmessage=e=>{
    if(settled||stopped)return
    if(!e.data?.length){fail();return}
    clearTimeout(deadline);worker.terminate();play(e.data);settled=true
   }
   const data=await api.alarms('voice',a.voice)
   if(!stopped)worker.postMessage({data,text:a.phrase})
  }catch{fail()}
 }else play()
 }
 start().catch(()=>{if(!stopped){onError(t('音声を再生できません','Cannot play audio'));stop()}})
 return stop
}
