import {holidays} from './holidays.js'
import {followingDay,localISO,dayStart} from './time.js'
export function eligible(a,day){
 if(a.date&&day!==a.date)return false
 if(a.skipHoliday&&Object.hasOwn(holidays,day))return false
 return a.lastDay!==day&&!(a.repeat==='weekdays'&&[0,6].includes(new Date(day).getUTCDay()))
}
export function nextTime(a,now,zone){
 if(a.snooze)return a.snooze
 if(!a.enabled)return null
 if(a.repeat==='timer')return a.deadline
 const today=localISO(now,zone).slice(0,10)
 if(a.date&&a.date<today)return null
 for(let day=a.date||today,i=0;i<(a.date?1:32);i++,day=followingDay(day)){
  if(!eligible(a,day))continue
  const [h,m]=a.time.split(':').map(Number)
  const start=dayStart(day,zone),end=dayStart(followingDay(day),zone)
  const begin=Math.max(now,a.created||0)
  if(end-start===86400000){
   const timestamp=start+(h*60+m)*60000
   if(timestamp>=begin)return timestamp
  }else{
   for(let ms=Math.max(start,Math.ceil(begin/60000)*60000);ms<end;ms+=60000)
    if(localISO(ms,zone).slice(11,16)===a.time)return ms
  }
 }
 return null
}
export function nextAlert(rows,now,zone){
 let first=null
 for(const row of rows){
  const at=nextTime(row,now,zone)
  if(at!=null&&(!first||at<first.at))first={at,label:row.label,repeat:row.repeat}
 }
 return first
}
