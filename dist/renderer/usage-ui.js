const DEFAULT_ORDER=['codex','antigravity','muse','claude'];
const PROVIDER_META={
  codex:{badge:'Codex',short:'C',fallbackTitle:'Codex'},
  antigravity:{badge:'Antigravity',short:'AG',fallbackTitle:'Antigravity'},
  muse:{badge:'Muse',short:'M',fallbackTitle:'Muse'},
  claude:{badge:'Claude',short:'Cl',fallbackTitle:'Claude'}
};

let state={
  data:null,refreshing:true,error:null,pinned:true,
  antigravity:{data:null,refreshing:true,error:null},
  muse:{data:null,refreshing:true,error:null},
  claude:{data:null,refreshing:true,error:null},
  ui:{providerOrder:[...DEFAULT_ORDER],collapsed:{},miniMode:false}
};

const $=selector=>document.querySelector(selector);
const numbers=new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1});
const resetTime=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const updateTime=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'});
const unavailable='Unavailable / 取得不可';

$('#refresh').addEventListener('click',()=>window.codexUsage.refresh());
$('#pin').addEventListener('click',()=>window.codexUsage.pin());
$('#hide').addEventListener('click',()=>window.codexUsage.hide());
$('#mini-toggle').addEventListener('click',()=>window.codexUsage.toggleMiniMode());
$('#mini-expand').addEventListener('click',()=>window.codexUsage.toggleMiniMode());
$('#mini-pin').addEventListener('click',()=>window.codexUsage.pin());
$('#mini-refresh').addEventListener('click',()=>window.codexUsage.refresh());

window.codexUsage.onState(value=>{state=value;render();});
window.codexUsage.ready();
setInterval(renderStatus,1000);

function element(tag,className,text){
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text!=null)node.textContent=text;
  return node;
}

function providerSlice(id){
  if(id==='codex')return{data:state.data,refreshing:state.refreshing,error:state.error};
  return state[id]||{data:null,refreshing:false,error:null};
}

function levelOf(percent){
  if(typeof percent!=='number'||!Number.isFinite(percent))return 'unknown';
  if(percent<=10)return 'danger';
  if(percent<=20)return 'warning';
  return 'ok';
}

function quotaCard(value,pending){
  const card=element('article','quota');
  card.dataset.level=value?levelOf(value.remainingPercent):'unknown';
  card.append(element('h2',null,value?.label||'Usage window / 利用枠'));

  const amount=element('p','amount');
  amount.append(element('span','number',value?numbers.format(value.remainingPercent):pending?'Checking… / 確認中…':unavailable));
  if(value)amount.append(element('span','unit','%'));
  const remaining=value?'Remaining / 残り':pending?'Fetching usage / 取得中':'No usage data / 残量データなし';
  card.append(amount,element('p','remaining',remaining));

  const track=element('div','track'),fill=element('div','fill');
  fill.style.width=value?`${value.remainingPercent}%`:'0%';
  track.append(fill);
  card.append(track);

  const reset=element('p','reset');
  if(value?.resetsAt){
    const date=new Date(value.resetsAt*1000);
    reset.textContent=date.getTime()<=Date.now()
      ? 'Reset passed, awaiting refresh / リセット時刻経過、更新待ち'
      : `Reset / リセット ${resetTime.format(date)}`;
  }else reset.textContent='Reset time unavailable / リセット時刻は取得不可';
  card.append(reset);
  return card;
}

function renderBuckets(container,data,refreshing,fallbackBucket,alwaysShowTitle=false){
  container.replaceChildren();
  if(data?.status==='unavailable'){
    container.append(element('p','notice-box',data.message||unavailable));
    return;
  }
  const items=data?.buckets?.length?data.buckets:[fallbackBucket];
  const pending=!data&&refreshing;
  for(const bucket of items){
    const section=element('section','bucket');
    if(alwaysShowTitle||items.length>1)section.append(element('h2','bucket-title',bucket.title));
    const grid=element('div','quota-grid');
    const windows=[bucket.primary,bucket.secondary].filter(Boolean);
    if(windows.length===0)grid.append(quotaCard(null,pending));
    else for(const value of windows)grid.append(quotaCard(value,pending));
    grid.classList.toggle('single',windows.length<2);
    section.append(grid);
    if(data&&windows.length<2){
      section.append(element('p','availability','Other usage windows are unavailable. / その他の利用枠の情報は提供されていません。'));
    }
    container.append(section);
  }
}

function buildCreditCard(slice){
  const card=element('section','credit-card');
  card.setAttribute('aria-labelledby','credit-heading');
  const h2=element('h2',null,'Credit balance / クレジット残高');
  h2.id='credit-heading';

  const value=element('p','credit-value');
  value.id='credits';
  const note=element('p','credit-note');
  note.id='credit-note';
  const credit=slice.data?.credits;
  value.classList.toggle('unknown',credit?.kind!=='balance');
  if(credit?.kind==='balance'){
    const [whole,fraction]=credit.balance.split('.');
    value.textContent=whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction?'.'+fraction.slice(0,2):'');
    value.title=credit.balance;
    note.textContent=fraction?.length>2?'Hover for the full balance. / 数値にマウスを重ねると全桁を表示します。':'Credits / クレジット';
  }else if(credit?.kind==='unlimited'){
    value.textContent='Unlimited / 上限なし';
    note.textContent='Codex reports unlimited credits. / Codexから上限なしの情報が返されています。';
  }else{
    value.textContent=!slice.data&&slice.refreshing?'Loading… / 取得中…':unavailable;
    note.textContent=slice.data?'Codex did not return a balance. / Codexからクレジット残高が返されていません。'
      :slice.refreshing?'Checking balance / 確認中':'No balance fetched yet. / まだ取得できていません。';
  }
  card.append(h2,value,note);
  return card;
}

function buildCollapsedSummary(slice){
  const wrap=element('span','collapsed-summary');
  const first=slice.data?.buckets?.[0];
  const windows=[first?.primary,first?.secondary].filter(Boolean);
  if(windows.length>0){
    for(const w of windows){
      const chip=element('span',`chip-val ${levelOf(w.remainingPercent)}`,`${numbers.format(w.remainingPercent)}%`);
      wrap.append(chip);
    }
  }else if(slice.refreshing){
    wrap.append(element('span','chip-val muted','…'));
  }else{
    wrap.append(element('span','chip-val muted','--'));
  }
  return wrap;
}

function formatSliceStatus(id,slice){
  if(slice.refreshing)return 'Checking… / 確認中…';
  if(slice.data?.status==='unavailable')return 'Not subscribed / 未契約';
  if(!slice.data)return slice.error?'Unavailable / 取得不可':'';
  const date=new Date(slice.data.updatedAt);
  const maxAge=id==='codex'?600000:1200000;
  const stale=slice.error||Date.now()-date.getTime()>maxAge;
  return `${stale?'Last values / 前回の値':'Updated / 取得済み'} · ${updateTime.format(date)}`;
}

function renderProviderSection(id,index,total){
  const meta=PROVIDER_META[id];
  const slice=providerSlice(id);
  const collapsed=Boolean(state.ui?.collapsed?.[id]);

  const section=element('section',`provider-section${collapsed?' collapsed':''}`);
  section.dataset.provider=id;

  const header=element('div','provider-header');
  const left=element('div','provider-header-left');

  const toggle=element('button','collapse-btn');
  toggle.type='button';
  toggle.setAttribute('aria-expanded',String(!collapsed));
  toggle.title=collapsed?'Expand / 展開':'Collapse / 折りたたみ';
  toggle.addEventListener('click',()=>window.codexUsage.toggleCollapse(id));
  toggle.append(
    element('span','chevron',collapsed?'▸':'▾'),
    element('span',`provider-badge ${id}`,meta.badge)
  );
  left.append(toggle);

  if(slice.data?.plan){
    const planText=String(slice.data.plan).replace(/^./,x=>x.toUpperCase());
    const planEl=element('span','provider-meta',planText);
    if(id==='codex')planEl.id='plan';
    left.append(planEl);
  }
  if(collapsed){
    left.append(buildCollapsedSummary(slice));
  }else{
    const st=element('span','provider-meta',formatSliceStatus(id,slice));
    st.dataset.providerStatus=id;
    left.append(st);
  }

  const controls=element('div','provider-controls');
  const upBtn=element('button','order-btn','↑');
  upBtn.type='button';
  upBtn.disabled=index===0;
  upBtn.title='Move up / 上へ移動';
  upBtn.setAttribute('aria-label',`Move ${meta.badge} up`);
  upBtn.addEventListener('click',()=>window.codexUsage.moveProvider(id,'up'));

  const downBtn=element('button','order-btn','↓');
  downBtn.type='button';
  downBtn.disabled=index===total-1;
  downBtn.title='Move down / 下へ移動';
  downBtn.setAttribute('aria-label',`Move ${meta.badge} down`);
  downBtn.addEventListener('click',()=>window.codexUsage.moveProvider(id,'down'));

  controls.append(upBtn,downBtn);
  header.append(left,controls);
  section.append(header);

  const body=element('div','provider-body');
  const bucketsEl=element('section','provider-buckets');
  bucketsEl.id=id==='codex'?'buckets':`${id}-buckets`;
  renderBuckets(bucketsEl,slice.data,slice.refreshing,{id,title:meta.fallbackTitle,primary:null,secondary:null},id==='antigravity'&&Boolean(slice.data));
  body.append(bucketsEl);

  if(id==='codex'){
    body.append(buildCreditCard(slice));
  }

  const errEl=element('p','error');
  errEl.id=id==='codex'?'error':`${id}-error`;
  errEl.setAttribute('role','status');
  errEl.hidden=!slice.error;
  if(slice.error){
    const nextStep=slice.data?'Showing the last values. / 前回取得した値を表示しています。':'Use Sign in or Refresh below. / 下の「ログイン」または「更新」をお試しください。';
    errEl.textContent=`${slice.error}\n${nextStep}`;
  }
  body.append(errEl);

  const loginState=state.ui?.login?.[id];
  const needsSignIn=Boolean(slice.error||slice.data?.status==='unavailable'||loginState?.active);
  if(needsSignIn){
    const actionRow=element('div','provider-actions');
    if(loginState?.active){
      const msg=loginState.code
        ? `Approve in browser · Code: ${loginState.code} / ブラウザーで承認（コード: ${loginState.code}）`
        : loginState.preparing
          ? 'Preparing sign-in… / ログイン画面を準備中…'
          : 'Opening browser for sign-in… / ブラウザーでログイン画面を開いています…';
      actionRow.append(element('span','login-status',msg));
      const cancelBtn=element('button','cancel-btn','Cancel / 中止');
      cancelBtn.type='button';
      cancelBtn.addEventListener('click',()=>window.codexUsage.cancelLogin(id));
      actionRow.append(cancelBtn);
    }else if(slice.data?.status==='unavailable'){
      const switchBtn=element('button','cancel-btn',`Switch ${meta.badge} account / アカウント切替`);
      switchBtn.type='button';
      switchBtn.addEventListener('click',()=>window.codexUsage.login(id));
      actionRow.append(switchBtn);
    }else{
      const loginBtn=element('button','login-btn',`Sign in to ${meta.badge} / ${meta.badge}にログイン`);
      loginBtn.type='button';
      loginBtn.addEventListener('click',()=>window.codexUsage.login(id));
      actionRow.append(loginBtn);
    }
    body.append(actionRow);
  }
  section.append(body);
  return section;
}

function buildMiniRing(shortLabel,pct){
  const svgNs='http://www.w3.org/2000/svg';
  const wrap=element('div','mini-ring-wrap');
  const svg=document.createElementNS(svgNs,'svg');
  svg.setAttribute('viewBox','0 0 36 36');
  svg.setAttribute('class','mini-ring');
  svg.setAttribute('aria-hidden','true');

  const r=14.2;
  const c=2*Math.PI*r;
  const clamped=typeof pct==='number'&&Number.isFinite(pct)?Math.max(0,Math.min(100,pct)):0;

  const bg=document.createElementNS(svgNs,'circle');
  bg.setAttribute('cx','18');
  bg.setAttribute('cy','18');
  bg.setAttribute('r',String(r));
  bg.setAttribute('class','mini-ring-bg');

  const arc=document.createElementNS(svgNs,'circle');
  arc.setAttribute('cx','18');
  arc.setAttribute('cy','18');
  arc.setAttribute('r',String(r));
  arc.setAttribute('class','mini-ring-arc');
  arc.setAttribute('stroke-dasharray',c.toFixed(2));
  arc.setAttribute('stroke-dashoffset',(c*(1-clamped/100)).toFixed(2));

  svg.append(bg,arc);
  wrap.append(svg,element('span','mini-ring-badge',shortLabel));
  return wrap;
}

function renderMiniBar(order){
  const mini=Boolean(state.ui?.miniMode);
  document.body.classList.toggle('mini-mode',mini);
  const bar=$('#mini-bar');
  bar.hidden=!mini;
  const chips=$('#mini-chips');
  chips.replaceChildren();
  const collapsed=state.ui?.collapsed||{};
  const activeIds=order.filter(id=>!collapsed[id]);
  const displayIds=activeIds.length>0?activeIds:order;

  for(const id of displayIds){
    const meta=PROVIDER_META[id];
    const slice=providerSlice(id);
    const first=slice.data?.buckets?.[0];
    const primaryPct=typeof first?.primary?.remainingPercent==='number'?first.primary.remainingPercent:null;
    const secondaryPct=typeof first?.secondary?.remainingPercent==='number'?first.secondary.remainingPercent:null;
    const pct=primaryPct!==null?primaryPct:secondaryPct;

    const tile=element('div','mini-gauge');
    tile.dataset.provider=id;
    tile.dataset.level=pct!==null?levelOf(pct):'unknown';
    const detailParts=[];
    if(primaryPct!==null)detailParts.push(`${first.primary.label}: ${numbers.format(primaryPct)}%`);
    if(secondaryPct!==null)detailParts.push(`${first.secondary.label}: ${numbers.format(secondaryPct)}%`);
    tile.title=detailParts.length?`${meta.badge}\n${detailParts.join('\n')}`:`${meta.badge}: ${unavailable}`;

    const info=element('div','mini-gauge-info');
    info.append(element('span','mini-gauge-pct',pct!==null?`${Math.round(pct)}%`:slice.refreshing?'…':'--'));

    const bars=element('div','mini-bars');
    const bar1=element('div','mini-bar-track');
    const fill1=element('div','mini-bar-fill');
    fill1.style.width=pct!==null?`${Math.max(0,Math.min(100,pct))}%`:'0%';
    bar1.append(fill1);
    bars.append(bar1);
    if(primaryPct!==null&&secondaryPct!==null){
      const bar2=element('div','mini-bar-track');
      const fill2=element('div','mini-bar-fill secondary');
      fill2.style.width=`${Math.max(0,Math.min(100,secondaryPct))}%`;
      bar2.append(fill2);
      bars.append(bar2);
    }
    info.append(bars);

    tile.append(buildMiniRing(meta.short,pct),info);
    tile.addEventListener('click',()=>window.codexUsage.toggleMiniMode());
    chips.append(tile);
  }
  $('#mini-pin').setAttribute('aria-pressed',String(state.pinned));
}

function scheduleFitHeight(){
  if(state.ui?.miniMode||typeof window.codexUsage?.fitHeight!=='function')return;
  requestAnimationFrame(()=>{
    if(state.ui?.miniMode)return;
    const header=$('#full-header'),main=$('#full-main'),list=$('#providers-list'),footer=$('#full-footer');
    if(!header||!main||!list||!footer)return;
    const style=getComputedStyle(main);
    const pad=(parseFloat(style.paddingTop)||0)+(parseFloat(style.paddingBottom)||0);
    const ideal=Math.ceil(header.offsetHeight+list.scrollHeight+pad+footer.offsetHeight+4);
    if(ideal>=200)window.codexUsage.fitHeight(ideal);
  });
}

function render(){
  const order=Array.isArray(state.ui?.providerOrder)&&state.ui.providerOrder.length
    ? state.ui.providerOrder : DEFAULT_ORDER;
  const list=$('#providers-list');
  list.replaceChildren();
  order.forEach((id,index)=>{
    if(PROVIDER_META[id])list.append(renderProviderSection(id,index,order.length));
  });

  renderMiniBar(order);
  $('#pin').setAttribute('aria-pressed',String(state.pinned));
  const busy=Boolean(state.refreshing||state.antigravity?.refreshing||state.muse?.refreshing||state.claude?.refreshing);
  $('#refresh').disabled=busy;
  $('#mini-refresh').disabled=busy;
  $('#refresh').textContent=busy?'Refreshing… / 更新中…':'Refresh / 更新';
  renderStatus();
  scheduleFitHeight();
}

function renderStatus(){
  const status=$('#status');
  if(state.refreshing){status.textContent='Checking usage… / 残量を確認しています…';}
  else if(!state.data){status.textContent='No data yet / まだ取得できていません';}
  else{
    const date=new Date(state.data.updatedAt);
    const stale=state.error||Date.now()-date.getTime()>600000;
    status.textContent=`${stale?'Last values / 前回の値':'Updated / 取得済み'} · ${updateTime.format(date)}`;
  }
  for(const id of ['codex','antigravity','muse','claude']){
    const el=document.querySelector(`[data-provider-status="${id}"]`);
    if(el)el.textContent=formatSliceStatus(id,providerSlice(id));
  }
}
render();
