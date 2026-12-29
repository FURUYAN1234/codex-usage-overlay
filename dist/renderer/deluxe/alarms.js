import {nextTime} from './next.js'
import {tones,voices,playAlert,alarmBridge} from './sound.js'
import {pcZone,validZone,localISO} from './time.js'
import {timeText} from './presentation.js'
import {t} from './locale.js'
export const currentZone=()=>validZone(localStorage.zone)?localStorage.zone:pcZone()
export function alarmTime(time){
 return timeText('2000-01-01T'+time+':00',localStorage.hour12==='true')
}
export function openAlarms(){
 // A dialog's close event is queued. Do not let a quick reopen leave two
 // sets of identically named inputs in the same document.
 for(const prior of document.querySelectorAll('dialog.alarmDialog')){
  if(prior.open)return
  prior.remove()
 }
 const api=alarmBridge()
 const d=document.createElement('dialog')
 d.className='guideDialog alarmDialog'
 const defaults=localISO(Date.now()+60000,currentZone()).slice(11,16)
 const repeat={timer:t('タイマー','Timer'),once:t('次の1回','Next time'),date:t('指定日に1回','On a date'),daily:t('毎日','Daily'),weekdays:t('月〜金','Mon–Fri')}
 d.innerHTML='<div class="guideHead"><h2>'+t('アラーム','Alarms')+'</h2><button type="button" class="dismiss">'+t('閉じる','Close')+'</button></div>'+
 '<p>'+currentZone()+' · '+t('アプリ起動中に通知します。','Keep AI Usage running to receive alerts.')+'</p>'+
 '<div class="alarmTabs"><button type="button" aria-pressed="true" id="atTime">'+t('アラーム','Alarm')+'</button><button type="button" aria-pressed="false" id="countdown">'+t('タイマー','Timer')+'</button></div>'+
 '<form><input required type="time" value="'+defaults+'" aria-label="'+t('時刻','Time')+'"><select aria-label="'+t('繰り返し','Repeat')+'">'+Object.entries(repeat).filter(([id])=>id!=='timer').map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>'+
 '<input type="text" maxlength="50" placeholder="'+t('ラベル（任意）','Label (optional)')+'"><button type="submit">'+t('追加','Add')+'</button></form><div class="alarmRows"></div>'
 document.body.append(d);d.showModal()
 let stop
 function dispose(){clearInterval(ticker);stop?.();d.remove()}
 d.onclose=dispose
 const mk=map=>Object.entries(map).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')
 d.querySelector('form').insertAdjacentHTML('beforeend','<label>'+t('通知音','Sound')+'<select id="tone">'+mk(tones())+'</select></label><label>'+t('日本語音声','Japanese voice')+'<select id="voice"><option value="off">OFF</option><optgroup label="'+t('アプリ内蔵 · kome','Built in · kome')+'">'+mk({full:voices.full,mid:voices.mid,mini:voices.mini})+'</optgroup></select></label>'+
 '<label class="speech">'+t('読み上げる言葉','Spoken message')+'<input id="phrase" list="phrases" maxlength="100" type="text" value="時間になりました。" required></label><datalist id="phrases"><option value="時間になりました。"><option value="そろそろ休憩しましょう。"><option value="予定の時間です。"><option value="おはようございます。"></datalist><button id="listen" type="button">'+t('試聴','Preview')+'</button><small id="audioStatus" role="status"></small>')
 const get=id=>d.querySelector('#'+id)
 const selector=get('voice')
 const system=document.createElement('optgroup')
 system.label=t('Windows · このPC','Windows · This PC')
 system.append(new Option(t('音声を確認中…','Checking voices…'),'',false,false))
 system.disabled=true
 selector.append(system)
 api.alarms('localVoices').then(installed=>{
  if(!d.isConnected)return
  if(!installed?.length){system.remove();return}
  system.replaceChildren()
  for(const v of installed)system.append(new Option(v.name,v.id))
  system.disabled=false
 }).catch(()=>system.remove()).finally(()=>{selector.dataset.ready='yes'})
 const counts={once:t('1回','Once'),three:t('3回','3 times'),loop:t('停止するまで','Until stopped')}
 const sequences={toneFirst:t('通知音 → 声','Sound → voice'),voiceFirst:t('声 → 通知音','Voice → sound'),voiceOnly:t('声のみ','Voice only')}
 const controls=d.querySelector('form')
 controls.insertAdjacentHTML('beforeend','<label id="dateBox" hidden>'+t('通知する日','Date')+'<input type="date" id="alarmDate" disabled required></label>'+
 '<label class="skipBox"><input type="checkbox" id="skipHoliday">'+t('日本の祝日は鳴らさない','Skip Japanese holidays')+'</label>'+
 '<label>'+t('再生順','Playback order')+'<select id="sequence">'+mk(sequences)+'</select></label>'+
 '<label>'+t('再生回数','Plays')+'<select id="plays">'+mk(counts)+'</select></label>'+
 '<label class="snoozeChoice">'+t('スヌーズ','Snooze')+'<select id="snoozeMinutes">'+[1,3,5,10,15,30].map(n=>'<option value="'+n+'" '+(n===5?'selected':'')+'>'+n+t('分',' min')+'</option>').join('')+'</select></label>')
 get('alarmDate').min=get('alarmDate').value=localISO(Date.now()+60000,currentZone()).slice(0,10)
 const voiceButton=document.createElement('button')
 voiceButton.id='voicePreview';voiceButton.type='button'
 voiceButton.textContent=t('▶ 声を聴く','▶ Hear voice')
 get('phrase').parentElement.insertAdjacentElement('afterend',voiceButton)
 get('phrase').required=false
 const previewHint=document.createElement('small')
 previewHint.id='previewHint'
 get('listen').before(previewHint)
 get('listen').setAttribute('aria-describedby','previewHint')
 voiceButton.setAttribute('aria-describedby','previewHint')
 function previewLabels(){
  const voice=get('voice').value!=='off'
  const sound=get('tone').value!=='off'&&get('sequence').value!=='voiceOnly'
  const voiceFirst=get('sequence').value==='voiceFirst'
  const button=get('listen')
  voiceButton.textContent=voice?t('▶ 声を聴く','▶ Hear voice'):t('▶ 声を聴く（komeの見本）','▶ Hear kome sample')
  button.hidden=!sound
  button.textContent=!voice?t('▶ 通知音を聴く','▶ Hear tone'):
   voiceFirst?t('▶ 声 → 通知音を聴く','▶ Voice → tone'):t('▶ 通知音 → 声を聴く','▶ Tone → voice')
  previewHint.classList.toggle('alone',!sound)
  previewHint.textContent=sound?t('▶ は1回だけ再生します。予約は追加されません。','▶ Plays once without saving an alert.'):
   voice?t('通知音なし・声のみ','Voice only'):t('画面のみで通知','Visual alert only')
 }
 previewLabels()
 get('sequence').onchange=()=>{
  get('tone').disabled=get('sequence').value==='voiceOnly'
  if(get('tone').disabled&&get('voice').value==='off')get('voice').value='full'
 }
 get('voice').onchange=()=>{
  if(get('voice').value==='off'&&get('tone').disabled){get('sequence').value='toneFirst';get('sequence').onchange()}
 }
 const duration=document.createElement('div')
 duration.className='duration';duration.hidden=true
 duration.innerHTML=[t('時間','Hours'),t('分','Minutes'),t('秒','Seconds')].map((unit,i)=>'<label><input type="number" required min="0" max="'+(i?59:23)+'" value="'+(i===1?5:0)+'" disabled>'+unit+'</label>').join('')
 const form=d.querySelector('form'),list=d.querySelector('.alarmRows')
 form.append(duration)
 const parts=[...duration.querySelectorAll('input')]
 const seconds=()=>parts.reduce((total,el)=>total*60+el.valueAsNumber,0)
 let timer=false
 const dateBox=get('dateBox'),skipBox=d.querySelector('.skipBox')
 const labelInput=form.elements[2]
 const recurrence=form.elements[1]
 labelInput.before(dateBox,skipBox)
 function showDate(){
  skipBox.hidden=timer
  dateBox.hidden=get('alarmDate').disabled=timer||recurrence.value!=='date'
  get('audioStatus').textContent=''
 }
 recurrence.onchange=showDate
 showDate()
 for(const key of ['atTime','countdown'])get(key).onclick=()=>{
  timer=key==='countdown'
  for(const id of ['atTime','countdown'])get(id).setAttribute('aria-pressed',String(id===key))
  duration.hidden=!timer;showDate()
  parts.forEach(el=>el.disabled=!timer)
  for(const el of [form.elements[0],form.elements[1]])el.hidden=el.disabled=timer
  form.querySelector('[type=submit]').textContent=timer?t('開始','Start'):t('追加','Add')
  get('audioStatus').textContent=''
  ;(timer?parts[1]:form.elements[0]).focus()
 }
 const values=()=>({time:form.elements[0].value,repeat:timer?'timer':form.elements[1].value,seconds:seconds(),date:get('alarmDate').value,skipHoliday:!timer&&get('skipHoliday').checked,plays:get('plays').value,sequence:get('sequence').value,snoozeMinutes:Number(get('snoozeMinutes').value),label:labelInput.value,tone:get('tone').disabled?'off':get('tone').value,voice:get('voice').value,phrase:get('phrase').value})
 let audition
 function preview(voiceOnly){
  const button=voiceOnly?voiceButton:get('listen')
  if(audition===button){stop?.();return}
  stop?.()
  const v=values(),status=get('audioStatus')
  if(voiceOnly){v.tone='off';v.sequence='voiceOnly';if(v.voice==='off')v.voice='full'}
  status.textContent=''
  if(v.voice!=='off'&&!v.phrase.trim()){status.textContent=t('読み上げる言葉を入力してください。','Enter Japanese text.');return}
  if(v.voice==='off'&&v.tone==='off'){status.textContent=t('音声・通知音ともにオフです','Visual notification only');return}
  const title=button.textContent
  audition=button;button.textContent=t('■ 停止','■ Stop')
  if(voiceOnly&&get('voice').value==='off')status.textContent=t('標準音声を試聴中。通知の音声はオフです。','Previewing the default voice. Alarm voice is off.')
  stop=playAlert(v,false,msg=>status.textContent=msg,()=>{
   audition=null;button.textContent=title
   if(status.textContent.includes('試聴中')||status.textContent.includes('Previewing'))status.textContent=''
  })
 }
 voiceButton.onclick=()=>preview(true)
 get('listen').onclick=()=>preview(false)
 form.addEventListener('change',()=>{
  stop?.()
  previewLabels()
 })
 d.querySelector('.dismiss').onclick=()=>{d.close();dispose()}
 const remaining=ms=>{
  const s=Math.max(0,Math.ceil(ms/1000))
  return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
 }
 const ticker=setInterval(()=>{
  for(const el of list.querySelectorAll('[data-end]')){
   const ms=Number(el.dataset.end)-Date.now()
   el.textContent=remaining(ms)
   if(ms<=0){void refresh();break}
  }
 },250)
 async function refresh(action='list',data){
  const rows=await api.alarms(action,data)
  list.replaceChildren()
  form.querySelector('button').disabled=rows.length>=24
  if(!rows.length)list.textContent=t('アラームはありません','No alarms set')
  for(const a of rows){
   const row=document.createElement('div'),title=document.createElement('strong'),text=document.createElement('span')
   if(a.repeat==='timer'){
    title.textContent=remaining(a.enabled?a.deadline-Date.now():a.seconds*1000)
    if(a.enabled)title.dataset.end=a.deadline
   }else title.textContent=alarmTime(a.time)
   text.textContent=[a.date,a.label,repeat[a.repeat],a.skipHoliday?t('祝日除外','Skip holidays'):'',tones()[a.tone],counts[a.plays],a.snoozeMinutes?t('再通知 ','Snooze ')+a.snoozeMinutes+t('分',' min'):'',a.voiceName||voices[a.voice]&&a.voice!=='off'&&voices[a.voice].split(' · ')[0],a.voice!=='off'?a.phrase:'',a.snooze?t('再通知 ','Snooze ')+alarmTime(localISO(a.snooze,currentZone()).slice(11,16)):''].filter(Boolean).join(' · ')
   row.append(title,text)
   for(const [key,name] of [[a.snooze?'cancel':'toggle',a.snooze?t('解除','Cancel'):a.repeat==='timer'?(a.enabled?t('停止','Stop'):t('最初から','Restart')):a.enabled?'ON':'OFF'],['delete',t('削除','Delete')]]){
    const b=document.createElement('button')
    b.textContent=name;b.onclick=()=>refresh(key,a.id)
    if(key==='toggle')b.setAttribute('aria-pressed',String(a.enabled))
    row.append(b)
   }
   list.append(row)
  }
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  const add=form.querySelector('[type=submit]')
  add.disabled=true
  if(get('voice').value!=='off'&&!get('phrase').value.trim()){get('audioStatus').textContent=t('読み上げる言葉を入力してください。','Enter Japanese text.');add.disabled=false;return}
  if(timer&&!(seconds()>=1)){get('audioStatus').textContent=t('1秒以上に設定してください。','Set at least one second.');add.disabled=false;return}
  const input=values()
  if(!timer&&input.repeat==='date'&&nextTime({...input,enabled:true},Date.now(),currentZone())===null){
   get('audioStatus').textContent=t('過去の日時・除外した祝日・存在しない時刻は指定できません。','Choose a future time on a valid, non-excluded date.')
   add.disabled=false;return
  }
  stop?.();get('audioStatus').textContent=''
  const before=list.querySelectorAll(':scope>div').length
  await refresh('add',input)
  if(list.querySelectorAll(':scope>div').length<=before){
   get('audioStatus').textContent=t('保存できません。選択した音声・日時・登録数を確認してください。','Cannot save. Check the voice, time and alarm limit.')
   return
  }
  labelInput.value=''
 }
 refresh()
}
