// One time zone for the clock, selected days, event ranges and Google boundaries.
const cache=new Map()
export const pcZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
export function validZone(name){
 if(typeof name!=='string'||name.length>80||!name)return false
 try{new Intl.DateTimeFormat('en',{timeZone:name});return true}catch{return false}
}
export function localISO(ms,zone){
 if(!cache.has(zone))cache.set(zone,new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}))
 const parts=Object.fromEntries(cache.get(zone).formatToParts(ms).map(p=>[p.type,p.value]))
 return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute+':'+parts.second
}
// Find the first instant of a civil day. DST can change at midnight.
export function dayStart(key,zone){
 const anchor=Date.parse(key+'T00:00:00Z')
 let lo=anchor-86400000,hi=anchor+86400000
 while(hi-lo>1000){
  const mid=lo+Math.floor((hi-lo)/2000)*1000
  if(localISO(mid,zone).slice(0,10)<key)lo=mid
  else hi=mid
 }
 return hi
}
export function bounds(now,zone){
 const local=new Date(localISO(+now,zone)+'Z')
 return [-1,2].map(i=>new Date(dayStart(new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+i,1)).toISOString().slice(0,10),zone)).toISOString())
}

// The key already represents the calendar day in the selected time zone.
// Increment its date, independently of local 23- and 25-hour days.
export function followingDay(key){
 const date=new Date(key+'T00:00:00Z')
 date.setUTCDate(date.getUTCDate()+1)
 return date.toISOString().slice(0,10)
}
