import './theme.js'
import {t,english} from './locale.js'
import {createReader} from './council-reader.js'
import {createBoard} from './council-stage.js'
const $=id=>document.getElementById(id)
const api=window.council,feed=$('feed'),q=$('question')
const reader=createReader(api,$)
function localize(){
 document.documentElement.lang=t('ja','en')
 document.title=t('AI Usage · AI合議','AI Usage · AI Council')
 for(const el of document.querySelectorAll('[data-en]')){
  el.dataset.ja??=el.textContent
  el.textContent=t(el.dataset.ja,el.dataset.en)
 }
 q.placeholder=t('選んだAIに相談したいことを入力…','Ask the selected participants…')
 q.setAttribute('aria-label',t('質問','Question'))
 feed.setAttribute('aria-label',t('議事録','Transcript'))
}
localize()
const labels=()=>({
 busy:t('混雑・リソース不足','Busy / resources low'),
 missing:t('未検出','Missing'),limit:t('上限','Limit'),login:t('要ログイン','Sign in'),
 failed:t('応答なし','Unavailable'),invalid:t('形式不正','Invalid'),timeout:t('時間切れ','Timeout'),
 quorum:t('合議不成立 · 2件以上の回答と相互評価が必要です','Insufficient responses or reviews'),
 changed:t('参加候補が変わりました。再検出後にご確認ください','Roster changed. Refresh and check before starting.'),
 stopped:t('中止しました','Stopped'),summary:t('集約失敗 · 投票と議事録を確認してください','Summary failed · see votes and transcript'),
 input:t('質問を入力してください','Enter a question')
})
const steps=()=>[t('待機中','Ready'),t('独立回答','Opinions'),t('相互評価','Review'),t('総合回答','Synthesis')]
let messages=labels(),phases=steps()
window.addEventListener('storage',e=>{
 if(e.key!=='language')return
 localize()
 messages=labels();phases=steps()
 if(!busy&&!started)selection()
})
const colors=['var(--cyan)','var(--purple)','var(--mint)','#df9041','#da81a8','#4e9ff9','#94b54f']
const node=(tag,text,cls)=>{
 const el=document.createElement(tag)
 if(text!=null)el.textContent=text
 if(cls)el.className=cls
 return el
}
const rows=new Map(),queue=[]
const board=createBoard($,rows)
let transcript,showingResult=false
let busy=false,recording=false,instant=matchMedia('(prefers-reduced-motion:reduce)').matches
let follow=true,started,clock,phase=0,order=[],total=0,received=0
let spoken,scrollTarget=0
function followButton(){
 $('latest').hidden=follow
 $('latest').textContent=spoken?t('読上位置へ','Follow voice'):t('最新へ ↓','Latest ↓')
}
function jump(){
 if(!follow)return
 // A wheel or scrollbar move can land between two playback ticks, before
 // Chromium dispatches the scroll event. Do not overwrite that move.
 const expected=Math.min(scrollTarget,feed.scrollHeight-feed.clientHeight)
 if(Math.abs(feed.scrollTop-expected)>1){
  follow=false;followButton();return
 }
 if(spoken){
  const {p,offset}=spoken
  const text=p.firstChild
  let bottom=p.getBoundingClientRect().bottom
  if(text&&text.length){
   const end=Math.min(text.length,Math.max(1,offset))
   const range=document.createRange()
   range.setStart(text,end-1);range.setEnd(text,end)
   const rect=range.getBoundingClientRect()
   if(rect.height)bottom=rect.bottom
   range.setStart(text,Math.max(0,end-4))
   CSS.highlights.set('spoken',new Highlight(range))
  }
  const inset=Math.min(29,feed.clientHeight*.2)
  feed.scrollTop+=bottom-feed.getBoundingClientRect().bottom+inset
 }else feed.scrollTop=feed.scrollHeight
 scrollTarget=feed.scrollTop
}
function syncFollow(){
 if(follow&&Math.abs(feed.scrollTop-scrollTarget)<1)return
 follow=!spoken&&feed.scrollHeight-feed.scrollTop-feed.clientHeight<4
 if(follow)scrollTarget=feed.scrollTop
 followButton()
}
feed.onscroll=syncFollow
$('latest').onclick=()=>{scrollTarget=feed.scrollTop;follow=true;followButton();jump()}
new ResizeObserver(jump).observe(feed)
function reveal(){
 // A new line can move the bottom before the pending scroll event arrives.
 if(queue.length&&!spoken)syncFollow()
 for(const item of queue){
  if(instant)item.pos=item.chars.length
  else if(!item.narrating)item.pos+=3
  if(item.drawn!==item.pos){
   item.p.textContent=item.chars.slice(0,item.pos).join('')
   item.drawn=item.pos
  }
  if(item.pos>=item.chars.length)item.p.classList.remove('typing')
 }
 if(queue.length&&follow)jump()
 for(let i=queue.length-1;i>=0;i--)if(queue[i].pos>=queue[i].chars.length)queue.splice(i,1)
 if(!queue.length&&showingResult)finishDisplay()
}
setInterval(()=>{if(queue.length)reveal()},32)
$('instant').checked=!instant
$('instant').onchange=()=>{instant=!$('instant').checked;reveal()}
function line(name,text,meta='',cls='',animate=false,speaker=name){
 if(feed.childElementCount&&!spoken)syncFollow()
 const article=node('article',null,cls),head=node('div',null,'speaker'),dot=node('i')
 dot.style.setProperty('--tone',rows.get(name)?.tone||'var(--cyan)')
 head.append(dot,node('b',name),node('small',meta))
 const p=node('p',animate?'':text)
 article.append(head,p)
 feed.append(article)
 if(animate){
  const item={p,pos:0,chars:Array.from(text)}
  p.className='typing';queue.push(item)
  item.narrating=reader.enqueue(speaker,text,n=>{
   if(spoken!==item){
    spoken=item;article.classList.add('speaking');followButton()
   }
   item.pos=Math.max(item.pos,n)
   item.offset=item.chars.slice(0,n).join('').length
   // The text may already be fully visible and removed from the animation queue.
   if(item.drawn===item.chars.length)jump()
  },()=>{
   item.pos=item.chars.length
   if(spoken!==item)return
   article.classList.remove('speaking')
   CSS.highlights.delete('spoken')
   spoken=null;followButton()
   // Let the next speaker take over first. A hidden window may skip animation frames.
   setTimeout(jump,0)
  })
 }
 if(!spoken)jump()
 return head.lastChild
}
function finishDisplay(){
 if(!$('clearResult').hidden)return
 board.finish(transcript.entries.at(-1)?.proposalsOnly)
 $('clearResult').title=t('質問を空にして入力に戻ります。議事録は次の合議まで残ります。','Return to an empty question. Keep the transcript until the next run.')
}
function returnToInput(question=''){
 if(showingResult){
  showingResult=false
  reader.cancel()
  board.close()
  selection()
  $('timer').textContent='00:00'
 }
 q.value=question
 controls()
 q.focus()
}
$('clearResult').onclick=()=>{if(showingResult&&!$('clearResult').hidden)returnToInput()}
function controls(){
 const locked=busy||showingResult
 reader.controls()
 $('length').textContent=q.value.length.toLocaleString('en-US')+' / '+q.maxLength.toLocaleString('en-US')
 $('next').disabled=locked||!q.value
 $('next').title=t('入力欄だけを空にします。前の議事録は次の合議開始まで残ります。','Clear only the input. The transcript stays until the next run.')
 $('record').disabled=busy||!transcript
 $('historyBtn').disabled=busy
 $('start').disabled=locked||total<2||!q.value.trim()
 $('voice').disabled=$('refresh').disabled=locked
 for(const id of ['all','cloud','local','clear'])$(id).disabled=locked
 for(const r of rows.values())r.box.disabled=locked||!!r.reason
 q.readOnly=locked
 $('stop').hidden=!busy
 $('start').hidden=locked
}
q.oninput=controls
$('next').onclick=()=>{if(!busy&&!showingResult)returnToInput()}
function gauge(score,label,percent){
 $('score').textContent=score
 $('metric').textContent=label
 $('progress').style.strokeDasharray=percent+' 100'
}
function stage(n){
 phase=n
 $('status').textContent=phases[n]
 document.querySelectorAll('.stages b').forEach((b,i)=>b.classList.toggle('current',i+1===n))
}
const selected=()=>[...rows].filter(([,r])=>r.box.checked&&!r.reason).map(([name])=>name)
function selection(){
 total=selected().length
 $('quorum').hidden=total>=2
 $('count').textContent=total+' / '+rows.size
 for(const r of rows.values()){
  r.row.dataset.state=''
  r.timing.textContent=''
  r.label.textContent=r.reason?messages[r.reason]:r.box.checked?r.connection():t('不参加','Excluded')
 }
 $('status').textContent=total<2?t('参加AIが不足しています','More participants needed'):phases[0]
 gauge('0/'+total,phases[1],0)
 if(started){
  $('poll').hidden=true
  document.querySelectorAll('.stages b').forEach(b=>b.classList.remove('current'))
 }
 controls()
}
for(const id of ['all','cloud','local','clear'])$(id).onclick=()=>{
 if(busy)return
 for(const r of rows.values())r.box.checked=!r.reason&&(id==='all'||id==='local'&&r.local||id==='cloud'&&!r.local)
 selection()
}
function roster(list){
 const previous=rows.size?new Set(selected()):null
 rows.clear()
 $('members').replaceChildren()
 list.forEach(({name,reason,local,quota},i)=>{
  const row=node('label',null,'member'),label=node('small'),box=node('input')
  const connection=()=>local?t('接続済み','Online'):quota?t('利用枠取得済','Quota seen'):t('CLI検出','CLI found')
  box.type='checkbox'
  box.setAttribute('aria-label',name)
  box.checked=!reason&&(previous?previous.has(name):!local)
  box.onchange=selection
  row.title=name+' · '+(reason?messages[reason]:connection())
  const tone=colors[i%colors.length]
  row.style.setProperty('--tone',tone)
  const identity=node('b',name),timing=node('small','','responseTime')
  identity.append(timing)
  row.append(box,node('i'),identity,label)
  $('members').append(row)
  rows.set(name,{row,label,timing,tone,reason,local,box,connection})
 })
 selection()
}
async function refresh(){
 busy=true;controls()
 $('status').textContent=t('検出中…','Detecting…')
 try{
  roster(await api.members())
 }catch{$('status').textContent=messages.failed;total=0}
 finally{busy=false;controls()}
}
$('refresh').onclick=refresh
function plot({counts,valid,winner}){
 const n=counts.length,top=Math.max(...counts)
 $('poll').hidden=false
 $('valid').textContent=t('有効票 ','Valid ')+valid+'/'+n
 $('outcome').textContent=(winner?t('案 '+winner+' が過半数','Majority for proposal '+winner):t('過半数なし','No majority'))+
  ' · '+t('最多得票率 ','Top share ')+Math.round(100*top/n)+'%'
 gauge(Math.round(100*top/n)+'%',t('最多票 / 回答者 ','Top / panel ')+top+'/'+n,100*top/n)
 line(t('採決','Vote'),winner?t('過半数を獲得した案 ','Majority for proposal ')+winner+' · '+order[winner-1]:t('全回答者の過半数に届いた案はありません','No proposal won a majority of all respondents'),t('有効票 ','Valid ')+valid+'/'+n)
}
api.listen(e=>{
 if(!busy||recording)return
 board.update(e)
 if(phase!==e.phase)stage(e.phase)
 if(e.order){
  order=e.order
  gauge('0/'+order.length,t('評価完了','Reviewed'),0)
  for(const name of order){
   const r=rows.get(name)
   r.timing.textContent=t('独立回答 ','Answer ')+r.label.textContent
   r.label.textContent=t('待機','Waiting')
  }
  transcript.order=order.slice()
  for(const [i,name] of order.entries()){
   const meta=rows.get(name).meta
   meta.textContent=t('案 ','Proposal ')+(i+1)+t('　',' · ')+meta.textContent
  }
  return
 }
 if(e.tally){transcript.tally=e.tally;plot(e.tally);return}
 const r=rows.get(e.name)
 r.row.dataset.state=e.state
 if(e.state==='working'){r.at=performance.now();r.label.textContent=phases[phase];return}
 const elapsed=((performance.now()-r.at)/1000).toFixed(1)+'s'
 transcript.entries.push({...e,elapsed})
 if(phase===2){
  const reviews=transcript.entries.filter(v=>v.phase===2&&!v.reason).length
  gauge(reviews+'/'+order.length,t('評価完了','Reviewed'),100*reviews/order.length)
 }
 if(e.reason){
  r.label.textContent=messages[e.reason]
  line(e.name,messages[e.reason],phases[phase]+' · '+elapsed)
  return
 }
 r.label.textContent=elapsed
 if(phase===1){
  const lenses=english()?['Evidence','Originality','Impact','Exceptions','Feasibility','Steps','Alternatives']:['根拠と正確性','新しい切り口','利用者への影響','盲点と反例','実現性と費用','具体的な手順','代替案と比較']
  received++
  gauge(received+'/'+total,phases[1],received/total*100)
  r.meta=line(e.name,e.text,lenses[e.lens]+' · '+elapsed,'',true)
 }else if(phase===2){
  const label=e.vote?t('案 ','Proposal ')+e.vote:t('棄権・無効','Abstained / invalid')
  r.vote=(e.vote?t('投票先 ','Voted for '):'')+label+'\n'+elapsed
  r.label.textContent=r.vote
  line(e.name,e.text,phases[2]+' · '+label+' · '+elapsed,'',true)
 }else{
  r.label.textContent=r.vote||elapsed
  if(e.proposalsOnly)line(t('各案を再掲','Original proposals'),e.text,t('採決への言及を検出し、要約を保留','Synthesis withheld due to a voting claim'),'summary',false)
  else line(phases[3],e.text,e.name+' · '+elapsed,'summary',true,e.name)
 }
})
$('start').onclick=async()=>{
 if(busy||$('start').disabled)return
 reader.cancel()
 busy=true;controls()
 started=performance.now()
 $('timer').textContent='00:00'
 clock=setInterval(()=>{
  const n=Math.floor((performance.now()-started)/1000)
  $('timer').textContent=[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':')
 },500)
 queue.length=0;follow=true;scrollTarget=0;order=[];received=0
 transcript={startedAt:new Date().toISOString(),question:q.value.trim(),participants:selected(),entries:[],order:[]}
 board.open(transcript)
 reader.assign(transcript.participants)
 $('poll').hidden=true;$('latest').hidden=true
 feed.replaceChildren()
 line(t('議題','Question'),q.value.trim())
 stage(1);gauge('0/'+total,phases[1],0)
 for(const r of rows.values())if(r.box.checked){r.vote='';r.timing.textContent='';r.row.dataset.state='';r.label.textContent=phases[0]}
 try{
  const result=await api.start(transcript.question,transcript.participants)
  if(result.error){
   const msg=messages[result.error]||messages.failed
   transcript.error=result.error
   transcript.reason=msg
   $('status').textContent=t('終了','Ended')
   line('AI Usage',msg)
  }else $('status').textContent=(result.reviews===total?t('完了','Complete'):t('一部回答で完了','Partial'))+' · '+result.reviews+'/'+total
 }catch{transcript.error='failed';transcript.reason=messages.failed;$('status').textContent=messages.failed}
 finally{
  transcript.status=$('status').textContent
  transcript.durationMs=Math.round(performance.now()-started)
  for(const {row,label} of rows.values())if(row.dataset.state==='working'){row.dataset.state='';label.textContent='—'}
  clearInterval(clock)
  if($('autoSave').checked){
   try{await storeRecord('put',transcript)}
   catch{$('status').textContent=t('履歴の保存に失敗','History save failed')}
  }
  busy=false
  showingResult=!transcript.error&&transcript.entries.some(e=>e.phase===3&&e.text)
  if(!showingResult)board.close()
  else if(!queue.length)finishDisplay()
  else $('liveDetail').textContent=t('表示中','Displaying')
  controls()
 }
}
$('stop').onclick=()=>{reader.cancel();api.cancel()}
const bars=Array.from({length:42},()=>node('i'))
$('wave').append(...bars)
api.level(value=>{
 if(!recording)return
 $('micLabel').textContent=t('聞き取り中','Listening')
 const bar=bars.shift()
 bars.push(bar)
 bar.style.height=Math.max(4,Math.sqrt(value)*9)+'%'
 $('wave').append(bar)
})
for(const type of ['sound','permission'])$(type).onclick=async()=>{
 try{await api.settings(type)}catch{$('micHint').textContent=t('Windows設定でマイクを確認してください。','Check microphone settings in Windows.')}
}
$('voice').onclick=async()=>{
 if(busy)return
 reader.cancel()
 $('micHelp').hidden=true
 $('listening').hidden=false
 $('micLabel').textContent=t('準備中…','Starting…')
 for(const bar of bars)bar.style.height='4%'
 busy=true;recording=true;controls()
 $('status').textContent=t('音声入力 · 日本語','Dictation · Japanese')
 try{
  const result=await api.dictate()
  if(!result.text&&result.error!=='stopped'){
   $('micHelp').hidden=false
   $('micHint').textContent=result.error==='denied'?t('Windowsでデスクトップアプリのマイク利用を許可し、もう一度お試しください。','Allow desktop apps to use your microphone in Windows, then retry.'):t('マイクの許可と入力先を確認し、もう一度お試しください。','Check the microphone and its permissions, then retry.')
  }
  if(result.text){
   const room=q.maxLength-q.value.length+q.selectionEnd-q.selectionStart
   const inserted=result.text.slice(0,room).replace(/[\uD800-\uDBFF]$/,'')
   q.setRangeText(inserted,q.selectionStart,q.selectionEnd,'end')
   $('status').textContent=inserted.length<result.text.length?t('文字数の上限です','Character limit reached'):t('内容を確認してください','Check your text')
  }else $('status').textContent=result.error==='stopped'?messages.stopped:t('認識できません。マイクを確認してください','Check microphone')
 }catch{$('status').textContent=messages.failed}
 finally{busy=false;recording=false;$('listening').hidden=true;controls();q.focus()}
}
line('AI Usage',t('質問を入力して合議を開始します。各AIが独立して答え、名前を伏せた案を比較・投票した後、議長が異論を含めてまとめます。','Enter a question. Participants answer independently, review unattributed proposals and vote. The chair summarizes the answers and disagreements.'))
q.focus()
void refresh()

let view
function transcriptText(part=0){
 const {startedAt,question,participants,order,tally,entries,status,durationMs}=view
 const out=part?[]:['AI Usage · '+t('AI合議','Council')+'   '+new Date(startedAt).toLocaleString(),status+' · '+(durationMs/1000).toFixed(1)+'s',participants.join(' / '),t('議題','Question')+'\n'+question]
 if(!part&&view.reason)out.push(view.reason)
 for(const n of [1,2,3]){
  if(part&&part!==n)continue
  const group=entries.filter(e=>e.phase===n)
  if(!group.length&&!(n===2&&tally))continue
  out.push('── '+(group.some(e=>e.proposalsOnly)?t('各案を再掲','Original proposals'):phases[n])+' ──')
  for(const e of group){
   const id=n===1?order.indexOf(e.name)+1:e.vote
   const code=id?t('案 ','Proposal ')+id+' · ':n===2&&!e.reason?t('棄権・無効 · ','Abstained / invalid · '):''
   out.push(code+e.name+' · '+e.elapsed+'\n'+(e.text||messages[e.reason]||messages.failed))
  }
  if(n===2&&tally){
   const {valid,winner,counts}=tally
   out.push([t('採決  有効票 ','Votes  Valid ')+valid+'/'+counts.length,...counts.map((v,i)=>(i+1)+' · '+order[i]+'   '+v+t('票',' votes')),winner?t('過半数を獲得した案 ','Majority for proposal ')+winner:t('過半数なし','No majority')].join('\n'))
  }
 }
 return out.join('\n\n')
}
const records=$('records')
const manualCopy=$('manualCopy'),notice=$('notice')
let operation=0
function resetNotice(){
 manualCopy.hidden=true
 manualCopy.value=''
 notice.textContent=''
 return ++operation
}
$('record').onclick=()=>openRecord(transcript,false)
function openRecord(data,fromHistory){
 view=data
 $('reuse').hidden=$('pastText').hidden=!fromHistory
 $('pastText').textContent=fromHistory?transcriptText():''

 resetNotice()
 $('copyOpinions').disabled=!view.entries.some(e=>e.phase===1)
 $('copyReviews').disabled=!view.entries.some(e=>e.phase===2)
 $('copySummary').disabled=!summaryText()
 records.showModal()
}
$('dismiss').onclick=()=>records.close()
for(const [id,part] of [['copyAll',0],['copyOpinions',1],['copyReviews',2],['copySummary',3]]){
 $(id).onclick=async()=>{
  const current=resetNotice()
  const text=part===3?summaryText():transcriptText(part)
  const ok=await api.copy(text).catch(()=>false)
  if(!records.open||current!==operation)return
  const label=$(id).textContent
  if(ok){
   notice.textContent=t('「'+label+'」をコピーしました',label+' copied to clipboard')
  }else{
   notice.textContent=t('コピー失敗。下の文を Ctrl+C でコピーできます。','Copy failed. Press Ctrl+C to copy the selected text below.')
   manualCopy.value=text
   manualCopy.hidden=false
   manualCopy.focus()
   manualCopy.select()
  }
 }
}
for(const [id,format] of [['saveTxt','txt'],['saveJson','json']]){
 $(id).onclick=async()=>{
  const current=resetNotice()
  $(id).disabled=true
  try{
   const saved=await api.save(format,format==='txt'?transcriptText():JSON.stringify(view,null,2))
   if(current===operation)notice.textContent=saved?t('保存しました','Saved'):''
  }catch{if(current===operation)notice.textContent=t('保存できませんでした','Save failed')}
  finally{$(id).disabled=false}
 }
}
$('print').onclick=()=>{
 $('paper').textContent=transcriptText()
 records.close()
 $('archive').close()
 window.print()
}
window.onafterprint=()=>{$('paper').textContent=''}

function summaryText(){return view.entries.find(e=>e.phase===3&&!e.proposalsOnly&&e.text)?.text||''}
function storeRecord(action,value){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open('ai-usage-council',1)
  open.onupgradeneeded=()=>open.result.createObjectStore('records',{keyPath:'startedAt'})
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   const tx=db.transaction('records',action==='getAll'?'readonly':'readwrite')
   const store=tx.objectStore('records')
   const request=action==='getAll'?store.getAll():store[action](value)
   tx.oncomplete=()=>{db.close();resolve(request.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
const archive=$('archive'),auto=$('autoSave'),historyStatus=$('historyStatus')
auto.checked=localStorage.getItem('council-auto')==='on'
auto.onchange=()=>{
 try{localStorage.setItem('council-auto',auto.checked?'on':'off')}
 catch{auto.checked=!auto.checked;historyStatus.textContent=t('設定を保存できません','Preference not saved')}
}
const historyError=()=>{historyStatus.textContent=t('履歴を処理できませんでした','History unavailable')}
async function loadHistory(){
 const list=$('past')
 list.replaceChildren()
 const items=(await storeRecord('getAll')).reverse()
 $('keep').disabled=!transcript||items.some(x=>x.startedAt===transcript.startedAt)
 $('archiveJson').disabled=!items.length
 historyStatus.textContent=items.length+t('件の記録',' records')
 for(const data of items){
  const row=node('div'),show=node('button'),remove=node('button',t('削除','Delete'))
  show.append(node('small',new Date(data.startedAt).toLocaleString()+' · '+data.status),document.createTextNode(data.question))
  show.onclick=()=>openRecord(data,true)
  remove.onclick=async()=>{
   if(!confirm(t('この合議の履歴を削除しますか？','Delete this saved session?')))return
   try{await storeRecord('delete',data.startedAt);await loadHistory()}catch{historyError()}
  }
  row.append(show,remove);list.append(row)
 }
}
$('historyBtn').onclick=()=>{
 $('keep').disabled=$('archiveJson').disabled=true
 archive.showModal()
 loadHistory().catch(historyError)
}
$('closeHistory').onclick=()=>archive.close()
$('keep').onclick=async()=>{
 try{await storeRecord('put',transcript);await loadHistory()}catch{historyError()}
}
$('archiveJson').onclick=async()=>{
 try{
  const items=await storeRecord('getAll')
  if(await api.save('json',items.map(item=>JSON.stringify(item,null,2))))historyStatus.textContent=t('全履歴を保存しました','History exported')
 }catch{historyError()}
}
$('reuse').onclick=()=>{
 if(!showingResult&&q.value.trim()&&q.value.trim()!==view.question&&!confirm(t('入力中の質問を置き換えますか？','Replace your current question?')))return
 records.close();archive.close();returnToInput(view.question)
}
