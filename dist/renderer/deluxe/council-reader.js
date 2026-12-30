import {t} from './locale.js'

function wave(pcm){
 const buffer=new ArrayBuffer(44+pcm.length*2),view=new DataView(buffer)
 const label=(at,s)=>Array.from(s).forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)))
 const u32=(offset,x)=>view.setUint32(offset,x,true)
 const u16=(offset,x)=>view.setUint16(offset,x,true)
 label(0,'RIFF');u32(4,buffer.byteLength-8);label(8,'WAVEfmt ');u32(16,16)
 u16(20,1);u16(22,1);u32(24,24000);u32(28,48000);u16(32,2);u16(34,16)
 label(36,'data');u32(40,pcm.length*2)
 pcm.forEach((x,i)=>view.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true))
 return buffer
}
function chunks(text){
 const parts=[]
 let part=''
 for(const c of text){
  if(part.length+c.length>98){parts.push(part);part=''}
  part+=c
  if(part.length>52&&/[。！？、.!?\n]/.test(c)){parts.push(part);part=''}
 }
 if(part)parts.push(part)
 return parts.filter(s=>s.trim())
}
// Reuse installed voices in roster order. Later cycles use a small pitch
// difference so that two participants sharing a voice still sound distinct.
export function assignVoices(names,installed){
 const voices=[...installed,{id:'kome',name:'kome'}]
 return new Map(names.map((name,i)=>{
  const cycle=Math.floor(i/voices.length)
  const steps=[0,2,-2,3,-3,1,-1][cycle%7]
  const base=voices[i%voices.length]
  return [name,{...base,steps,label:base.name.replace(/^Microsoft /,'')+(steps>0?' ↑':steps<0?' ↓':'')}]
 }))
}
function tune(bytes,steps){
 if(!steps)return bytes
 const output=new Uint8Array(bytes).slice(),view=new DataView(output.buffer)
 // Change the sample clock and byte rate together, keeping each PCM frame intact.
 for(let p=12;p+24<=view.byteLength;){
  const size=view.getUint32(p+4,true)
  if(view.getUint32(p)===0x666d7420&&size>=16){
   const rate=Math.round(view.getUint32(p+12,true)*2**(steps/12))
   view.setUint32(p+12,rate,true)
   view.setUint32(p+16,rate*view.getUint16(p+20,true),true)
   break
  }
  p+=8+size+(size%2)
 }
 return output
}
export function createReader(api,$){
 const voice=$('reader'),speed=$('speed'),stop=$('quiet'),status=$('speaking')
 const audio=new Audio()
 audio.preservesPitch=true
 let generation=0,playing=false,abort,model
 const queue=[]
 const installed=api.voices().catch(()=>[])
 let assignments
 function assign(names){assignments=installed.then(list=>assignVoices(names,list))}
 function controls(){
  speed.disabled=voice.value==='off'||!$('listening').hidden
  stop.hidden=!playing
 }
 function cancel(){
  generation++
  abort?.()
  for(const item of queue)item.done?.()
  queue.length=0;playing=false;status.textContent='';controls()
 }
 voice.onchange=cancel
 speed.onchange=()=>{audio.playbackRate=Number(speed.value)}
 stop.onclick=cancel
 function synthesize(text,id,source){
  if(source!=='kome')return api.speech(source,text)
  model??=api.speech('kome')
  return model.then(data=>{
   if(id!==generation)return
   return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('voice-worker.js',import.meta.url),{type:'module'})
    const end=pcm=>{
     clearTimeout(timer);worker.terminate();abort=null
     if(pcm?.length)resolve(wave(pcm));else reject(Error('kome'))
    }
    const timer=setTimeout(()=>end(),12000)
    abort=()=>end()
    worker.onerror=()=>end()
    worker.onmessage=e=>end(e.data)
    worker.postMessage({data,text})
   })
  })
 }
 function playback(bytes,progress){
  return new Promise((resolve,reject)=>{
   const url=URL.createObjectURL(new Blob([bytes],{type:'audio/wav'}))
   let finished=false
   const clock=setInterval(()=>{if(audio.duration)progress(audio.currentTime/audio.duration)},35)
   const end=ok=>{
    if(finished)return
    finished=true;clearInterval(clock);abort=null
    audio.onended=audio.onerror=null;audio.pause();audio.removeAttribute('src');URL.revokeObjectURL(url)
    ok?resolve():reject(Error('playback'))
   }
   abort=()=>end(false);audio.onerror=()=>end(false);audio.onended=()=>end(true)
   audio.src=url;audio.playbackRate=Number(speed.value)
   audio.play().catch(()=>end(false))
  })
 }
 async function drain(id){
  playing=true;controls()
  try{
   while(queue.length){
    const item=queue[0]
    const assigned=(await assignments).get(item.name)
    if(generation!==id)return
    status.textContent=item.name+' · '+assigned.label
    item.progress(0)
    let offset=0
    for(const part of chunks(item.text)){
     const data=await synthesize(part,id,assigned.id)
     if(generation!==id)return
     if(!data?.byteLength)throw Error('speech')
     const size=Array.from(part).length
     await playback(tune(data,assigned.steps),n=>item.progress(offset+Math.ceil(size*n)))
     if(generation!==id)return
     offset+=size
    }
    item.done?.();queue.shift()
   }
   playing=false;status.textContent='';controls()
  }catch{
   if(generation!==id)return
   cancel();status.textContent=t('音声を再生できません','Voice unavailable')
  }
 }
 function enqueue(name,text,progress,done){
  if(voice.value==='off')return false
  queue.push({name,text,progress,done})
  if(!playing)void drain(generation)
  return true
 }
 controls()
 return {enqueue,cancel,controls,assign}
}
