import {t} from './locale.js'

// The animated panel only observes council events. The final tally is authoritative.
export function createBoard($,rows){
 const panel=$('liveBoard'),signals=$('signals'),question=$('liveQuestion')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const nodes=new Map()
 let counts,reviewed,answered
 const short=name=>name.split(' · ')[0]
 function bump(el){
  if(!reduce.matches)el.animate([
   {transform:'translateY(5px) scale(.85)',opacity:.6},
   {transform:'translateY(-2px) scale(1.28)',offset:.36},
   {transform:'none',opacity:1}
  ],{duration:520,easing:'ease-out'})
 }
 function center(label,value,total,detail){
  $('liveLabel').textContent=label
  $('liveDetail').textContent=detail
  const count=$('liveCount'),next=value+'/'+total
  if(count.textContent!==next){count.textContent=next;bump(count)}
  $('liveProgress').style.strokeDasharray=(100*value/total)+' 100'
 }
 function arrange(names,voting){
  nodes.clear()
  signals.replaceChildren()
  panel.classList.toggle('voting',voting)
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 1000 180')
  svg.setAttribute('preserveAspectRatio','none')
  signals.append(svg)
  const split=Math.ceil(names.length/2)
  names.forEach((name,i)=>{
   const right=i>=split,side=right?'right':'left'
   const n=right?names.length-split:split
   const y=90+((right?i-split:i)-(n-1)/2)*Math.min(58,180/n)
   const wire=document.createElementNS(svg.namespaceURI,'path')
   wire.setAttribute('d','M290 '+y+' H362 L435 90 H500')
   if(right)wire.setAttribute('transform','translate(1000 0) scale(-1 1)')
   const beam=wire.cloneNode()
   beam.classList.add('beam')
   beam.style.animationDelay=(-.31*i)+'s'
   svg.append(wire,beam)
   const card=document.createElement('div'),label=document.createElement('b')
   const value=document.createElement('span'),bar=document.createElement('i')
   card.className='signal'
   card.style[side]='0'
   card.style.top=(y/1.8)+'%'
   label.textContent=(voting?(i+1)+'  ':'')+short(name)
   value.textContent=voting?'0':t('待機','Ready')
   card.title=name
   card.append(label,value,bar)
   signals.append(card)
   nodes.set(name,{card,value,bar,beam})
  })
 }
 function tally(votes){
  const max=Math.max(1,...votes)
  let i=0
  for(const {card,value,bar} of nodes.values()){
   const count=votes[i++]
   card.classList.toggle('leading',count===max)
   if(value.textContent!==String(count)){
    value.textContent=String(count)
    bump(value)
   }
   bar.style.transform='scaleX('+count/votes.length+')'
  }
 }
 function open(data){
  answered=reviewed=0
  counts=[]
  panel.hidden=question.hidden=false
  panel.classList.remove('settled')
  question.title=question.textContent=data.question
  $('query').classList.add('running')
  panel.dataset.phase='1'
  arrange(data.participants,false)
  center(t('独立回答','Answers'),0,nodes.size,t('受付中','Collecting'))
 }
 function update(e){
  panel.dataset.phase=String(e.phase)
  if(e.order){
   counts=e.order.map(()=>0)
   arrange(e.order,true)
   center(t('有効票','Votes'),0,counts.length,t('開票中','Voting'))
  }else if(e.tally){
   tally(e.tally.counts)
   center(t('有効票','Votes'),e.tally.valid,e.tally.counts.length,t('集計完了','Counted'))
  }else if(e.phase===1){
   const {card,value,beam}=nodes.get(e.name)
   card.dataset.state=beam.dataset.state=e.state
   if(e.state==='working')value.textContent=t('思考中','Thinking')
   else{
    if(!e.reason)answered++
    value.textContent=e.reason?t('応答なし','Failed'):((performance.now()-rows.get(e.name).at)/1000).toFixed(1)+'s'
    bump(value)
   }
   const active=[...nodes.values()].filter(x=>x.card.dataset.state==='working').length
   center(t('独立回答','Answers'),answered,nodes.size,t('処理中 ','Active ')+active)
  }else if(e.phase===2){
   const item=nodes.get(e.name)
   item.beam.dataset.state=item.card.dataset.state=e.state
   if(e.state==='working')return
   if(!e.reason)reviewed++
   if(e.vote)counts[e.vote-1]++
   tally(counts)
   center(t('有効票','Votes'),counts.reduce((a,b)=>a+b,0),counts.length,t('評価 ','Rated ')+reviewed)
  }else if(e.phase===3&&e.state==='working'){
   $('liveLabel').textContent=t('議長','Chair')
   $('liveCount').textContent=short(e.name)
   $('liveDetail').textContent=t('集約中','Writing')
   const item=nodes.get(e.name)
   item.card.dataset.state=item.beam.dataset.state='working'
  }
 }
 function finish(withheld){
  for(const {beam,card} of nodes.values()){
   if(card.dataset.state==='working')card.dataset.state=beam.dataset.state='done'
  }
  panel.classList.add('settled')
  $('liveDetail').textContent=withheld?t('各案を再掲','Proposals'):t('完了','Complete')
  $('clearResult').hidden=false
 }
 function close(){
  $('clearResult').hidden=true
  panel.hidden=question.hidden=true
  $('query').classList.remove('running')
  signals.replaceChildren()
  nodes.clear()
  question.title=question.textContent=''
 }
 return {open,update,finish,close}
}
