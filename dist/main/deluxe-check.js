import {EventEmitter} from 'node:events';
import {createLoginManager} from './provider-login.js';
import {app,shell} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

// Use the effective foreground and the first opaque ancestor, including badges
// and status messages which have a background of their own.
export async function checkStandardPalette(win,dir,scene){
 const js=code=>win.webContents.executeJavaScript(code);
 const original=await js('document.documentElement.dataset.theme');
 const results={};
 try{
  for(const theme of ['dark','light']){
   results[theme]=await js(`(()=>{
    document.documentElement.dataset.theme='${theme}';
    const lum=color=>color.match(/[0-9.]+/g).slice(0,3).reduce((sum,x,i)=>{
     const v=x/255;
     return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    },0);
    const selector='.quota h2,.number,.remaining,.reset,.provider-meta,.provider-badge,.login-status,.error,.chip-val,.credit-note,.credit-value,.unit,.bucket-title,.claude-step-num,.claude-guide-lead,.claude-step-warn,.availability,.notice-box,.chevron';
    return [...document.querySelectorAll('#full-main :is('+selector+')')].filter(el=>el.getClientRects().length&&el.textContent.trim()).map(el=>{
     let parent=el;
     while(parent.parentElement&&getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
     const fg=getComputedStyle(el).color,bg=getComputedStyle(parent).backgroundColor;
     const a=lum(fg),b=lum(bg);
     return {selector:el.className||el.tagName,fg,bg,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
    });
   })()`);
   await new Promise(resolve=>setTimeout(resolve,180));
   fs.writeFileSync(path.join(dir,scene+'-'+theme+'.png'),(await win.capturePage()).toPNG());
  }
 }finally{await js('document.documentElement.dataset.theme='+JSON.stringify(original))}
 fs.writeFileSync(path.join(dir,scene+'-contrast.json'),JSON.stringify(results,null,2));
 return Object.values(results).every(rows=>rows.some(r=>r.selector==='number')&&rows.every(r=>r.ratio>=4.5));
}

export async function verify(normal,deluxe,read,alarms,settings,loginTest){
 const dir=process.env.CODEX_USAGE_DELUXE_QA;
 fs.mkdirSync(dir,{recursive:true});
 const file=path.join(dir,'checks.jsonl');
 fs.writeFileSync(file,'');
 const log=(...data)=>fs.appendFileSync(file,JSON.stringify(data)+'\n');
 const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
 const until=async (predicate,limit=10000)=>{
   const start=Date.now();
   while(!await predicate()){
     if(Date.now()-start>limit)throw Error('timeout '+predicate.toString().slice(0,100));
     await pause(250);
   }
 };
 const js=(w,code)=>w.webContents.executeJavaScript(code);
 const click=(w,id)=>js(w,"document.getElementById('"+id+"').click()");
 const shot=async (w,k)=>{
   await pause(750);w.webContents.invalidate();await w.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});await pause(580);
   const result=await js(w,'({width:innerWidth,height:innerHeight,body:[document.body.scrollWidth,document.body.scrollHeight],overflow:[...document.querySelectorAll("section,header,footer,#providers,.limit,.month,.ranking,#metrics,#daily,#engines,.mini-bar,.provider")].filter(x=>x.clientWidth&&(x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+2)).map(x=>x.id||x.className)})');
   log(k,result);
   const img=await w.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
   fs.writeFileSync(path.join(dir,k+'.png'),img.toPNG());
   if(img.getSize().width>1600)fs.writeFileSync(path.join(dir,k+'-view.png'),img.resize({width:1600}).toPNG());
   return result;
 };
 let pass=false;
 try{
   log('app',app.getVersion(),app.isPackaged);
   normal.webContents.setBackgroundThrottling(false);
   if(process.argv.includes('--council-window-test')&&process.env.CODEX_USAGE_USER_DATA_DIR){
     const {BrowserWindow}=await import('electron');
     const windows=()=>BrowserWindow.getAllWindows().filter(w=>w.webContents.getURL().endsWith('/deluxe/council.html'));
     if(deluxe.window){
       await until(()=>deluxe.window.isFullScreen());
       await click(deluxe.window,'normal');
       await until(()=>!deluxe.window);
     }
     normal.show();
     await until(()=>normal.isVisible());
     const order=[...read().ui.providerOrder];
     const activeCards=()=>{
       const active=order.filter(p=>!read().ui.collapsed?.[p]);
       return active.length?active:order;
     };
     const question='初めて図書館を使う人に、本の探し方を一文で案内してください。';
     for(const mini of [false,true]){
       if(mini)await click(normal,'mini-toggle');
       await until(()=>read().ui.miniMode===mini);
       const key=mini?'mini':'standard',id=mini?'mini-council':'council',pinId=mini?'mini-pin':'pin';
       await pause(550);
       const [width,height]=normal.getContentSize();
       for(const [lang,theme] of [['en','light'],['ja','dark']]){
         await js(normal,`localStorage.language='${lang}';window.dispatchEvent(new StorageEvent('storage',{key:'language'}));document.documentElement.dataset.theme='${theme}'`);
         for(const size of mini?[340,370,441,485,496,561,600,width]:[420,width]){
           normal.setContentSize(size,height);
           normal.webContents.invalidate();
           await until(async()=>Math.abs(await js(normal,"innerWidth")-size)<=3);
           const result=await js(normal,`(()=>{
             const button=document.getElementById('${id}');
             if(!button)return {missing:true};
             button.focus();
             const bar=button.closest('header,.commonBar');
             const clipped=[...bar.querySelectorAll('button')].filter(b=>{
               const r=b.getBoundingClientRect();
               return r.width&&(r.left<0||r.right>innerWidth+1||r.bottom>innerHeight+1||b.scrollWidth>b.clientWidth+1||!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
             }).map(b=>b.id||b.textContent);
             return {size:innerWidth,clipped,focused:document.activeElement===button,label:button.innerText,drag:getComputedStyle(button).webkitAppRegion};
           })()`);
           log(key,lang,size,result);
           assert(!result.missing,id+' missing');
           assert.equal(result.label,lang==='ja'?'AI合議':'AI Council');
           assert.equal(result.drag,'no-drag');
           assert(result.focused);
           assert.deepEqual(result.clipped,[]);
           if(mini&&size===340){
             await until(async()=>{
               const expected=activeCards();
               const rendered=await js(normal,"[...document.querySelectorAll('#mini-chips .mini-gauge')].map(e=>e.dataset.provider)");
               return rendered.join()===expected.join();
             });
             let expected,cards;
             for(let attempt=0;attempt<3;attempt++){
               expected=activeCards();
               cards=await js(normal,`(()=>{
                 const chips=document.getElementById('mini-chips');
                 if(!chips)return {missing:true};
                 const items=[...chips.querySelectorAll('.mini-gauge')];
                 const style=getComputedStyle(chips);
                 const maxScroll=Math.max(0,chips.scrollWidth-chips.clientWidth);
                 chips.scrollLeft=0;
                 const seen=[],unreadable=[],positions=[];
                 let moved=false;
                 for(const card of items){
                   const box=chips.getBoundingClientRect();
                   const rightEdge=box.left+chips.clientWidth;
                   const before=card.getBoundingClientRect();
                   chips.scrollLeft=Math.max(0,Math.min(maxScroll,chips.scrollLeft+(before.left-box.left)));
                   if(chips.scrollLeft>0)moved=true;
                   const r=card.getBoundingClientRect();
                   const visibleTop=Math.max(r.top,box.top,0);
                   const visibleBottom=Math.min(r.bottom,box.top+chips.clientHeight,innerHeight);
                   const midX=Math.max(box.left+1,Math.min(rightEdge-1,r.left+r.width/2));
                   const midY=(visibleTop+visibleBottom)/2;
                   const hit=visibleBottom>visibleTop?document.elementFromPoint(midX,midY):null;
                   const name=card.querySelector('.mini-name')?.textContent.trim()||'';
                   const ok=Boolean(
                     name&&r.width>0&&r.height>0&&
                     r.left>=box.left-2&&r.right<=rightEdge+2&&
                     r.left>=-1&&r.right<=innerWidth+2&&
                     visibleBottom-visibleTop>=Math.min(r.height,40)&&
                     card.scrollWidth<=card.clientWidth+1&&
                     hit&&card.contains(hit)
                   );
                   const provider=card.dataset.provider||'';
                   seen.push(provider);
                   positions.push({provider,scrollLeft:Math.round(chips.scrollLeft),left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width)});
                   if(!ok)unreadable.push({provider,left:r.left,right:r.right,boxLeft:box.left,rightEdge,scrollWidth:card.scrollWidth,clientWidth:card.clientWidth,hit:hit?.className||hit?.tagName||null});
                 }
                 chips.scrollLeft=chips.scrollWidth;
                 const endScroll=chips.scrollLeft;
                 const endBox=chips.getBoundingClientRect();
                 const endRight=endBox.left+chips.clientWidth;
                 const lastRect=items.at(-1)?.getBoundingClientRect();
                 const lastVisible=Boolean(lastRect&&lastRect.left>=endBox.left-2&&lastRect.right<=endRight+2);
                 chips.scrollLeft=0;
                 const resetScroll=chips.scrollLeft;
                 const firstRect=items[0]?.getBoundingClientRect();
                 const firstVisible=Boolean(firstRect&&firstRect.left>=endBox.left-2&&firstRect.right<=endRight+2);
                 return {
                   providers:items.map(c=>c.dataset.provider||''),
                   drag:style.webkitAppRegion,
                   overflowX:style.overflowX,
                   clientWidth:chips.clientWidth,
                   scrollWidth:chips.scrollWidth,
                   maxScroll,
                   moved,
                   endScroll,
                   resetScroll,
                   firstVisible,
                   lastVisible,
                   seen,
                   unreadable,
                   positions
                 };
               })()`);
               const current=activeCards();
               if(cards.providers?.join()===current.join()){expected=current;break;}
               await pause(150);
             }
             log(key,lang,'min-width-cards',cards);
             assert(!cards.missing,'mini-chips missing');
             assert.deepEqual(cards.providers,expected);
             assert.deepEqual(cards.seen,expected);
             assert.equal(cards.drag,'no-drag');
             assert(['auto','scroll'].includes(cards.overflowX));
             assert.deepEqual(cards.unreadable,[]);
             if(expected.length>=4)assert(cards.maxScroll>0,'expected horizontal overflow at minimum width');
             if(cards.maxScroll>0)assert(cards.moved&&cards.endScroll>=cards.maxScroll-2);
             assert(cards.firstVisible&&cards.lastVisible&&cards.resetScroll===0);
           }
         }
         await shot(normal,key+'-'+theme);
         const clip=await js(normal,"document.querySelector('"+(mini?'#mini-bar .commonBar':'#full-header')+"').getBoundingClientRect().bottom");
         const header=await normal.webContents.capturePage({x:0,y:0,width:normal.getContentSize()[0],height:Math.floor(clip)});
         fs.writeFileSync(path.join(dir,key+'-'+theme+'-bar.png'),header.toPNG());
       }
       assert(normal.isVisible()&&normal.isAlwaysOnTop());
       await click(normal,id);await click(normal,id);
       await until(()=>windows().length===1);
       const [c]=windows();
       await until(()=>js(c,"!!document.querySelector('#members input')"),18000);
       await until(()=>c.isVisible());
       assert(!deluxe.window&&deluxe.councilOpen());
       assert.equal(read().ui.miniMode,mini);
       assert.equal(c.isAlwaysOnTop(),true);
       await click(c,'clear');
       await js(c,`document.getElementById('question').value=${JSON.stringify(question)};document.getElementById('question').dispatchEvent(new Event('input'))`);
       assert(await js(c,"document.getElementById('start').disabled"));
       c.minimize();await until(()=>c.isMinimized());
       await click(normal,id);await until(()=>c.isVisible()&&!c.isMinimized());
       assert.deepEqual(windows().map(w=>w.id),[c.id]);
       assert.equal(c.isAlwaysOnTop(),true);
       assert.equal(await js(c,"document.getElementById('question').value"),question);
       await click(normal,pinId);
       await until(()=>!normal.isAlwaysOnTop()&&!c.isAlwaysOnTop());
       assert.equal(read().pinned,false);
       c.minimize();await until(()=>c.isMinimized());
       await click(normal,id);await until(()=>c.isVisible()&&!c.isMinimized());
       assert.deepEqual(windows().map(w=>w.id),[c.id]);
       assert.equal(c.isAlwaysOnTop(),false);
       await click(normal,pinId);
       await until(()=>normal.isAlwaysOnTop()&&c.isAlwaysOnTop());
       assert.equal(read().pinned,true);
       normal.hide();
       await until(()=>!normal.isVisible()&&!c.isAlwaysOnTop());
       normal.show();
       await until(()=>normal.isVisible()&&c.isAlwaysOnTop());
       if(!mini){
         await click(normal,'minimize');
         await until(()=>normal.isMinimized()&&!c.isAlwaysOnTop());
         normal.restore();normal.show();
         await until(()=>!normal.isMinimized()&&normal.isVisible()&&c.isAlwaysOnTop());
       }
       await click(normal,id);
       await until(()=>c.isVisible()&&!c.isMinimized()&&c.isAlwaysOnTop());
       assert.deepEqual(windows().map(w=>w.id),[c.id]);
       log(key,'pin-sync',{pinned:normal.isAlwaysOnTop(),councilTop:c.isAlwaysOnTop()});
       await shot(c,key+'-council');
       if(mini&&process.argv.includes('--test-local-council')){
         const lmTarget='LM Studio · qwen/qwen3.5-9b';
         const picked=await js(c,`(()=>{
           const boxes=[...document.querySelectorAll('#members input')];
           for(const b of boxes)if(b.checked&&!b.disabled)b.click();
           const ollama=boxes.find(b=>!b.disabled&&b.getAttribute('aria-label').startsWith('Ollama · '));
           const lmStudio=boxes.find(b=>!b.disabled&&b.getAttribute('aria-label')===${JSON.stringify(lmTarget)});
           if(ollama)ollama.click();
           if(lmStudio)lmStudio.click();
           return {
             ollama:ollama?.getAttribute('aria-label')||null,
             lmStudio:lmStudio?.getAttribute('aria-label')||null,
             checked:boxes.filter(b=>b.checked).map(b=>b.getAttribute('aria-label')),
             available:boxes.map(b=>({name:b.getAttribute('aria-label'),disabled:b.disabled})),
             startDisabled:document.getElementById('start').disabled
           };
         })()`);
         log('local council selection',picked);
         assert(picked.ollama&&picked.ollama.startsWith('Ollama · '),'Ollama local member missing');
         assert.equal(picked.lmStudio,lmTarget,'LM Studio qwen/qwen3.5-9b missing');
         const expectedLocal=[picked.ollama,lmTarget];
         const sortedExpected=[...expectedLocal].sort();
         assert.equal(picked.checked.length,2);
         assert.deepEqual([...picked.checked].sort(),sortedExpected);
         assert.equal(picked.checked.filter(n=>n.startsWith('Ollama · ')).length,1);
         assert.equal(picked.checked.filter(n=>n===lmTarget).length,1);
         assert.equal(picked.startDisabled,false);
         await click(c,'start');
         await until(()=>js(c,"!document.getElementById('record').disabled"),360000);
         await until(()=>js(c,"!document.querySelector('.typing')"),65000);
         const councilResult=await js(c,`(()=>{
           const members=[...document.querySelectorAll('#members .member')].map(row=>({
             name:row.querySelector('input')?.getAttribute('aria-label')||'',
             checked:Boolean(row.querySelector('input')?.checked),
             state:row.dataset.state||'',
             label:row.querySelector(':scope>small')?.textContent||'',
             timing:row.querySelector('.responseTime')?.textContent||''
           }));
           const articles=[...document.querySelectorAll('#feed article')].map(a=>({
             speaker:a.querySelector('.speaker b')?.textContent||'',
             meta:a.querySelector('.speaker small')?.textContent||'',
             text:a.querySelector('p')?.textContent||'',
             summary:a.classList.contains('summary')
           }));
           return {
             status:document.getElementById('status').textContent,
             outcome:document.getElementById('outcome').textContent,
             valid:document.getElementById('valid').textContent,
             members,
             articles
           };
         })()`);
         await shot(c,'council-result');
         assert.match(councilResult.status,/^完了 · 2\/2$/);
         assert(councilResult.outcome.length>0);
         for(const name of expectedLocal){
           const row=councilResult.members.find(m=>m.name===name);
           assert(row&&row.checked&&row.state==='done','local member not done: '+name);
         }
         assert(councilResult.members.every(m=>m.state!=='error'));
         assert(councilResult.articles.every(a=>!['Codex','Antigravity','Muse Code','Claude Code','Grok Build'].includes(a.speaker)));
         for(const name of expectedLocal){
           const bySpeaker=councilResult.articles.filter(a=>a.speaker===name&&a.text.trim().length>0);
           assert.equal(bySpeaker.length,2,'expected opinion and review in feed for '+name);
         }
         assert(councilResult.articles.some(a=>a.summary&&a.text.trim().length>0));
         const exportFile=path.join(dir,'export.json');
         if(fs.existsSync(exportFile))fs.unlinkSync(exportFile);
         await click(c,'record');
         await click(c,'saveJson');
         await until(()=>js(c,"!document.getElementById('saveJson').disabled&&document.getElementById('notice').textContent.includes('保存しました')"));
         const exported=JSON.parse(fs.readFileSync(exportFile,'utf8'));
         assert(!exported.error,'local council error: '+exported.error);
         assert.equal(exported.participants.length,2);
         assert.deepEqual([...exported.participants].sort(),sortedExpected);
         assert.equal(exported.order.length,2);
         assert.deepEqual([...exported.order].sort(),sortedExpected);
         assert(exported.tally&&Array.isArray(exported.tally.counts)&&exported.tally.counts.length===2);
         const p1=exported.entries.filter(e=>e.phase===1);
         const p2=exported.entries.filter(e=>e.phase===2);
         const p3=exported.entries.filter(e=>e.phase===3);
         assert.equal(p1.length,2);
         assert.equal(p2.length,2);
         assert.equal(p3.length,1);
         assert.deepEqual(p1.map(e=>e.name).sort(),sortedExpected);
         assert.deepEqual(p2.map(e=>e.name).sort(),sortedExpected);
         assert(expectedLocal.includes(p3[0].name));
         assert(exported.entries.every(e=>expectedLocal.includes(e.name)&&e.state==='done'&&!e.reason&&typeof e.text==='string'&&e.text.trim().length>0));
         assert.equal(await js(c,"document.getElementById('copySummary').disabled"),Boolean(p3[0].proposalsOnly));
         assert(await js(c,"!document.getElementById('copyAll').disabled&&!document.getElementById('copyOpinions').disabled&&!document.getElementById('copyReviews').disabled"));
         log('local council',{
           status:councilResult.status,
           outcome:councilResult.outcome,
           participants:exported.participants,
           order:exported.order,
           tally:exported.tally,
           phases:exported.entries.map(e=>({phase:e.phase,name:e.name,state:e.state,len:e.text.trim().length,proposalsOnly:Boolean(e.proposalsOnly)}))
         });
         await click(c,'dismiss');
       }
       if(mini){
         assert(normal.isAlwaysOnTop()&&c.isAlwaysOnTop());
         await click(normal,'mini-deluxe');
         await until(()=>deluxe.window?.isFullScreen());
         await until(()=>!c.isAlwaysOnTop());
         await click(deluxe.window,'openCouncil');await pause(350);
         assert.equal(c.isAlwaysOnTop(),false);
         assert.deepEqual(windows().map(w=>w.id),[c.id]);
         assert.equal(await js(c,"document.getElementById('question').value"),question);
         await click(deluxe.window,'mini');
         await until(()=>!deluxe.window);
         assert.equal(normal.isVisible(),false);
         assert.equal(c.isAlwaysOnTop(),false);
         normal.show();
         await until(()=>normal.isVisible()&&c.isAlwaysOnTop());
         log('mini','deluxe-pin-sync',{deluxeClosed:!deluxe.window,normalVisible:normal.isVisible(),normalTop:normal.isAlwaysOnTop(),councilTop:c.isAlwaysOnTop()});
       }
       const councilId=c.id;c.close();await until(()=>!deluxe.councilOpen());
       assert.equal(read().ui.miniMode,mini);
       assert.deepEqual(read().ui.providerOrder,order);
       log(key,'shared window and mode retained',councilId);
     }
     pass=true;log('pass');return;
   }
   if(!deluxe.window){
     await pause(900);await shot(normal,'normal');
     await click(normal,'mini-toggle');await pause(450);
     assert(read().ui.miniMode);await shot(normal,'mini');
     await click(normal,'mini-deluxe');
   }
   await until(()=>deluxe.window);
   let w=deluxe.window;
   w.webContents.on('console-message',(_,level,message,line)=>{if(level>=2)log('renderer issue',line,message.slice(0,68))});
   await until(()=>w.isFullScreen());
   if(process.argv.includes('--quota-order-test')&&process.env.CODEX_USAGE_USER_DATA_DIR){
     const wc=w.webContents;
     const order=()=>js(w,"Array.from(document.querySelectorAll('#providers .provider'),el=>el.id.slice(2))");
     const checkOrder=async expected=>{
       await until(async()=>(await order()).join()===expected.join());
       assert.deepEqual(read().ui.providerOrder,expected);
       assert.equal(await js(w,"document.querySelector('#detail').open"),false);
       log('order',expected);
     };
     const initial=['codex','antigravity','muse','claude','grok'];
     const moved=['grok',...initial.slice(0,-1)];
     await until(async()=>(await order()).length===5);
     await pause(900);
     if(process.argv.includes('--check-restart')){
       await checkOrder(moved);
       await click(w,'normal');await until(()=>!deluxe.window);
       const list=selector=>js(normal,"Array.from(document.querySelectorAll('"+selector+"'),el=>el.dataset.provider)");
       assert.deepEqual(await list('.provider-section'),moved);
       await click(normal,'mini-toggle');await until(()=>read().ui.miniMode);
       await until(async()=>(await list('.mini-gauge')).join()===moved.join());
       log('restart-standard-mini',true);pass=true;return;
     }
     await checkOrder(initial);
     wc.debugger.attach();
     const send=(type,point)=>wc.debugger.sendCommand('Input.dispatchMouseEvent',{
       type,...point,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1
     });
     const point=(id,fraction=.5)=>js(w,"(()=>{const r=document.getElementById('q_"+id+"').getBoundingClientRect();return {x:r.left+r.width/3,y:r.top+r.height*"+fraction+"}})()");
     const start=async(id,dest)=>{
       await send('mousePressed',await point(id));
       await send('mouseMoved',dest);
     };
     const release=async dest=>{await send('mouseReleased',dest);await pause(120)};
     const crop=async name=>{
       wc.invalidate();await wc.capturePage(undefined,{stayHidden:true,stayAwake:true});await pause(400);
       const rect=await js(w,"(()=>{const {x,y,width,height}=document.querySelector('.quota').getBoundingClientRect();return {x,y,width,height}})()");
       for(const key in rect)rect[key]=Math.round(rect[key]*wc.getZoomFactor());
       const img=await wc.capturePage(rect,{stayHidden:true,stayAwake:true});
       fs.writeFileSync(path.join(dir,name+'.png'),img.toPNG());
     };
     await until(()=>js(w,"document.querySelectorAll('#providers .limit').length>=5"),25000);
     await js(w,"document.documentElement.dataset.theme='dark'");
     await crop('before');
     let dest=await point('codex',.15);
     await start('grok',dest);await crop('drag');
     await release(dest);await checkOrder(moved);
     await crop('after');
     dest=await point('claude',.85);
     await start('grok',dest);await release(dest);await checkOrder(initial);
     dest=await point('antigravity',.15);
     await start('claude',dest);await release(dest);
     await checkOrder(['codex','claude','antigravity','muse','grok']);
     dest=await point('muse',.85);
     await start('claude',dest);await release(dest);await checkOrder(initial);
     await start('codex',{x:2,y:2});await release({x:2,y:2});await checkOrder(initial);
     await start('codex',dest);
     await wc.debugger.sendCommand('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
     await release(dest);await checkOrder(initial);assert(w.isFullScreen());
     await js(w,"for(const args of [null,{id:'other',index:0},...[-1,5,1.5,'2',null].map(index=>({id:'codex',index}))])deluxe.action('reorder',args)");
     await pause(120);await checkOrder(initial);
     await js(w,"window.clickTrace=[];for(const t of ['pointerdown','pointermove','pointerup','click'])window.addEventListener(t,e=>clickTrace.push([t,e.target.closest('.provider')?.id,e.clientX,e.clientY,e.target.tagName]),{capture:true,once:true})");
     const p=await point('antigravity');
     await send('mousePressed',p);
     await js(w,"window.dispatchEvent(new StorageEvent('storage',{key:'language'}))");
     await send('mouseMoved',{x:p.x+1,y:p.y+1});await release(p);
     log('click',await js(w,"window.clickTrace"));
     await until(()=>js(w,"document.querySelector('#detail').open"));
     await click(w,'up');await checkOrder(['antigravity','codex','muse','claude','grok']);
     await click(w,'q_antigravity');await click(w,'down');await checkOrder(initial);
     const swipe=async(from,to)=>{
       const touch=(type,...touchPoints)=>wc.debugger.sendCommand('Input.dispatchTouchEvent',{type,touchPoints});
       await touch('touchStart',from);
       await touch('touchMove',{x:from.x,y:(from.y+to.y)/2});
       await touch('touchMove',to);
       await touch('touchEnd');await pause(180);
     };
     const symbol=id=>js(w,"(()=>{const r=document.querySelector('#q_"+id+" .symbol').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
     await js(w,"$('providers').style.maxHeight='160px'");
     const top=await point('codex',.2);
     await swipe({...top,y:top.y+100},top);await checkOrder(initial);
     await until(()=>js(w,"$('providers').scrollTop>0"));
     log('touch-scroll',await js(w,"$('providers').scrollTop"));
     await js(w,"$('providers').style.maxHeight='';$('providers').scrollTop=0");
     await pause(350);
     await swipe(await symbol('grok'),await point('codex',.15));await checkOrder(moved);
     await swipe(await symbol('grok'),await point('claude',.85));await checkOrder(initial);
     log('touch-icon-and-row',true);
     await js(w,"document.documentElement.dataset.theme='light';localStorage.language='en';window.dispatchEvent(new StorageEvent('storage',{key:'language'}))");
     dest=await point('codex',.15);
     await start('grok',dest);await crop('light');
     await release(dest);await checkOrder(moved);
     wc.debugger.detach();
     log('quota-drag-pass');pass=true;return;
   }
   const panel=async(owner,id)=>{
     await click(owner,id)
     await until(()=>settings.window&&!settings.window.webContents.isLoading())
     const child=settings.window
     assert.equal(child.getParentWindow(),owner)
     if(owner.isVisible())await until(()=>child.isVisible())
     await until(()=>js(child,"!!document.querySelector('#menu-check-version')?.textContent"))
     assert.deepEqual(await js(child,"Array.from(document.querySelectorAll('[data-relogin]'),b=>b.dataset.relogin)"),['codex','antigravity','muse','grok'])
     return child
   }
   const dismiss=async(child,id)=>{
     await click(child,id)
     await until(()=>!settings.window)
   }
   if(process.argv.includes('--settings-test')&&process.env.CODEX_USAGE_USER_DATA_DIR){
     for(const folder of ['Desktop','Startup'])fs.mkdirSync(path.join(app.getPath('userData'),folder),{recursive:true})
     const snapshot=view=>[view.id,view.getBounds(),view.isAlwaysOnTop(),view.isFullScreen(),read().ui.miniMode]
     await until(()=>js(w,"!!document.getElementById('settings')?.title"))
     // Exercise the normal UI and refresh callback without launching an OAuth flow.
     let proc
     Object.assign(loginTest.loginManager,createLoginManager({
       ...loginTest.loginOptions,
       resolveCommand:async id=>id==='codex'?{command:'fixture',args:[]}:null,
       spawnProcess:()=>proc=Object.assign(new EventEmitter(),{kill(){}}),
       openExternal:()=>assert.fail('unexpected external navigation')
     }))
     const diag=await js(w,"deluxe.diagnostics('apply',{logging:true,mcp:true})")
     assert(diag.logging&&diag.mcp)
     const endpoint=deluxe.testConnection()
     assert(endpoint)
     for(const mode of ['deluxe','mini','standard']){
       if(mode==='mini'){await click(w,'mini');await until(()=>!deluxe.window&&read().ui.miniMode)}
       if(mode==='standard'){await click(normal,'mini-expand');await until(()=>!read().ui.miniMode)}
       const owner=mode==='deluxe'?w:normal
       await pause(850)
       if(mode==='standard'){await click(normal,'pin');await pause(300)}
       const visibleCheck=process.argv.includes('--settings-visible-test')
       if(visibleCheck){owner.showInactive();await until(()=>owner.isVisible())}
       const initial=snapshot(owner)
       const open=async()=>{
         if(mode==='deluxe')await click(w,'settings')
         return panel(owner,mode==='deluxe'?'accounts':mode==='mini'?'mini-settings':'app-menu')
       }
       for(const action of ['menuCancel','discard','menuApply']){
         const child=await open()
         if(mode==='deluxe'&&action==='menuCancel'){
           const opened=Date.now()
           await until(()=>js(w,"deluxe.diagnostics('status').then(s=>s.logging&&s.mcp&&s.lastWrite>"+opened+")"),20000)
           assert.deepEqual(deluxe.testConnection(),endpoint)
           log('diagnostics-continued',true)
         }
         if(action==='discard'){
           if(mode==='mini'){
             const login=id=>js(child,"document.querySelector('[data-relogin="+id+"]').click()")
             await login('muse')
             await until(()=>js(child,"!document.getElementById('result-muse').hidden"))
             await login('codex')
             await until(()=>read().ui.login.codex?.active&&!read().ui.login.codex.preparing)
             await until(()=>js(child,"document.querySelector('[data-relogin=codex]').textContent.includes('Cancel')"))
             await login('codex')
             await until(()=>!read().ui.login.codex&&!read().refreshing,45000)
             const count=loginTest.successfulReads.codex
             await login('codex')
             await until(()=>read().ui.login.codex?.active&&!read().ui.login.codex.preparing)
             void loginTest.refreshCodex()
             assert(read().refreshing)
             const during=read().startedAt.codex
             proc.emit('exit',0)
             await until(()=>loginTest.successfulReads.codex>count&&read().startedAt.codex>during&&!read().refreshing,60000)
             assert(await js(child,"document.getElementById('result-codex').textContent.includes('Signed in')"))
             assert(read().ui.miniMode)
             log('simulated-login-real-usage-refresh',true)
           }
           const data=read()
           settings.publish({...data,ui:{...data.ui,login:{muse:{active:true,code:'TEST-ONLY'}}}})
           await until(()=>js(child,"document.querySelector('[data-relogin=muse]').nextElementSibling.textContent.includes('TEST-ONLY')"))
           settings.publish(read())
           await until(()=>js(child,"document.querySelector('[data-relogin=muse]').nextElementSibling.hidden"))
           assert(await js(child,"!JSON.stringify(localStorage).includes('TEST-ONLY')"))
         }
         if(visibleCheck){
           assert(child.isVisible())
           log('window-visible',mode,action,child.isVisible(),child.getParentWindow().id)
         }
         const old=await js(child,"document.documentElement.lang")
         await js(child,"document.querySelector('#language').value=document.documentElement.lang==='ja'?'en':'ja'")
         if(action==='menuApply'){
           await js(child,"document.querySelector('#theme').value=document.documentElement.lang==='ja'?'dark':'light'")
           await shot(child,mode+'-settings')
           assert(await js(child,"document.querySelector('.menu-popover').scrollWidth<=innerWidth"))
           await click(child,'menuShortcuts')
           const support=await js(child,"settings.shortcut('startup','status')")
           assert.equal(support,app.isPackaged?'absent':'unsupported')
           await until(()=>js(child,"document.querySelector('[data-location=startup]')?.disabled==="+!app.isPackaged))
           assert.equal(await js(child,"settings.shortcut('startup','refresh')"),'invalid')
           await js(child,"document.getElementById('shortcutDialog').close()")
         }
         await dismiss(child,action)
         await pause(350)
         const lang=await js(owner,"document.documentElement.lang")
         assert.equal(lang,action==='menuApply'?(old==='ja'?'en':'ja'):old)
         if(mode==='standard'&&action==='menuApply'){
           for(let i=0;i<2;i++){await click(normal,'pin');await pause(450)}
         }
         log(mode,action,lang,initial,snapshot(owner))
         assert.deepEqual(snapshot(owner),initial)
         if(mode==='deluxe'){
           assert.equal(deluxe.window,w)
           assert.deepEqual(deluxe.testConnection(),endpoint)
         }
       }
     }
     const oldPanel=await panel(normal,'app-menu')
     deluxe.open()
     await until(()=>deluxe.window?.isFullScreen()&&oldPanel.isDestroyed())
     log('mode-switch-dismissed-settings',true)
     log('pass',app.getVersion());pass=true;return
   }
   if(process.argv.includes('--shortcut-test')&&process.env.CODEX_USAGE_USER_DATA_DIR){
     const root=app.getPath('userData')
     assert.equal(path.resolve(root),path.resolve(process.env.CODEX_USAGE_USER_DATA_DIR))
     for(const name of ['Desktop','Startup'])fs.mkdirSync(path.join(root,name),{recursive:true})
     await until(()=>js(w,"!!document.querySelector('#settings')"))
     await click(w,'settings');await click(w,'shortcutPrefs')
     const btn=loc=>'document.querySelector("[data-location='+loc+']")'
     const waitLink=(view,loc)=>until(()=>js(view,'!'+btn(loc)+'.disabled'))
     const snap=async name=>{await shot(w,name)}
     await waitLink(w,'desktop')
     log('initial',await js(w,'document.getElementById("shortcutDialog").innerText'))
     await js(w,'document.documentElement.dataset.theme="light"')
     await snap('light')
     for(const where of ['desktop','startup']){
       await js(w,btn(where)+'.click()')
       await waitLink(w,where)
       const file=path.join(root,where,'AI Usage.lnk')
       const link=shell.readShortcutLink(file)
       // The portable launcher unpacks Electron into a temporary directory.
       const launcher=process.env.PORTABLE_EXECUTABLE_FILE
       assert.equal(link.target,launcher||process.execPath);assert(!link.args)
       if(launcher)assert.notEqual(link.target,process.execPath)
       assert.equal(link.cwd,path.dirname(link.target))
       log('created',where,link.target)
       await js(w,'document.documentElement.dataset.theme="dark"')
       if(where==='startup')await snap('dark')
       await js(w,btn(where)+'.click()')
       await waitLink(w,where)
       assert(!fs.existsSync(file));log('removed',where)
     }
     await click(w,'normal');await until(()=>!deluxe.window)
     const standard=await panel(normal,'app-menu')
     await click(standard,'menuShortcuts')
     await waitLink(standard,'startup')
     assert.equal(await js(normal,'codexUsage.shortcut("desktop","status")'),'absent')
     assert.equal(await js(normal,'codexUsage.shortcut("startup","refresh")'),'invalid')
     log('standard',await js(standard,'document.getElementById("shortcutDialog").innerText'))
     log('pass');pass=true;return
   }
   if((!app.isPackaged||process.argv.includes('--council-local-test'))&&['ui','live'].includes(process.env.AI_USAGE_COUNCIL_QA)){
     await pause(950)
     const {checkCouncil}=await import('./deluxe-council-check.js')
     await checkCouncil(w,dir,js,until,pause,log)
     pass=true;return
   }
   const inspect=()=>js(w,"({active:state.turns?.jobs?.length,pc:state.pc?.gpu?.name,events:state.calendar?.events.length,models:state.tokens?.models?.length,days:Object.keys(state.tokens?.days||{}).length,providers:document.querySelectorAll('.provider').length,limits:document.querySelectorAll('.limit').length,marks:document.querySelectorAll('.mark').length,months:document.querySelectorAll('.month').length,sync:state.calendar?.at,busy:state.refreshing,stale:state.calendarError})");
   await pause(1500);
   w.webContents.setAudioMuted(true);
   const visible=await js(w,"$('private').getAttribute('aria-pressed')==='false'");log('titles-default',visible);assert(visible);
   await js(w,"$('private').click()");await shot(w,'initial');
   await until(async()=>{const s=await inspect();return s.busy===false&&s.limits>0&&s.sync&&await js(w,'state.system?.rx!=null')},85000);
   assert(await js(w,"document.querySelectorAll('.holiday').length>0"));
   const s=await inspect();log('live',s);
   assert(await js(w,"$('private').getAttribute('aria-pressed')==='true'"));
   assert(await js(w,"$('version').textContent.includes('"+app.getVersion()+"')"));
   await pause(1150);
   const full=await shot(w,'fullscreen');
   assert(w.isFullScreen());assert.equal(s.providers,5);assert.equal(s.months,3);assert(s.events>0&&s.models>0&&s.pc&&s.active!=null);
   assert(await js(w,"document.querySelector('.mark').click();dayEvents(selected).length===document.querySelectorAll('.agendaDay:first-child .event').length"));
   assert(await js(w,"$('private').click();$('events').textContent.includes(dayEvents(selected)[0].title)"));
   await js(w,"$('private').click();$('today').click();$('next').click();$('prev').click();$('today').click()");

   const checkDays=async()=>{
    const result=await js(w,"(()=>{const days=[...document.querySelectorAll('.agendaDay')];return {keys:days.map(e=>e.dataset.date),selected,counts:days.map(e=>e.querySelectorAll('.event').length),expected:days.map(e=>dayEvents(e.dataset.date).length),visible:days.every(e=>e.getBoundingClientRect().height>30&&e.scrollHeight<=e.clientHeight+2),private:$('private').getAttribute('aria-pressed')==='true'}})()")
    assert.deepEqual(result.keys,[result.selected,new Date(Date.parse(result.selected)+86400000).toISOString().slice(0,10)])
    assert.deepEqual(result.counts,result.expected);assert(result.visible);assert(result.private)
    log('agenda-pair',result)
   }
   await checkDays()
   await js(w,"document.querySelector('.day[data-key$=\"-31\"]')?.click()")
   await checkDays();await click(w,'today')
   const change=async (id,value)=>js(w,"{const el=$('"+id+"');el.value='"+value+"';el.dispatchEvent(new Event('change',{bubbles:true}))}")
   const modes=async(win,en=false)=>assert.equal(await js(win,"Array.from([...document.querySelectorAll('.modeBar')].find(x=>x.offsetWidth).children).map(b=>b.textContent).join('/')"),en?'Mini/Standard/Deluxe':'小型/標準/デラックス')
   await modes(w)
   const stats=await js(w,"({read:state.system.read,write:state.system.write,rx:state.system.rx,tx:state.system.tx,disks:state.system.drives.length,p95:state.turns.p95,median:state.turns.median,cpu:$('value2').textContent,gpu:$('value0').textContent})")
   log('measurements',stats)
   assert(stats.disks>=1&&stats.p95>=stats.median&&stats.median>0&&stats.rx>=0&&stats.tx>=0)
   assert(/\.\d\d %$/.test(stats.cpu)&&/\.\d\d %$/.test(stats.gpu))
   await click(w,'pcInfo')
   assert(await js(w,"$('pcDrawer').querySelectorAll('details').length===4"))
   const checkOverview=async name=>{
    const layout=await shot(w,name);assert.deepEqual(layout.overflow,[])
    const sizes=await js(w,"(()=>{const drawer=$('pcDrawer'),targets=[drawer,$('metrics'),...drawer.querySelectorAll('details,details>div,.item')];return {tables:drawer.querySelectorAll('details[open]').length,graphs:[...document.querySelectorAll('.metric canvas')].filter(x=>x.offsetHeight>0).length,overflow:targets.filter(x=>x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2).map(x=>[x.className,x.scrollWidth-x.clientWidth,x.scrollHeight-x.clientHeight]),end:drawer.getBoundingClientRect().bottom<=innerHeight}})()")
    log('all-sensors',name,sizes);assert.equal(sizes.tables,4);assert.equal(sizes.graphs,4);assert(sizes.end);assert.deepEqual(sizes.overflow,[])
   }
   await checkOverview('overview')
   assert(await js(w,"document.querySelectorAll('#engines .engine').length===4&&document.querySelector('#engines').innerText.includes('Strata')"))
   await js(w,"document.querySelector('.system .fold').click()")
   const folded=await shot(w,'folded')
   assert.deepEqual(folded.overflow,[])
   assert(await js(w,"!document.querySelector('.system').offsetWidth&&document.querySelector('.core').getBoundingClientRect().right>innerWidth*.94&&$('panels').innerText.includes('7/8')"))
   await click(w,'panels');await shot(w,'panelMenu')
   await js(w,"document.querySelector('.panelMenu .cancel').click()")
   await until(()=>js(w,"!document.querySelector('.panelMenu')"))
   assert(await js(w,"!document.querySelector('.system').offsetWidth"))
   await click(w,'panels')
   await js(w,"document.querySelectorAll('.panelMenu input')[2].click();document.querySelector('.panelMenu .apply').click()")
   await until(()=>js(w,"!document.querySelector('.panelMenu')"))
   assert(await js(w,"document.querySelector('.system').offsetWidth>0"))
   log('reflow-and-strata',true)
   await js(w,"$('pcDrawer').querySelector('summary').click()")
   await shot(w,'pc');await click(w,'pcInfo')
   await click(w,'settings');await change('language','en');await change('theme','light');await click(w,'close')
   await modes(w);assert(await js(w,"!localStorage.theme"))
   await click(w,'settings');await change('theme','light');await click(w,'applyPrefs')
   assert(await js(w,"document.documentElement.dataset.theme==='light'"))
   await shot(w,'light')
   assert(await js(w,"(()=>{const grid=document.querySelector('main'),a=grid.firstElementChild,b=a.nextElementSibling,dt=new DataTransfer();a.querySelector('h2').dispatchEvent(new DragEvent('dragstart',{dataTransfer:dt}));b.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}));b.querySelector('.fold').click();return b.classList.contains('folded')&&grid.firstElementChild===b&&JSON.parse(localStorage.panelOrder)[0]==='core'})()"))
   await shot(w,'reordered');await click(w,'settings');await click(w,'layoutReset');await change('theme','dark');await click(w,'applyPrefs')
   assert(await js(w,"document.querySelector('main').firstElementChild.classList.contains('quota')&&!document.querySelector('.folded')"))
   log('cancel-theme-board',true)
   const openDiag=async()=>{
    await click(w,'diagPrefs')
    await until(()=>js(w,"!!$('diagSave')&&!$('diagSave').disabled"))
   }
   const saveDiag=async()=>{
    await click(w,'diagSave')
    await until(()=>js(w,"!document.querySelector('.diagnostics')"))
   }
   await click(w,'settings')
   await click(w,'panelPrefs')
   await js(w,"document.querySelectorAll('.panelMenu input')[2].click();document.querySelector('.panelMenu .apply').click()")
   assert(await js(w,"$('panelPrefs').innerText.includes('7/8')&&$('panels').innerText.includes('8/8')"))
   await change('sleepMode','display')
   await click(w,'close')
   assert(await js(w,"deluxe.alarms('sleepMode').then(v=>!v.active&&v.mode==='off')"))
   await click(w,'settings')
   assert(await js(w,"$('panelPrefs').innerText.includes('8/8')"))
   await click(w,'panelPrefs')
   await js(w,"document.querySelectorAll('.panelMenu input')[2].click();document.querySelector('.panelMenu .apply').click()")
   await click(w,'applyPrefs')
   assert(await js(w,"$('panels').innerText.includes('7/8')&&!document.querySelector('.system').offsetWidth"))
   await click(w,'panels')
   await js(w,"document.querySelector('.panelMenu .selectAll').click();document.querySelector('.panelMenu .apply').click()")
   await click(w,'settings')
   log('settings-size',await js(w,"[$('panelPrefs').innerText,$('detail').scrollHeight,$('detail').clientHeight]"))
   await shot(w,'panelSettings')
   assert(await js(w,"$('panelPrefs').innerText.includes('8/8')&&$('detail').scrollHeight<=$('detail').clientHeight+2"))
   log('panel-settings-cancel-apply',true)
   await openDiag()
   assert(await js(w,"!$('logOpt').checked&&!$('mcpOpt').checked&&$('copyConfig').disabled"))
   await click(w,'mcpOpt');await click(w,'diagClose')
   await until(()=>js(w,"!document.querySelector('.diagnostics')"))
   assert(!deluxe.testConnection())
   await openDiag();await click(w,'logOpt');await saveDiag()
   assert(!deluxe.testConnection())
   await openDiag()
   await click(w,'timeline')
   await until(()=>js(w,"!!document.querySelector('.traceView tbody tr td.meter')"))
   await shot(w,'timeline')
   assert(await js(w,"document.querySelector('[data-trace=changes]').click();document.querySelector('.traceView tbody').innerText.includes('記録開始')"))
   await js(w,"document.querySelector('[data-trace=warnings]').click();$('traceClose').click()")
   log('timeline-filters',true)
   await click(w,'copyReport')
   await until(()=>js(w,"$('diagResult').textContent.includes('コピー')"))
   await click(w,'mcpOpt');await saveDiag()
   await until(()=>deluxe.testConnection())
   const {url,headers}=deluxe.testConnection()
   const rpc=async(method,params={},notify=false)=>{
    const r=await fetch(url,{method:'POST',headers:{...headers,'content-type':'application/json',accept:'application/json, text/event-stream'},
      body:JSON.stringify({jsonrpc:'2.0',...(!notify?{id:1}:{}),method,params})})
    assert.equal(r.status,notify?202:200)
    if(!notify)return (await r.json()).result
   }
   assert.equal((await fetch(url)).status,401)
   assert.equal((await fetch(url,{headers:{...headers,Origin:'https://invalid.example'}})).status,403)
   assert.equal((await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'qa',version:'1'}})).serverInfo.version,app.getVersion())
   await rpc('notifications/initialized',{},true)
   assert.equal((await rpc('tools/list')).tools.length,2)
   const metrics=(await rpc('tools/call',{name:'ai_usage_status'})).structuredContent
   assert(metrics.ramMiB>0&&metrics.vramMiB>0&&Array.isArray(metrics.failed))
   const report=(await rpc('tools/call',{name:'ai_usage_history'})).structuredContent
   assert(report.rows.length&&report.rows[0].ramMiB>0)
   await openDiag();await shot(w,'diagnostics')
   assert(await js(w,"!$('copyConfig').disabled&&$('mcpState').textContent.includes('最終アクセス')"))
   await click(w,'logOpt');await saveDiag()
   assert((await rpc('tools/call',{name:'ai_usage_history'})).isError)
   await openDiag();await click(w,'mcpOpt');await saveDiag()
   assert(!deluxe.testConnection())
   await assert.rejects(fetch(url,{headers}))
   log('diagnostics-local-report-mcp-off-on-off',true)
   await click(w,'close')

   await click(w,'runInfo');await shot(w,'runs');await click(w,'close')
   await click(w,'settings');await shot(w,'settings')
   await change('era','japanese');await change('weekday','en');await change('hour12','true')
   await click(w,'applyPrefs')
   assert(await js(w,"$('months').textContent.includes('令和')&&$('months').textContent.includes('Sun')&&/[AP]M/.test($('clock').textContent)"))
   assert(await js(w,"document.querySelector('.holiday').click();!!document.querySelector('.holidayName')"))
   await shot(w,'holiday')
   await click(w,'today')
   await click(w,'settings');await change('language','en');await change('era','gregory');await click(w,'applyPrefs')
   await modes(w,true)
   log('en-visible',await js(w,"document.body.innerText.split('\\n').filter(text=>/[ぁ-龥]/.test(text)).map(text=>text.slice(0,32)).slice(0,15)"))
   await checkDays();await shot(w,'english')
   assert(await js(w,"!/[ぁ-龥]/.test(document.body.innerText)"));
   await click(w,'zone');await change('timeZone','America/New_York');await click(w,'applyPrefs')
   await until(()=>js(w,"state.calendar?.zone==='America/New_York'"),75000)
   await checkDays()
   log('zone',await js(w,"[state.calendar.zone,state.calendar.events.length,$('date').textContent,$('clock').textContent]"))
   await click(w,'settings');await change('timeZone','auto');await change('hour12','false');await change('weekday','ja');await change('language','ja');await click(w,'applyPrefs')
   await until(()=>js(w,"state.calendar?.zone===Intl.DateTimeFormat().resolvedOptions().timeZone"),75000)
   await click(w,'manual')
   assert.equal(await js(w,"document.querySelectorAll('.guideDialog .guidePair').length"),32)
   await shot(w,'manual')
   await js(w,"document.querySelector('.guideDialog').close()")
   await click(w,'alarm')
   await js(w,"$('voicePreview').click()")
   await until(()=>js(w,"!!document.body.dataset.voice"))
   await js(w,"$('voicePreview').click()")
   assert(await js(w,"$('voicePreview').textContent.includes('声を聴く')"))
   assert.deepEqual(await js(w,"deluxe.alarms('sleepMode','alarms')"),{mode:'alarms',active:false,kind:null})
   await click(w,'countdown')
   await js(w,"document.querySelectorAll('.duration input').forEach(e=>e.value=0);document.querySelector('.alarmDialog form').requestSubmit()")
   assert(await js(w,"!!$('audioStatus').textContent"))
   await js(w,"document.querySelectorAll('.duration input')[2].value=4;document.querySelector('.alarmDialog form').requestSubmit()")
   await until(()=>js(w,"!$('nextAlert').hidden&&$('nextAlert').textContent.includes('あと')"))
   assert(await js(w,"deluxe.alarms('sleepMode').then(v=>v.active&&v.kind==='prevent-app-suspension')"))
   await shot(w,'timerRunning')
   await until(()=>alarms.popup,8500)
   await until(()=>js(alarms.popup,"document.body.dataset.signal==='ok'"))
   await click(alarms.popup,'stop');await until(()=>!alarms.popup)
   await js(w,"deluxe.alarms('list').then(rows=>deluxe.alarms('delete',rows[0].id))")
   await js(w,"document.querySelector('.alarmDialog').close()")
   await until(()=>js(w,"$('nextAlert').hidden"))
   assert(await js(w,"deluxe.alarms('sleepMode').then(v=>!v.active)"))
   assert(await js(w,"deluxe.alarms('sleepMode','display').then(v=>v.active&&v.kind==='prevent-display-sleep')"))
   assert(await js(w,"deluxe.alarms('sleepMode','off').then(v=>!v.active)"))
   log('timer-alert-stop',true);log('next-alert-sleep-release-voice',true)
   await click(w,'alarm')
   await until(()=>js(w,"$('voice').dataset.ready==='yes'"),12000)
   const installed=await js(w,"Array.from($('voice').options).map(o=>o.value).filter(id=>id.startsWith('win:'))")
   log('windows-voices',installed.length)
   assert(await js(w,"$('listen').innerText.includes('通知音を聴く')&&!$('listen').hidden"))
   await change('voice','full')
   assert(await js(w,"$('listen').innerText.includes('通知音 → 声')"))
   await change('sequence','voiceFirst')
   assert(await js(w,"$('listen').innerText.includes('声 → 通知音')"))
   await change('sequence','voiceOnly')
   assert(await js(w,"$('listen').hidden&&$('previewHint').innerText.includes('声のみ')"))
   await change('sequence','toneFirst')
   await change('voice','off');await change('tone','off')
   assert(await js(w,"$('listen').hidden&&$('previewHint').innerText.includes('画面のみ')"))
   await change('tone','pulse')
   log('preview-labels',true)
   await js(w,"$('phrase').value='そろそろ休憩しましょう。'")
   const voices=['mini','mid','full',...installed]
   for(const voice of voices){
    assert.equal(await js(w,"document.querySelectorAll('#voice').length"),1)
    await change('voice',voice)
    assert.equal(await js(w,"$('voice').value"),voice)
    await until(()=>js(w,"!$('listen').disabled"))
    await w.webContents.executeJavaScript("delete document.body.dataset.signal;delete document.body.dataset.voice;$('listen').click()",true)
    await until(()=>js(w,"!!document.body.dataset.voice||!!$('audioStatus').textContent"),15000)
    const check=await js(w,"({voice:document.body.dataset.voice,error:$('audioStatus').textContent})")
    log(voice+'-voice',check);assert(Number(check.voice)>3000)
    await until(()=>js(w,"document.body.dataset.signal==='ok'"))
    if(voice===installed[0])await shot(w,'voicePicker')
    const pcm=await js(w,"Array.from(window.qaVoice,v=>Math.round(Math.max(-1,Math.min(1,v))*32767))")
    const samples=Buffer.from(Int16Array.from(pcm).buffer)
    const h=Buffer.from('524946460000000057415645666d74201000000001000100c05d000080bb0000020010006461746100000000','hex')
    h.writeUInt32LE(samples.length+36,4);h.writeUInt32LE(samples.length,40)
    fs.writeFileSync(path.join(dir,voice.replace(':','-')+'.wav'),Buffer.concat([h,samples]))
   }
   assert.equal(await js(w,"deluxe.alarms('list').then(r=>r.length)"),0)
   if(installed.length){
    const expected=await js(w,"$('voice').selectedOptions[0].textContent")
    await js(w,"$('countdown').click();document.querySelectorAll('.duration input').forEach((input,i)=>input.value=i===2?2:0);$('sequence').value='voiceOnly';$('sequence').dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('.alarmDialog form').requestSubmit()")
    await until(()=>js(w,"!!document.querySelector('.alarmRows strong')"))
    assert((await js(w,"document.querySelector('.alarmRows').textContent")).includes(expected))
    await until(()=>alarms.popup,8500)
    await until(()=>js(alarms.popup,"document.body.dataset.signal==='ok'&&!!document.body.dataset.voice"),15000)
    assert.equal(await js(alarms.popup,"deluxe.alarms('ringing').then(r=>r[0].voice)"),installed.at(-1))
    await click(alarms.popup,'stop');await until(()=>!alarms.popup)
    await js(w,"deluxe.alarms('list').then(r=>deluxe.alarms('delete',r[0].id))")
    await js(w,"document.querySelector('.alarmDialog').close()")
    await click(w,'alarm');await change('voice','full')
    log('windows-timer-matched',true)
   }
   await change('tone','echo')
   await js(w,"{const now=new Date(Date.now()+60000);document.querySelector('.alarmDialog input[type=time]').value=[now.getHours(),now.getMinutes()].map(k=>String(k).padStart(2,'0')).join(':');document.querySelector('.alarmDialog form').requestSubmit()}")
   await until(()=>js(w,"!!document.querySelector('.alarmRows strong')"))
   await shot(w,'alarm')
   await js(w,"document.querySelector('.dismiss').click()")
   await until(()=>alarms.popup,70000)
   const popup=alarms.popup
   await until(()=>js(popup,"document.body.dataset.signal==='ok'&&!!document.body.dataset.voice"),12500)
   assert(await js(w,"document.body.classList.contains('ringing')"))
   await shot(popup,'ring');await shot(w,'alert')
   await click(popup,'snooze');await until(()=>!alarms.popup)
   const saved=await js(w,"deluxe.alarms('list').then(rows=>rows[0])")
   assert(saved.snooze>Date.now()&&saved.snooze<=Date.now()+300000)
   if(!process.env.AI_USAGE_QA_SNOOZE)await js(w,"deluxe.alarms('delete','"+saved.id+"')")
   log('snooze-due',new Date(saved.snooze).toISOString())
   log('alarm-scheduled-signal-snooze',true)

   const before=await js(w,"$('tokenCount').title");
   await click(w,'cacheToggle');
   assert(await js(w,"excludeCache&&$('tokenCount').title===number(state.tokens.categories.input+state.tokens.categories.output)"));
   await click(w,'cacheToggle');
   assert.equal(before,await js(w,"$('tokenCount').title"));
   log('cache-filter',true);
   for(const id of ['modelRows','tokenBtn','activity','q_codex','screens']){
     await click(w,id);
     await until(()=>js(w,"$('detail').open"));
     await click(w,'close');
   }
   await js(w,"window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");
   await until(()=>!w.isFullScreen());await pause(500);
   const results=[full];
   for(const [name,width,height] of [['desktop',1980,1080],['large',2560,1440],['small',1380,820],['narrow',660,840]]){
     w.setContentSize(width,height);results.push(await shot(w,name));
     if(width>=1980){await click(w,'pcInfo');await checkOverview(name+'All');await click(w,'pcInfo')}
   }
   await js(w,"$('motion').click()");
   const still=await js(w,"$('field').toDataURL().slice(-9000)");await pause(350);
   assert.equal(still,await js(w,"$('field').toDataURL().slice(-9000)"));
   await click(w,'motion');await pause(400);assert(still!==await js(w,"$('field').toDataURL().slice(-9000)"));
   const first=read().ui.providerOrder[0],second=read().ui.providerOrder[1];
   await click(w,'q_'+second);await click(w,'up');await until(()=>read().ui.providerOrder[0]===second);
   await click(w,'q_'+second);await click(w,'down');await until(()=>read().ui.providerOrder[0]===first);
   await click(w,'normal');await until(()=>!deluxe.window&&!read().ui.miniMode);
   await modes(normal);
   const standard=await shot(normal,'returned');assert.deepEqual(standard.overflow,[]);
   for(const mode of ['alarm','mini-alarm']){
    if(mode==='mini-alarm'){await click(normal,'mini-toggle');await until(()=>read().ui.miniMode)}
    await click(normal,mode)
    await until(()=>js(normal,"document.getElementById('voice')?.dataset.ready==='yes'"),15000)
    const found=await js(normal,"Array.from(document.getElementById('voice').options).filter(o=>o.value.startsWith('win:')).map(o=>o.value)")
    assert.deepEqual(found,installed)
    await normal.webContents.executeJavaScript("(()=>{const v=document.getElementById('voice');v.value=Array.from(v.options).find(o=>o.value.startsWith('win:'))?.value||'full';v.dispatchEvent(new Event('change',{bubbles:true}));delete document.body.dataset.voice;delete document.body.dataset.signal;document.getElementById('voicePreview').click()})()",true)
    await until(()=>js(normal,"!!document.body.dataset.voice&&document.body.dataset.signal==='ok'"),15000)
    await shot(normal,mode+'-preview')
    await js(normal,"document.querySelector('.alarmDialog .dismiss').click()")
    await until(()=>js(normal,"!document.querySelector('.alarmDialog')"))
    log(mode+'-from-toolbar',true)
   }

   await click(normal,'mini-toggle');await until(()=>read().ui.miniMode);
   await modes(normal);
   const mini=await shot(normal,'smallBar');assert.deepEqual(mini.overflow,[]);
   let child=await panel(normal,'mini-settings')
   assert(read().ui.miniMode)
   await js(child,"document.getElementById('language').value='en'")
   await modes(normal);await dismiss(child,'menuCancel')
   assert(read().ui.miniMode)
   await click(normal,'mini-expand');await until(()=>!read().ui.miniMode)
   child=await panel(normal,'app-menu')
   assert(await js(child,"document.getElementById('language').value==='ja'"))
   await js(child,"document.getElementById('language').value='en';document.getElementById('theme').value='auto'")
   await dismiss(child,'menuApply')
   child=await panel(normal,'app-menu')
   assert(await js(child,"document.getElementById('connectionHint').textContent.includes('Antigravity')&&document.documentElement.dataset.theme===(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')"))
   await modes(normal,true);await shot(child,'accountSettings');await dismiss(child,'discard');await shot(normal,'enStandard')
   await click(normal,'mini-toggle');await until(()=>read().ui.miniMode)
   await modes(normal,true);await shot(normal,'enMini')
   await click(normal,'mini-expand');await until(()=>!read().ui.miniMode)
   await click(normal,'deluxe');await until(()=>deluxe.window?.isFullScreen());
   w=deluxe.window;
   await until(async()=>{const v=await inspect();return v.sync>s.sync&&v.busy===false},85000);
   log('resynced',await inspect());await modes(w,true);assert(await js(w,"$('private').getAttribute('aria-pressed')==='true'"));await click(w,'settings');await change('language','ja');await click(w,'applyPrefs');await click(w,'mini');await until(()=>!deluxe.window&&read().ui.miniMode);
   await click(normal,'mini-expand');await until(()=>!read().ui.miniMode);
   for(const r of results.slice(0,3)){
     assert(r.body[1]<=r.height+1&&r.body[0]<=r.width+1);
     assert.deepEqual(r.overflow,[]);
   }
   if(process.env.AI_USAGE_QA_SNOOZE){
     await click(normal,'mini-toggle');await until(()=>read().ui.miniMode)
     await until(()=>alarms.popup,310000)
     const again=alarms.popup
     await until(()=>js(again,"document.body.dataset.signal==='ok'&&!!document.body.dataset.voice"),15000)
     const elapsed=Date.now()-saved.snooze
     assert(elapsed>=0&&elapsed<15000)
     await shot(again,'snoozed');await click(again,'stop')
     await until(()=>!alarms.popup)
     await js(normal,"codexUsage.alarms('delete','"+saved.id+"')")
     assert.equal(await js(normal,"codexUsage.alarms('list').then(rows=>rows.length)"),0)
     await click(normal,'mini-expand');await until(()=>!read().ui.miniMode)
     log('five-minute-notification-stopped',true,elapsed)
   }
   log('pass');pass=true;
 }catch(e){log('error',e.message.slice(0,200),e.stack.split('\n').slice(-3).map(x=>x.slice(-70)))}
 finally{app.exit(pass?0:1)}
}
