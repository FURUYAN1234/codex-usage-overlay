import {isLocalVoice} from './deluxe-speech.js'
import {eligible,nextTime} from '../renderer/deluxe/next.js'
import {randomUUID} from 'node:crypto'
import {localISO} from '../renderer/deluxe/time.js'
export function normalizeAlarm(input,now,zone='Asia/Tokyo'){
 const timer=input?.repeat==='timer'
 if(timer){
  if(!Number.isInteger(input.seconds)||input.seconds<1||input.seconds>86399)return null
 }else if(typeof input?.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)||!['once','daily','weekdays','date'].includes(input.repeat))return null
 const date=input.repeat==='date'?input.date:null
 if(input.repeat==='date'&&(!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date))return null
 const snoozeMinutes=[1,3,5,10,15,30].includes(input.snoozeMinutes)?input.snoozeMinutes:5
 const sequence=['toneFirst','voiceFirst','voiceOnly'].includes(input.sequence)?input.sequence:'toneFirst'
 const plays=['once','three','loop'].includes(input.plays)?input.plays:'once'
 const tone=['pulse','echo','bell','off'].includes(input.tone)?input.tone:'pulse'
 const voice=input.voice??'off'
 if(!['mini','mid','full','off'].includes(voice)&&!isLocalVoice(voice))return null
 const phrase=typeof input.phrase==='string'?input.phrase.trim().slice(0,100):''
 if((voice!=='off'&&!phrase)||(sequence==='voiceOnly'&&voice==='off'))return null
 const row={id:randomUUID(),date,skipHoliday:!timer&&input.skipHoliday===true,snoozeMinutes,sequence,plays,tone:sequence==='voiceOnly'?'off':tone,voice,phrase,label:typeof input.label==='string'?input.label.trim().slice(0,50):'',...(timer?{seconds:input.seconds,deadline:now+input.seconds*1000}:{time:input.time}),repeat:input.repeat,created:now,enabled:true}
 return date&&nextTime(row,now,zone)===null?null:row
}
export function checkDue(rows,now,zone){
 const due=[]
 for(const a of rows){
  if(a.snooze){
   if(now>=a.snooze){a.snooze=null;due.push(a)}
   continue
  }
  if(!a.enabled)continue
  if(a.repeat==='timer'){
   if(now>=a.deadline){a.enabled=false;due.push(a)}
   continue
  }
  // A short grace period handles a delayed timer or resume from sleep.
  for(let i=0;i<=5;i++){
   const minute=Math.floor(now/60000)*60000-i*60000
   if(minute<a.created)break
   const key=localISO(minute,zone),day=key.slice(0,10)
   if(key.slice(11,16)!==a.time||a.lastDay===day)continue
   if(!eligible(a,day))continue
   a.lastDay=day
   if(a.repeat==='once'||a.date)a.enabled=false
   due.push(a);break
  }
 }
 return due
}
