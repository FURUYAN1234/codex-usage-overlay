import './theme.js'
import {playAlert} from './sound.js'
import {t} from './locale.js'
import {alarmTime,currentZone} from './alarms.js'
import {localISO} from './time.js'
const $=id=>document.getElementById(id)
const field=createField($('wave'))
field.alarm(true)
field.play(localStorage.playing!=='false'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
let stopped
async function update(){
 stopped?.()
 const active=await deluxe.alarms('ringing')
 $('message').textContent=active.map(a=>a.label||t('アラーム','Alarm')).join('　/　')
 if(active[0]){
  const intervals=[...new Set(active.map(a=>a.snoozeMinutes||5))]
  $('snooze').textContent=intervals.length===1?t(intervals[0]+'分後に再通知','Snooze '+intervals[0]+' min'):t('再通知','Snooze')
 }
 if(active[0])stopped=await playAlert(active[0],true,msg=>$('message').textContent=msg)
 $('when').textContent=alarmTime(localISO(Date.now(),currentZone()).slice(11,16))
}
deluxe.onAlarms(update)
update()
$('stop').textContent=t('停止','Stop')
$('snooze').textContent=t('5分後に再通知','Snooze 5 min')
for(const id of ['stop','snooze'])$(id).onclick=()=>deluxe.alarms(id)
window.onkeydown=e=>{if(e.key==='Escape')$('stop').click()}
