import {t} from './locale.js'
const grid=document.querySelector('main'),cards=[...grid.children]
const names=cards.map(card=>card.classList[0])
const id=card=>card.classList[0]
const wide=matchMedia('(min-width:1251px)'),narrow=matchMedia('(max-width:780px)')
let dragging
function saved(key){
 try{
  const list=JSON.parse(localStorage.getItem(key))
  return Array.isArray(list)?[...new Set(list.filter(n=>names.includes(n)))]:[]
 }catch{return []}
}
const full=matchMedia('(min-width:1720px) and (min-height:960px)')
const panelButton=document.getElementById('panels')
const labels=()=>[t('利用枠の残り','Remaining quota'),t('AI 稼働状況','AI activity'),t('システム','System'),t('モデル別','Models'),t('トークン','Tokens'),t('T3 実行履歴','T3 runs'),t('カレンダー','Calendar'),t('予定','Agenda')]
export function arrange(){
 const all=[...grid.children],visible=all.filter(c=>!c.classList.contains('folded'))
 if(!visible.length){all[0].classList.remove('folded');visible.push(all[0])}
 const expanded=full.matches&&grid.querySelector('.system.expanded:not(.folded)')
 const label=t('表示','Panels'),count=visible.length+'/'+cards.length
 panelButton.querySelector('span').textContent=label
 panelButton.querySelector('b').textContent=count
 panelButton.title=t('パネルの表示を選択','Choose visible panels')
 panelButton.setAttribute('aria-label',label+' '+count)
 grid.style.removeProperty('grid-template-areas')
 grid.style.removeProperty('grid-template-columns')
 grid.style.removeProperty('grid-template-rows')
 for(const card of all){
  card.style.removeProperty('grid-column');card.style.removeProperty('grid-row')
  card.querySelector('.fold').disabled=visible.length===1
 }
 const groups=[all.slice(0,3),all.slice(3,6),all.slice(6)].map(items=>items.filter(c=>visible.includes(c)))
 if(expanded){
  // Six equal tracks beside the tall hardware panel. Reallocate empty
  // groups and let the surviving panels fill the entire width of their row.
  const a=visible.filter(c=>['quota','core'].includes(id(c)))
  const b=visible.filter(c=>['models','tokens','turns'].includes(id(c)))
  const lower=visible.filter(c=>['calendar','agenda'].includes(id(c)))
  const row=list=>list.flatMap(c=>Array(6/list.length).fill(id(c)))
  const rows=[]
  if(a.length||b.length){
   rows.push([...row(a.length?a:b),'system'],[...row(b.length?b:a),'system'])
  }else rows.push(Array(7).fill('system'),Array(7).fill('system'))
  if(lower.length)rows.push(lower.length===2?[...Array(6).fill(id(lower[0])),id(lower[1])]:Array(7).fill(id(lower[0])))
  grid.style.setProperty('grid-template-areas',rows.map(r=>'"'+r.join(' ')+'"').join(' '),'important')
  if(!lower.length)grid.style.setProperty('grid-template-rows','minmax(440px,1.54fr) minmax(211px,.77fr)','important')
  return
 }
 const heights=[440,211,278],weights=[1.54,.77,1],sizes=[]
 function place(list){
  let first=1
  const cols=wide.matches?6:2
  let kind=1
  for(const card of list){
   const name=id(card),i=names.indexOf(name),k=i<3?0:i<6?1:2
   if(heights[k]>heights[kind])kind=k
   const span=list.length===1?cols:list.length===3?2:list.some(c=>id(c)==='calendar')&&wide.matches?(name==='calendar'?4:2):cols/2
   card.style.gridColumn=first+' / span '+span;card.style.gridRow=String(sizes.length+1)
   first+=span
  }
  sizes.push('minmax('+heights[kind]+'px,'+(wide.matches?weights[kind]+'fr':heights[kind]+'px')+')')
 }
 if(wide.matches){
  // Keep the default column proportions until a panel is hidden.
  const standard=visible.length===8&&all.every((c,i)=>id(c)===names[i])
  if(!standard)grid.style.gridTemplateColumns='repeat(6,minmax(0,1fr))'
  for(const group of groups)if(group.length)place(group)
  if(standard)for(const card of all)card.style.removeProperty('grid-column')
 }else if(!narrow.matches){
  const rest=visible.filter(c=>!['calendar','agenda'].includes(id(c)))
  while(rest.length)place(rest.splice(0,2))
  for(const c of visible.filter(c=>['calendar','agenda'].includes(id(c))))place([c])
 }
 grid.style.gridTemplateRows=sizes.join(' ')
}
export const panelChoices=()=>cards.map(c=>!c.classList.contains('folded'))
export function saveChoices(values){
 if(values.length!==cards.length||!values.some(Boolean))return
 cards.forEach((c,i)=>c.classList.toggle('folded',!values[i]))
 save()
}
export function panelMenu(values=panelChoices(),commit=saveChoices){
 for(const existing of document.querySelectorAll('.panelMenu')){
  if(existing.open)return
  existing.remove()
 }
 const dialog=document.createElement('dialog'),text=labels()
 dialog.className='panelMenu'
 dialog.innerHTML='<div class="modalHead"><h2>'+t('パネルの表示','Visible panels')+'</h2><button class="dismiss" aria-label="'+t('キャンセル','Cancel')+'">×</button></div>'+
 '<div class="choices">'+cards.map((c,i)=>'<label><input type="checkbox" '+(values[i]?'checked':'')+'>'+text[i]+'</label>').join('')+'</div>'+
 '<div class="panelActions"><button class="selectAll">'+t('すべて表示','Show all')+'</button><button class="cancel">'+t('キャンセル','Cancel')+'</button><button class="apply">'+t('確定','Apply')+'</button></div>'
 document.body.append(dialog)
 const boxes=[...dialog.querySelectorAll('input')],apply=dialog.querySelector('.apply')
 dialog.onchange=()=>{apply.disabled=!boxes.some(box=>box.checked)}
 dialog.querySelector('.selectAll').onclick=()=>{boxes.forEach(box=>box.checked=true);apply.disabled=false}
 dialog.querySelector('.dismiss').onclick=dialog.querySelector('.cancel').onclick=()=>dialog.close()
 apply.onclick=()=>{
  commit(boxes.map(b=>b.checked));dialog.close()
 }
 dialog.onclose=()=>dialog.remove()
 dialog.showModal()
}
function save(){
 localStorage.panelOrder=JSON.stringify([...grid.children].map(id))
 localStorage.panelsFolded=JSON.stringify(cards.filter(c=>c.classList.contains('folded')).map(id))
 localizeBoard()
}
function exchange(a,b){
 if(!a||!b||a===b)return
 const expanded=grid.querySelector('.system.expanded')
 if(expanded)expanded.querySelector('#pcInfo').click()
 const nodes=[...grid.children],i=nodes.indexOf(a),j=nodes.indexOf(b)
 if(i<0||j<0)return
 nodes[i]=b;nodes[j]=a
 grid.append(...nodes);save()
}
export function resetBoard(){
 cards.forEach(c=>c.classList.remove('folded'));grid.append(...cards);save()
}
export function localizeBoard(){
 arrange()
 for(const c of cards){
  const h=c.querySelector('h2'),btn=h.querySelector('.fold')
  if(!btn)continue
  const folded=c.classList.contains('folded')
  h.title=t('ドラッグして移動','Drag to move')
  btn.title=t('非表示（上の「表示」から戻せます）','Hide · restore from Panels')+t(' · Alt＋左右で移動',' · Alt + arrows to move')
  btn.setAttribute('aria-label',btn.title)
  btn.setAttribute('aria-expanded',String(!folded))
 }
}
function clear(){
 for(const c of cards)c.classList.remove('dropHere','moving')
 dragging=null
}
export function setupBoard(){
 const folded=saved('panelsFolded'),order=saved('panelOrder')
 for(const card of cards){
  card.classList.toggle('folded',folded.includes(id(card)))
  const h=card.querySelector('h2')
  h.draggable=true
  const btn=document.createElement('button')
  btn.className='fold';btn.type='button'
  btn.innerHTML='<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 5l6 6 6-6"/></svg>'
  h.append(btn)
  btn.onclick=()=>{card.classList.add('folded');save();panelButton.focus({preventScroll:true})}
  btn.onkeydown=e=>{
   if(!e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault();exchange(card,e.key==='ArrowLeft'?card.previousElementSibling:card.nextElementSibling);btn.focus()
  }
  h.ondragstart=e=>{
   dragging=card
   e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id(card))
   card.classList.add('moving')
  }
  h.ondragend=clear
  card.ondragover=e=>{
   if(!dragging||dragging===card)return
   e.preventDefault();e.dataTransfer.dropEffect='move'
   for(const c of cards)c.classList.toggle('dropHere',c===card)
  }
  card.ondrop=e=>{
   if(!dragging)return
   e.preventDefault()
   const from=dragging;clear();exchange(from,card)
  }
 }
 for(const k of new Set([...order,...names]))grid.append(cards[names.indexOf(k)])
 panelButton.onclick=()=>panelMenu();full.addEventListener('change',arrange)
 wide.addEventListener('change',arrange);narrow.addEventListener('change',arrange)
 arrange()
}

// 押下中に行の中身を置き換えると、Chromium がクリックを発行しない。
export function setupProviderOrder(list,onReorder){
 let drag=null,blockClick=false,pendingRender=null
 function clearMarkers(){
  for(const row of list.children)row.classList.remove('dropBefore','dropAfter')
 }
 function reset(){
  if(!drag)return
  const {row,pointerId}=drag
  drag=null
  if(pendingRender){
   requestAnimationFrame(pendingRender)
   pendingRender=null
  }
  if(row.hasPointerCapture(pointerId))row.releasePointerCapture(pointerId)
  clearMarkers()
  row.classList.remove('dragging')
  list.classList.remove('reordering','outside')
  document.body.classList.remove('providerDragging')
 }
 function target({clientX:x,clientY:y}){
  const box=list.getBoundingClientRect()
  const outside=x<box.left||x>box.right||y<box.top||y>box.bottom
  list.classList.toggle('outside',outside)
  clearMarkers()
  if(outside)return -1
  const others=[...list.children].filter(row=>row!==drag.row)
  const before=others.find(row=>{
   const r=row.getBoundingClientRect()
   return y<r.top+r.height/2
  })
  const index=before?others.indexOf(before):others.length
  if(index===drag.from)return -1
  if(before)before.classList.add('dropBefore')
  else others.at(-1).classList.add('dropAfter')
  return index
 }
 list.addEventListener('pointerdown',e=>{
  const row=e.target.closest('button.provider')
  if(!row||drag||dragging||e.button!==0||!e.isPrimary)return
  blockClick=false
  // 指で行をスワイプするときはスクロールを優先する。
  if(e.pointerType==='touch'&&!e.target.closest('.symbol'))return
  drag={row,pointerId:e.pointerId,x:e.clientX,y:e.clientY,from:[...list.children].indexOf(row),active:false}
 })
 window.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag?.pointerId)return
  if(!(e.buttons&1)){reset();return}
  if(!drag.active){
   if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
   drag.row.setPointerCapture(e.pointerId)
   drag.active=blockClick=true
   drag.row.classList.add('dragging')
   list.classList.add('reordering')
   document.body.classList.add('providerDragging')
  }
  target(e)
 })
 window.addEventListener('pointerup',e=>{
  if(e.pointerId!==drag?.pointerId)return
  const id=drag.row.id.slice(2),index=drag.active?target(e):-1
  reset()
  if(index>=0)onReorder(id,index)
 })
 window.addEventListener('pointercancel',e=>{if(e.pointerId===drag?.pointerId)reset()})
 list.addEventListener('lostpointercapture',e=>{
  if(e.pointerId===drag?.pointerId&&e.target===drag.row)reset()
 })
 window.addEventListener('blur',reset)
 // Escで中止してから指を離した場合もクリックが届く。キーボードの操作は通す。
 list.addEventListener('click',e=>{
  if(blockClick&&e.detail){e.preventDefault();e.stopPropagation()}
 },true)
 return {
  reset,
  deferRender(render){
   if(!drag)return false
   pendingRender=render
   return true
  },
  cancel(){if(!drag?.active)return false;reset();return true}
 }
}
