import {holidays} from './holidays.js'

const eras=new Intl.DateTimeFormat('ja-JP-u-ca-japanese',{era:'long',year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Tokyo'})
const years=Object.keys(holidays)
export const coverage=[+years[0].slice(0,4),+years.at(-1).slice(0,4)]
export function yearText(key,era,english=false){
 if(era!=='japanese')return key.slice(0,4)+(english?'':'年')
 const parts=eras.formatToParts(new Date(key+'T12:00:00+09:00'))
 return parts.filter(p=>p.type==='era'||p.type==='year').map(p=>p.type==='year'&&p.value==='1'?'元':p.value).join('')+'年'
}
export const week=lang=>lang==='en'?['Sun','Mon','Tue','Wed','Thu','Fri','Sat']:Array.from('日月火水木金土')
export function timeText(iso,hour12,seconds=false){
 const h=Number(iso.slice(11,13))
 const base=(hour12?String(h%12||12).padStart(2,'0'):iso.slice(11,13))+iso.slice(13,seconds?19:16)
 return base+(hour12?(h>=12?' PM':' AM'):'')
}
const names={'元日':"New Year's Day",'成人の日':'Coming of Age Day','建国記念の日':'National Foundation Day','天皇誕生日':"Emperor’s Birthday",'春分の日':'Vernal Equinox Day','昭和の日':'Showa Day','憲法記念日':'Constitution Memorial Day','みどりの日':'Greenery Day','こどもの日':"Children’s Day",'海の日':'Marine Day','山の日':'Mountain Day','敬老の日':'Respect for the Aged Day','秋分の日':'Autumnal Equinox Day','スポーツの日':'Sports Day','体育の日':'Health and Sports Day','文化の日':'Culture Day','勤労感謝の日':'Labor Thanksgiving Day','振替休日':'Substitute holiday','国民の休日':"Citizens’ holiday"}
export function holiday(key,english=false){
 let name=holidays[key]
 if(!name)return ''
 if(name==='休日'){
  const neighbor=d=>holidays[new Date(Date.parse(key)+d*86400000).toISOString().slice(0,10)]
  name=neighbor(-1)&&neighbor(1)&&new Date(key).getUTCDay()!==1?'国民の休日':'振替休日'
 }
 return english?(names[name]||'Public holiday'):name
}
export function preferences(store){
 return {era:store.era==='japanese'?'japanese':'gregory',lang:store.weekday==='en'?'en':'ja',hour12:store.hour12==='true',privacy:store.hideTitles==='true'}
}
