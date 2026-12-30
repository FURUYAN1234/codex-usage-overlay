import {BrowserWindow,app,clipboard} from 'electron'
import {writeFileSync,readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

export async function checkCouncil(w,dir,js,until,pause,log){
 const read=expr=>js(w,expr)
 // Use the normal quota row and its computed styles, even between quota refreshes.
 await until(()=>read("!!document.getElementById('q_grok')"))
 const palette=await read(`(()=>{
  const root=document.documentElement,previous=root.dataset.theme,row=document.getElementById('q_grok')
  const gauge=document.createElement('span'),fill=document.createElement('span')
  gauge.className='gauge';fill.style.width='95.19%';gauge.append(fill);row.append(gauge)
  try{
   return ['light','dark'].map(theme=>{
    root.dataset.theme=theme
    return [getComputedStyle(fill).backgroundColor,getComputedStyle(gauge).backgroundColor]
   })
  }finally{gauge.remove();root.dataset.theme=previous}
 })()`)
 log('grok-colors',palette)
 assert.deepEqual(palette,[['rgb(54, 93, 136)','rgb(225, 236, 245)'],['rgb(225, 235, 255)','rgb(35, 49, 71)']])
 const hit=await read(`(()=>{
  const btn=document.querySelector('.core .fold'),b=btn.getBoundingClientRect()
  const target=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)
  return {inside:btn.contains(target),target:target.id||target.tagName,cursor:getComputedStyle(target).cursor}
 })()`)
 log('fold-hit',hit)
 assert.equal(hit.inside,true)
 assert.equal(hit.cursor,'pointer')
 await read(`(()=>{const b=document.querySelector('.core .fold').getBoundingClientRect();document.elementFromPoint(b.x+b.width/2,b.y+b.height/2).closest('button').click()})()`)
 assert(await read("!document.querySelector('.core').offsetWidth&&document.getElementById('panels').innerText.includes('7/8')"))
 await read("document.getElementById('panels').click();document.querySelectorAll('.panelMenu input')[1].click();document.querySelector('.panelMenu .apply').click()")
 assert(await read("document.querySelector('.core').offsetWidth>0&&document.getElementById('panels').innerText.includes('8/8')"))
 log('hide-and-restore',true)
 log('header',await read("({width:innerWidth,header:document.querySelector('header').scrollWidth,version:document.getElementById('version').innerText,label:document.getElementById('openCouncil').title})"))
 const header=await w.webContents.capturePage({x:0,y:0,width:w.getContentSize()[0],height:80},{stayHidden:true,stayAwake:true})
 writeFileSync(join(dir,'header.png'),header.toPNG())
 if(!process.argv.includes('--council'))await read("document.getElementById('openCouncil').click()")
 const find=()=>BrowserWindow.getAllWindows().find(v=>v.webContents.getURL().endsWith('/council.html'))
 await until(find)
 const c=find(),get=expr=>js(c,expr)
 c.webContents.setAudioMuted(true)
 await until(()=>get("document.querySelectorAll('.member').length>=2"),25000)
 const capture=async name=>{
  await c.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true})
  c.webContents.invalidate();await pause(550)
  const img=await c.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true})
  writeFileSync(join(dir,name+'.png'),img.toPNG())
 }
 await capture('start')
 assert(await get("getComputedStyle(document.getElementById('listening')).display==='none'"))
 const layout=()=>get("({width:innerWidth,overflow:document.body.scrollWidth-innerWidth,feed:document.getElementById('feed').clientHeight,participants:document.querySelectorAll('.member').length})")
 log('layout',await layout())
 const select=id=>get("document.getElementById('"+id+"').click()")
 await get("document.getElementById('question').focus()")
 await c.webContents.insertText('日'.repeat(10001))
 assert(await get("document.getElementById('question').value.length===10000&&document.getElementById('length').textContent==='10,000 / 10,000'"))
 await select('next')
 log('input-limit',10000)
 if(process.argv.includes('--council-archive-test')){
  assert(await get("window.council.save('json',Array.from({length:1200},(_,i)=>JSON.stringify({startedAt:String(i),text:'例'.repeat(3500)})))"))
  const large=JSON.parse(readFileSync(join(dir,'export.json'),'utf8'))
  assert.equal(large.length,1200)
  assert(large.every((e,i)=>e.startedAt===String(i)&&e.text==='例'.repeat(3500)))
  log('large-archive',large.length)
 }
 if(process.argv.includes('--council-audio-test')){
  assert.deepEqual(await get("[...document.getElementById('reader').options].map(o=>o.value)"),['off','on'])
  assert(await get("document.getElementById('reader').value==='off'&&!document.getElementById('listen')"))
  await get(`(()=>{
   window.setVoice=i=>{const s=document.getElementById('reader');s.selectedIndex=i;s.dispatchEvent(new Event('change'))}
   window.rates=[]
   const play=HTMLMediaElement.prototype.play
   HTMLMediaElement.prototype.play=function(){window.rates.push(this.playbackRate);return play.call(this)}
  })()`)
  log('automatic-voices',true)
 }
 if(existsSync(join(dir,'voice.wav'))){
  await select('voice')
  await until(()=>get("!document.getElementById('listening').hidden"))
  for(const value of [5,45,12,65,25,8,16,42,6,19,47,35,5])c.webContents.send('council:level',value)
  await capture('meter-simulated')
  await until(()=>get("document.getElementById('listening').hidden"),35000)
  assert(await get("getComputedStyle(document.getElementById('listening')).display==='none'"))
  const speech=await get("document.getElementById('question').value")
  log('speech',speech)
  assert(speech.includes('図書館'))
  await select('next')
  assert(await get("document.getElementById('question').value===''"))
 }
 await get("document.getElementById('question').focus()")
 c.webContents.insertText('公共図書館が初めての来館者に、無料で本の探し方を案内するなら、最初に何を用意するのがよいですか。具体的に一案を挙げてください。')
 const checked=()=>get("[...document.querySelectorAll('.member input:checked')].map(b=>b.getAttribute('aria-label'))")
 const initial=await checked()
 assert.equal(await get("document.getElementById('start').disabled"),initial.length<2)
 await select('all')
 const full=await checked()
 assert(full.length>=2)
 await select('clear')
 assert(await get("!document.getElementById('quorum').hidden"))
 await get("document.querySelector('.member input:not(:disabled)').click()")
 assert.equal((await checked()).length,1)
 assert(await get("document.getElementById('start').disabled"))
 assert(await get("!document.getElementById('quorum').hidden"))
 await capture('alert')
 await get("document.querySelector('.member input:not(:disabled):not(:checked)').click()")
 assert(await get("document.getElementById('quorum').hidden&&!document.getElementById('start').disabled"))
 await select('local')
 const local=await checked()
 assert(local.every(n=>/^(Ollama|LM Studio|Strata) · /.test(n)))
 await select('cloud')
 const cloud=await checked()
 assert.deepEqual(cloud,full.filter(n=>!local.includes(n)))
 assert.deepEqual(initial,cloud)
 assert(!initial.some(n=>/^(Ollama|LM Studio|Strata) · /.test(n)))
 await select('local')
 await select('refresh')
 await until(()=>get("!document.getElementById('refresh').disabled"))
 assert.deepEqual(await checked(),local)
 await capture('local')
 await select('all')
 assert.deepEqual(await checked(),full)
 log('selection',{initial,full,local,cloud,oneDisabled:true})
 const localOnly=process.argv.includes('--council-local-only')
 if(localOnly){assert(local.length>=2);await select('local')}
 const cloudOnly=process.argv.includes('--council-cloud-only')
 if(cloudOnly){assert(cloud.length>=2);await select('cloud')}
 if(process.env.AI_USAGE_COUNCIL_QA==='live'){
  const participants=await checked()
  const narration=process.argv.includes('--council-audio-test')
  if(narration)await get("window.rates=[];window.setVoice(1);if(!document.getElementById('instant').checked)document.getElementById('instant').click()")
  await get("document.getElementById('start').click()")
  let sawFlow=false,previous=0
  await until(async()=>{
   const state=await get("({done:!document.getElementById('record').disabled,n:document.querySelectorAll('article').length,rows:[...document.querySelectorAll('.member>small')].map(x=>x.textContent),scroll:document.getElementById('feed').scrollTop,typing:!!document.querySelector('.typing')})")
   if(state.n!==previous){log('step',state);previous=state.n}
   if(state.n>1&&state.typing&&!sawFlow&&(!narration||await get("window.rates.length>0&&!!document.querySelector('.typing')?.textContent"))){
    log('flow',state);sawFlow=true;await capture('flow')
    if(narration){
     assert(await get("window.rates.every(r=>r===2)"))
     await select('instant')
     assert(await get("!document.querySelector('.typing')&&!document.getElementById('quiet').hidden"))
     await select('instant')
     await get("window.setVoice(0)")
     assert(await get("document.getElementById('quiet').hidden"))
     log('voice-and-text',true)
    }
   }
   return state.done
  },530000)
  await until(()=>get("!document.querySelector('.typing')"),65000)
  assert(await get("!!document.getElementById('clearResult').offsetWidth&&!document.getElementById('question').offsetWidth&&!document.querySelector('aside .gauge').offsetWidth&&!!document.querySelector('#liveBoard.settled')"))
  const result=await get("({status:document.getElementById('status').innerText,members:document.getElementById('members').innerText,votes:document.getElementById('poll').innerText,feed:document.getElementById('feed').innerText,scroll:document.getElementById('feed').scrollTop})")
  log('result',result)
  if(cloudOnly)assert(!/Ollama|LM Studio|Strata/.test(result.feed))
  if(localOnly)assert(!/Codex|Muse Code|Claude Code|Antigravity|Grok Build/.test(result.feed))
  await capture('result')
  assert(result.scroll>0&&await get("!!document.querySelector('.summary')"))
  await get("document.getElementById('feed').scrollTop=0")
  await until(()=>get("!document.getElementById('latest').hidden"))
  await get("document.getElementById('latest').click()")
  await until(()=>get("document.getElementById('latest').hidden"))
  log('scroll',true)
  await select('clearResult')
  assert(await get("document.activeElement===document.getElementById('question')&&!document.getElementById('question').value&&!!document.querySelector('.summary')&&!!document.querySelector('aside .gauge').offsetWidth"))
  assert.deepEqual(await checked(),participants)
  log('clear-result',true)
  if(narration)assert(sawFlow)
  await get("window.print=()=>{};void 0")
  assert(await get("!document.getElementById('copy')&&document.getElementById('liveBoard').hidden"))
  const summary=await get("document.querySelector('.summary p').textContent")
  assert(summary.length>0)
  await select('record')
  const withheld=await get("document.querySelector('.summary .speaker b').textContent==='各案を再掲'")
  assert.equal(await get("document.getElementById('copySummary').disabled"),withheld)
  await capture('records')
  // Only the explicit clipboard test writes to the operating system clipboard.
  const scopedCopy=process.argv.includes('--council-clipboard-test')
  let copiedAll
  if(scopedCopy){
   for(const [id,marker] of [['copyOpinions','独立回答'],['copyReviews','採決'],['copySummary',summary],['copyAll','公共図書館']]){
    if(id==='copySummary'&&withheld)continue
    await select(id)
    await until(()=>get("document.getElementById('notice').textContent.includes('コピーしました')"))
    const copied=clipboard.readText().replaceAll('\r\n','\n')
    assert(id==='copySummary'?copied===summary:copied.includes(marker))
    if(id==='copyAll')copiedAll=copied
   }
  }
  let savedText
  for(const [id,ext] of [['saveTxt','txt'],['saveJson','json']]){
   await select(id)
   await until(()=>get("!document.getElementById('"+id+"').disabled"))
   const body=readFileSync(join(dir,'export.'+ext),'utf8')
   if(ext==='json'){
    const obj=JSON.parse(body)
    assert.deepEqual(obj.participants,await checked())
    assert.equal(!!obj.entries.at(-1).proposalsOnly,withheld)
    assert(obj.tally&&obj.entries.at(-1).text===summary)
   }else{
    savedText=body.replace(/^\uFEFF/,'').replaceAll('\r\n','\n')
    assert(savedText.includes('公共図書館')&&savedText.includes('採決')&&savedText.includes(summary))
    if(scopedCopy)assert.equal(savedText,copiedAll)
   }
  }
  await select('print')
  assert.equal(await get("document.getElementById('paper').textContent"),savedText)
  writeFileSync(join(dir,'print.pdf'),await c.webContents.printToPDF({pageSize:'A4'}))
  log('records',{saved:true,scopedCopy,print:true})
  await select('historyBtn')
  await until(()=>get("!document.getElementById('keep').disabled"))
  assert(await get("!document.getElementById('autoSave').checked&&!document.querySelector('#past button')"))
  await select('keep')
  await until(()=>get("!!document.querySelector('#past button')"))
  await capture('history')
  await select('archiveJson')
  await until(()=>get("document.getElementById('historyStatus').textContent.includes('保存しました')"))
  const archive=JSON.parse(readFileSync(join(dir,'export.json'),'utf8'))
  assert.equal(archive.length,1)
  assert.equal(archive[0].entries.at(-1).text,summary)
  await get("document.querySelector('#past button').click()")
  assert((await get("document.getElementById('pastText').textContent")).includes(summary))
  await select('reuse')
  assert.equal(await get("document.getElementById('question').value"),archive[0].question)
  log('history',{saved:true,reused:true,exported:true})
 }
 c.setSize(670,620);await pause(400);log('compact',await layout())
 await capture('compact')
 await get("localStorage.theme='dark'; document.documentElement.dataset.theme='dark'")
 c.setSize(1110,820);await pause(400)
 await capture('dark')
 log('overflow',await get("[...document.querySelectorAll('aside,.right,.member,#timeline,.actions,.bar,.mast')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)"))
 log('pass',app.getVersion())
}
