import {t,english} from './locale.js'

function eventName(event){
 const [tag,source]=event.split(':')
 const items={
  start:t('記録開始','Recording started'),stop:t('記録停止','Recording stopped'),gap:t('記録の空白・再起動の可能性','Gap or possible restart'),
  sleep:t('スリープ','Sleep'),resume:t('復帰','Resume'),missing:t('取得不可','Unavailable'),restored:t('取得再開','Restored'),
  offline:t('応答なし','No response'),online:t('応答再開','Responding'),running:t('実行中','Running'),failed24h:t('24時間の失敗件数','Failures in 24 h'),
  ramBelow512MiB:t('空きRAM 512 MiB未満','RAM free <512 MiB'),vramBelow512MiB:t('空きVRAM 512 MiB未満','VRAM free <512 MiB'),
  ramRecovered:t('空きRAM 512 MiB以上','RAM free ≥512 MiB'),vramRecovered:t('空きVRAM 512 MiB以上','VRAM free ≥512 MiB')
 }
 const names={ollamaModels:'Ollama',lmModels:'LM Studio',strataModels:'Strata',comfyQueue:'ComfyUI',pc:'PC',gpu:'GPU',calendar:t('カレンダー','Calendar'),tokens:t('トークン','Tokens'),turns:'T3',usage:t('利用枠','Quota'),system:t('システム','System'),renderer:t('画面','Display')}
 return [items[tag]||tag,names[source]||source].filter(Boolean).join(' ')
}

export function showTimeline(report){
 const d=document.createElement('dialog')
 d.className='guideDialog traceView'
 const clock=at=>new Date(at).toLocaleTimeString(english()?'en-GB':'ja-JP',{hour12:false})
 const date=at=>new Date(at).toLocaleDateString(english()?'en-CA':'ja-JP')+' '+clock(at)
 const switcher=(name,label)=>'<button data-trace="'+name+'">'+label+'</button>'
 d.innerHTML='<div class="guideHead"><h2>'+t('診断タイムライン','Diagnostic timeline')+'</h2><button id="traceClose">'+t('閉じる','Close')+'</button></div>'+
  '<p></p><div class="traceFilters">'+switcher('all',t('すべて','All'))+switcher('changes',t('変化のみ','Changes'))+switcher('warnings',t('要確認','Review'))+'</div>'+
  '<div class="traceScroll"><table><thead><tr>'+[t('PC時刻','PC time'),'CPU','GPU',t('空きVRAM','VRAM free'),t('空きRAM','RAM free'),t('実行中','Running'),t('変化','Changes')].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody></tbody></table></div>'+
  '<small>'+t('空き容量はMiB単位。— は取得できなかった値です。色の付いた時刻は確認の目安です。','Free memory in MiB. A dash means no reading. Highlighted events are prompts for review.')+'</small>'
 const heading=d.querySelector('p')
 heading.textContent=date(report.from)+' – '+date(report.to)+(report.truncated?t('　直近64件',' · latest 64'):'')
 const body=d.querySelector('tbody')
 const events=new Map(report.changes.map(x=>[x.at,x.events]))
 function render(mode){
  for(const b of d.querySelectorAll('[data-trace]'))b.setAttribute('aria-pressed',String(mode===b.dataset.trace))
  body.replaceChildren()
  for(const row of report.rows){
   const tags=events.get(row.at)||[]
   const warn=tags.some(x=>/^(missing:|gap|failed24h:|offline:)|Below512MiB$/.test(x))
   if(mode==='warnings'&&!warn||mode==='changes'&&!tags.length)continue
   const tr=body.insertRow()
   if(warn)tr.className='attention'
   tr.insertCell().textContent=clock(row.at)
   for(const key of ['cpuPct','gpuPct','vramFreeMiB','ramFreeMiB','running']){
    const cell=tr.insertCell(),n=row[key],pct=key.endsWith('Pct')
    cell.textContent=n==null?'—':pct?n.toFixed(2)+'%':Math.round(n).toLocaleString()
    if(pct&&n!=null){
     cell.className='meter'
     cell.style.setProperty('--level',Math.min(n,100)+'%')
    }
   }
   tr.insertCell().textContent=tags.map(eventName).join(' · ')||'—'
  }
  if(!body.rows.length){
   const empty=body.insertRow().insertCell()
   empty.colSpan=7;empty.textContent=t('該当する記録はありません。','No matching observations.')
  }
 }
 for(const b of d.querySelectorAll('[data-trace]'))b.onclick=()=>render(b.dataset.trace)
 d.querySelector('#traceClose').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 render('all')
 document.body.append(d);d.showModal()
}
