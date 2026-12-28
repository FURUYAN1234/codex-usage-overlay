const DEFAULT_ORDER=['codex','antigravity','muse','claude','grok'];
const PROVIDER_META={
  codex:{badge:'Codex',name:'Codex',fallbackTitle:'Codex'},
  antigravity:{badge:'Antigravity',name:'Antigravity',fallbackTitle:'Antigravity'},
  muse:{badge:'Muse',name:'Muse Code',fallbackTitle:'Muse'},
  grok:{badge:'Grok Build',name:'Grok Build',fallbackTitle:'Grok Build'},
  claude:{badge:'Claude',name:'Claude Code',fallbackTitle:'Claude'}
};

let state={
  data:null,refreshing:true,error:null,pinned:true,
  antigravity:{data:null,refreshing:true,error:null},
  muse:{data:null,refreshing:true,error:null},
  grok:{data:null,refreshing:true,error:null},
  claude:{data:null,refreshing:true,error:null},
  ui:{providerOrder:[...DEFAULT_ORDER],collapsed:{},miniMode:false}
};

const $=selector=>document.querySelector(selector);
const numbers=new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1});
const resetTime=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const updateTime=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'});
const unavailable='Unavailable / 取得不可';

// Disable briefly for click acknowledgement only. Each provider owns its pending read.
function requestRefresh(){
  const normal=$('#refresh'),mini=$('#mini-refresh');
  normal.disabled=mini.disabled=true;
  normal.textContent='Requested / 更新受付';
  setTimeout(()=>{
    normal.disabled=mini.disabled=false;
    normal.textContent='Refresh / 更新';
  },1200);
  window.codexUsage.refresh();
}
$('#refresh').addEventListener('click',requestRefresh);
$('#manual')?.addEventListener('click',()=>window.codexUsage.openManual());
$('#pin').addEventListener('click',()=>window.codexUsage.pin());
$('#minimize')?.addEventListener('click',()=>{closeAppMenu();window.codexUsage.minimize();});
$('#maximize')?.addEventListener('click',()=>{closeAppMenu();window.codexUsage.maximize();});
$('#hide').addEventListener('click',()=>{closeAppMenu();window.codexUsage.hide();});
$('#mini-toggle').addEventListener('click',()=>{closeAppMenu();window.codexUsage.toggleMiniMode();});
$('#mini-expand').addEventListener('click',()=>window.codexUsage.toggleMiniMode());
$('#mini-pin').addEventListener('click',()=>window.codexUsage.pin());
$('#mini-refresh').addEventListener('click',requestRefresh);

function closeAppMenu(){
  const pop=$('#app-menu-popover'),btn=$('#app-menu');
  if(pop)pop.hidden=true;
  if(btn)btn.setAttribute('aria-expanded','false');
}

function toggleAppMenu(event){
  event?.stopPropagation();
  const pop=$('#app-menu-popover'),btn=$('#app-menu');
  if(!pop||!btn)return;
  const open=pop.hidden;
  pop.hidden=!open;
  btn.setAttribute('aria-expanded',String(open));
}

$('#app-menu')?.addEventListener('click',toggleAppMenu);
document.addEventListener('click',event=>{
  const pop=$('#app-menu-popover'),btn=$('#app-menu');
  if(!pop||pop.hidden)return;
  if(!pop.contains(event.target)&&event.target!==btn)closeAppMenu();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeAppMenu();});
document.querySelectorAll('[data-relogin]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const id=btn.dataset.relogin;
    closeAppMenu();
    if(id)window.codexUsage.login(id);
  });
});
$('#menu-claude-toggle')?.addEventListener('click',()=>{
  const managed=Boolean(state.claude?.data?.integration?.managed);
  closeAppMenu();
  if(managed)window.codexUsage.removeClaudeStatusLine();
  else window.codexUsage.setupClaudeStatusLine();
});
$('#menu-check-version')?.addEventListener('click',()=>window.codexUsage.checkVersion());
$('#menu-auto-install')?.addEventListener('click',()=>window.codexUsage.toggleAutoInstall());
$('#menu-quit')?.addEventListener('click',()=>{closeAppMenu();window.codexUsage.quit();});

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

function buildClaudeGuide(data){
  const box=element('div','claude-guide');
  const status=data?.status;
  const cli=data?.integration?.cli;
  const cliOk=cli?.status==='supported';
  const configured=status==='waiting'||data?.integration?.managed;

  box.append(element('p','claude-guide-lead',
    '前提: Claude 有料プラン（Pro/Max/Ultra）＋ターミナル版 Claude Code CLI（v2.1.80+）。規約準拠のため本アプリから認証情報参照やブラウザー認証は行いません（デスクトップ版の通常チャット単体は対象外）。 / Requires Claude paid plan + terminal Claude Code CLI (v2.1.80+). No credentials read or browser login here.'
  ));

  const list=element('ol','claude-steps');
  const addStep=(num,done,active,text)=>{
    const li=element('li',`claude-step${done?' done':active?' active':''}`);
    li.append(element('span','claude-step-num',done?'✓':String(num)),element('span',null,text));
    list.append(li);
  };

  if(status==='setup_custom'){
    addStep(1,true,false,'既存の statusLine 設定を保護しています / Existing custom statusLine preserved');
    addStep(2,false,true,'既存スクリプトから rate_limits JSON をローカル保存（下のボタンでコード／保存先をコピー） / Save rate_limits JSON from your script');
    addStep(3,false,false,'Claude Code CLI（有料プランでログイン済み・v2.1.80+）で1回送信すると自動反映 / Send 1 turn in signed-in Claude Code CLI');
  }else{
    const step1Done=configured&&cliOk;
    addStep(
      1,
      step1Done,
      !step1Done,
      cliOk
        ? '下の「連携を設定」を押して公式 statusLine を有効化 / Click Enable statusLine below'
        : '下の「CLIを自動更新して再起動」を押して Claude Code CLI を v2.1.80+ へ更新＆連携設定 / Click Auto-update Claude CLI & Restart below'
    );
    addStep(
      2,
      false,
      step1Done,
      '「ターミナルで Claude Code を起動」を押す（未ログインの場合は、開いた Claude Code 側の案内に従って有料プランでログイン） / Click Open Claude Code (sign in to your Claude paid plan inside Claude Code if prompted)'
    );
    addStep(
      3,
      false,
      step1Done,
      '初回のみ「↓キー → Enter（Yes, I trust this folder）」を選び、「hi」等と一言送信 → 返答が出た瞬間に 5時間枠・週間枠％が自動反映！ / Choose "Yes, I trust this folder" (first time), send "hi" -> quotas appear automatically!'
    );
  }
  box.append(list);

  if(cli?.status==='outdated'){
    box.append(element('p','claude-step-warn',
      `⚠ 現在の CLI は v${cli.version} のため残量データ未対応です（v2.1.80 以上が必要）。下のボタンで自動更新できます。 / Detected CLI v${cli.version} (needs v2.1.80+).`
    ));
  }else if(cli?.status==='missing'){
    box.append(element('p','claude-step-warn',
      '⚠ ターミナル版 claude CLI が見つかりません（v2.1.80 以上が必要）。下のボタンで自動導入できます。 / Terminal claude CLI not found (needs v2.1.80+).'
    ));
  }
  return box;
}

function bucketWindows(bucket){
  return [bucket.primary,bucket.secondary].filter(Boolean);
}

function renderBuckets(container,data,refreshing,fallbackBucket,alwaysShowTitle=false){
  container.replaceChildren();
  if(['setup_required','setup_custom','waiting'].includes(data?.status)){
    container.append(buildClaudeGuide(data));
    return;
  }
  if(['unavailable','missing','signed-out','unknown','pending'].includes(data?.status)){
    container.append(element('p','notice-box',data.message||unavailable));
    return;
  }
  const items=data?.buckets?.length?data.buckets:[fallbackBucket];
  const pending=!data&&refreshing;
  for(const bucket of items){
    const section=element('section','bucket');
    if(alwaysShowTitle||items.length>1)section.append(element('h2','bucket-title',bucket.title));
    const grid=element('div','quota-grid');
    const windows=bucketWindows(bucket);
    if(windows.length===0)grid.append(quotaCard(null,pending));
    else for(const value of windows)grid.append(quotaCard(value,pending));
    grid.classList.toggle('single',windows.length<2);
    section.append(grid);
    if(data&&windows.length<2&&fallbackBucket.id!=='grok'){
      section.append(element('p','availability','Other usage windows are unavailable. / その他の利用枠の情報は提供されていません。'));
    }
    container.append(section);
  }
}

function formatBalance(balance){
  const [whole,fraction]=balance.split('.');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(fraction?'.'+fraction.slice(0,2):'');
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
    value.textContent=formatBalance(credit.balance);
    value.title=credit.balance;
    note.textContent=credit.balance.split('.')[1]?.length>2?'Hover for the full balance. / 数値にマウスを重ねると全桁を表示します。':'Credits / クレジット';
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
  if(slice.refreshing){
    const age=Math.max(0,Math.floor((Date.now()-(state.startedAt?.[id]||Date.now()))/1000));
    const previous=slice.data?.updatedAt&&slice.data?.buckets?.length?' · 前回 '+updateTime.format(new Date(slice.data.updatedAt)):'';
    if(id==='grok'&&slice.stage==='service-starting')return 'サービス起動待ち '+age+'秒'+previous;
    return (age<5?'Checking / 確認中':'取得中 '+age+'秒')+previous;
  }
  if(id==='grok'&&slice.data?.status!=='ok')return ({'signed-out':'Sign in / 未ログイン',missing:'Not installed / 未導入'})[slice.data?.status]||'Unavailable / 取得不可';
  if(id==='muse'&&slice.data?.status==='pending')return 'Awaiting usage / 反映待ち';
  if(slice.data?.status==='unavailable')return 'Not subscribed / 未契約';
  if(slice.data?.status==='setup_required')return 'Setup required / 要連携設定';
  if(slice.data?.status==='setup_custom')return 'Custom statusLine / 既存設定保護';
  if(slice.data?.status==='waiting')return 'Waiting for Claude Code / 稼働待ち';
  if(!slice.data)return slice.error?'Unavailable / 取得不可':'';
  const date=new Date(slice.data.updatedAt);
  if(id==='claude'){
    const fresh=Date.now()-date.getTime()<=1800000&&state.recovery?.claude!=='claude';
    const stamp=(date.toDateString()===new Date().toDateString()?'':(date.getMonth()+1)+'/'+date.getDate()+' ')+updateTime.format(date);
    return (fresh?'statusLine':'Last session / 前回')+' · '+stamp;
  }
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
  const kind=state.recovery?.[id];
  if(kind&&kind!=='login'){
    const row=element('div','provider-actions');
    const retry=element('button','login-btn','残量を復旧 / Recover usage');
    retry.id='recover-'+id;
    retry.type='button';
    const usesQuota=kind==='muse'||kind==='claude';
    retry.disabled=Boolean(slice.refreshing||state.activeRecovery||(usesQuota&&slice.recoveryMessage));
    retry.addEventListener('click',()=>{
      retry.disabled=true;
      window.codexUsage.recover(id);
    });
    const hint=usesQuota?'確認後に1回だけ利用枠を使用 / Uses quota after confirmation'
      :kind==='setup'?'連携設定を再確認 / Recheck statusLine'
      :'このサービスだけ再照会 / Retry this service';
    const note=element('span','login-status',slice.recoveryMessage||hint);
    note.setAttribute('role','status');
    row.append(retry,note);
    body.append(row);
  }

  if(id==='codex'){
    body.append(buildCreditCard(slice));
  }

  const errEl=element('p','error');
  errEl.id=id==='codex'?'error':`${id}-error`;
  errEl.setAttribute('role','status');
  errEl.hidden=!slice.error||slice.refreshing;
  if(slice.error){
    const nextStep=id==='grok'||(id==='muse'&&!slice.data)?'':slice.data
      ?'Showing the last values. / 前回取得した値を表示しています。'
      :id==='claude'
        ?'Check Claude Code statusLine settings or click Refresh. / Claude Code の statusLine 設定を確認するか「更新」をお試しください。'
        :id==='antigravity'
          ?'Sign in to Antigravity to auto-refresh (or click Refresh). / Antigravityにサインインすると自動で更新されます（すぐ反映したい場合は「更新」）。'
          :'Use Sign in (auto-refreshes after sign-in) or Refresh below. / 下の「ログイン」（完了後に自動更新）または「更新」をお試しください。';
    errEl.textContent=`${slice.error}\n${nextStep}`;
  }
  body.append(errEl);

  if(id==='claude'){
    const claudeStatus=slice.data?.status;
    const cliStatus=slice.data?.integration?.cli?.status;
    const updState=state.ui?.claudeUpdate;
    const actionRow=element('div','provider-actions');
    const flashCopied=(btn,origText)=>{
      btn.textContent='Copied / コピー済み';
      setTimeout(()=>{btn.textContent=origText;},1600);
    };
    if(updState?.active){
      const msg=updState.phase==='restarting'
        ? `Updated to v${updState.version||''} — restarting… / v${updState.version||''} へ更新完了・再起動して反映中…`
        : 'Updating Claude Code CLI… (may take ~30s) / Claude Code CLI を自動更新中…（数十秒かかる場合があります）';
      actionRow.append(element('span','login-status',msg));
      if(updState.phase!=='restarting'){
        const cancelBtn=element('button','cancel-btn','Cancel / 中止');
        cancelBtn.type='button';
        cancelBtn.addEventListener('click',()=>window.codexUsage.cancelClaudeUpdate());
        actionRow.append(cancelBtn);
      }
      body.append(actionRow);
    }else if(claudeStatus==='setup_required'){
      if(cliStatus==='outdated'||cliStatus==='missing'){
        const updBtn=element('button','login-btn','Auto-update Claude CLI & Restart / CLIを自動更新して再起動');
        updBtn.type='button';
        updBtn.addEventListener('click',()=>window.codexUsage.updateClaudeCli());
        actionRow.append(updBtn);
      }else{
        const setupBtn=element('button','login-btn','Enable Claude statusLine / 連携を設定');
        setupBtn.type='button';
        setupBtn.addEventListener('click',()=>window.codexUsage.setupClaudeStatusLine());
        actionRow.append(setupBtn);
      }
      const copyText='Copy settings / 手動設定をコピー';
      const copyBtn=element('button','cancel-btn',copyText);
      copyBtn.type='button';
      copyBtn.addEventListener('click',async()=>{
        if(await window.codexUsage.copyClaudeConfig('settings'))flashCopied(copyBtn,copyText);
      });
      actionRow.append(copyBtn);
      body.append(actionRow);
    }else if(claudeStatus==='setup_custom'){
      if(cliStatus==='outdated'||cliStatus==='missing'){
        const updBtn=element('button','login-btn','Auto-update Claude CLI & Restart / CLIを自動更新して再起動');
        updBtn.type='button';
        updBtn.addEventListener('click',()=>window.codexUsage.updateClaudeCli());
        actionRow.append(updBtn);
      }
      const copyCodeText='Copy snippet / 連携コードをコピー';
      const copyCodeBtn=element('button','cancel-btn',copyCodeText);
      copyCodeBtn.type='button';
      copyCodeBtn.addEventListener('click',async()=>{
        if(await window.codexUsage.copyClaudeConfig('custom'))flashCopied(copyCodeBtn,copyCodeText);
      });
      const copyPathText='Copy cache path / 保存先をコピー';
      const copyPathBtn=element('button','cancel-btn',copyPathText);
      copyPathBtn.type='button';
      copyPathBtn.addEventListener('click',async()=>{
        if(await window.codexUsage.copyClaudeConfig('cachePath'))flashCopied(copyPathBtn,copyPathText);
      });
      actionRow.append(copyCodeBtn,copyPathBtn);
      body.append(actionRow);
    }else if(claudeStatus==='waiting'||(claudeStatus==='ready'&&slice.recoveryMessage&&!state.activeRecovery&&kind)){
      if(cliStatus==='outdated'||cliStatus==='missing'){
        const updBtn=element('button','login-btn','Auto-update Claude CLI & Restart / CLIを自動更新して再起動');
        updBtn.type='button';
        updBtn.addEventListener('click',()=>window.codexUsage.updateClaudeCli());
        actionRow.append(updBtn);
      }else{
        const openBtn=element('button','login-btn','Open Claude Code / ターミナルで Claude Code を起動');
        openBtn.type='button';
        openBtn.addEventListener('click',()=>window.codexUsage.openClaudeTerminal());
        actionRow.append(openBtn);
      }
      const removeBtn=element('button','cancel-btn','Disable statusLine / 連携を解除');
      removeBtn.type='button';
      removeBtn.addEventListener('click',()=>window.codexUsage.removeClaudeStatusLine());
      actionRow.append(removeBtn);
      body.append(actionRow);
    }
  }else{
    const loginState=state.ui?.login?.[id];
    const needsSignIn=id==='muse'
      ?Boolean(loginState?.active||(!slice.refreshing&&state.signInNeeded?.muse))
      :id==='grok'
      ?Boolean(loginState?.active||slice.data?.status==='signed-out')
      :Boolean(loginState?.active||(!slice.refreshing&&(slice.data?.status==='unavailable'||(slice.error&&state.signInNeeded?.[id]))));
    if(needsSignIn){
      const actionRow=element('div','provider-actions');
      if(loginState?.active){
        const msg=loginState.code
          ? `Approve in browser · Code: ${loginState.code} (auto-refreshes when done) / ブラウザーで承認（コード: ${loginState.code}・完了後に自動更新）`
          : loginState.preparing
            ? 'Preparing sign-in… / ログイン画面を準備中…'
            : 'Complete sign-in in browser — auto-refreshes when done (or click Refresh) / ブラウザーでサインインしてください（完了後に自動更新・手動は右下の「更新」）';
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
        if(kind==='login'){
          loginBtn.id='recover-'+id;
          loginBtn.textContent='残量を復旧 · '+meta.badge+'にログイン / Sign in';
          loginBtn.disabled=Boolean(state.activeRecovery);
        }
        loginBtn.addEventListener('click',()=>kind==='login'?window.codexUsage.recover(id):window.codexUsage.login(id));
        actionRow.append(loginBtn);
      }
      body.append(actionRow);
    }
  }
  section.append(body);
  return section;
}

function buildMiniRing(pct){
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
  wrap.append(svg);
  return wrap;
}

function miniPeriod(label){
  const period=label.split(' / ').at(-1);
  return period.replace(/枠$/,'').replace(/^(\d+)時間$/,'$1h');
}

function renderMiniBar(order){
  const mini=Boolean(state.ui?.miniMode);
  document.body.classList.toggle('mini-mode',mini);
  $('#mini-bar').hidden=!mini;
  if(!mini)return;
  const chips=$('#mini-chips');
  const scroll=chips.scrollLeft;
  chips.replaceChildren();
  const active=order.filter(id=>!state.ui?.collapsed?.[id]);
  for(const id of active.length?active:order){
    const slice=providerSlice(id);
    const name=PROVIDER_META[id].name;
    const buckets=slice.data?.buckets||[];
    const values=buckets.flatMap(bucketWindows);
    const lowest=values.length?Math.min(...values.map(v=>v.remainingPercent)):null;
    const tile=element('button','mini-gauge');
    tile.type='button';
    tile.dataset.provider=id;
    tile.dataset.level=levelOf(lowest);
    const heading=element('span','mini-heading');
    heading.append(buildMiniRing(lowest),element('span','mini-name',name));
    tile.append(heading);
    const detail=[name,formatSliceStatus(id,slice)];
    for(const bucket of buckets){
      const group=element('span','mini-group');
      if(buckets.length>1||id==='antigravity'){
        const title=bucket.title.replace(/ models$/i,'').replace('Claude and GPT','Claude+GPT');
        group.append(element('span','mini-model',title));
        detail.push(bucket.title);
      }
      for(const value of bucketWindows(bucket)){
        const row=element('span','mini-row');
        const pct=numbers.format(value.remainingPercent)+'%';
        row.dataset.level=levelOf(value.remainingPercent);
        row.append(element('span',null,miniPeriod(value.label)),element('strong','mini-value',pct));
        group.append(row);
        detail.push(value.label+': '+pct);
      }
      tile.append(group);
    }
    if(!values.length)tile.append(element('span','mini-empty',slice.refreshing?'確認中…':'取得不可'));
    const credit=slice.data?.credits;
    if(id==='codex'&&['balance','unlimited'].includes(credit?.kind)){
      const balance=credit.kind==='balance'?formatBalance(credit.balance):'上限なし';
      const row=element('span','mini-row mini-credit');
      row.append(element('span',null,'残高'),element('strong',null,balance));
      tile.append(row);
      detail.push('クレジット残高: '+(credit.balance??balance));
    }
    tile.title=detail.join('\n');
    tile.addEventListener('click',()=>window.codexUsage.toggleMiniMode());
    chips.append(tile);
  }
  chips.scrollLeft=scroll;
  const miniPin=$('#mini-pin');
  miniPin.setAttribute('aria-pressed',String(state.pinned));
  miniPin.textContent=state.pinned?'最前面 ON':'最前面 OFF';
}

function scheduleFitHeight(){
  if(state.ui?.miniMode||state.maximized||typeof window.codexUsage?.fitHeight!=='function')return;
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
  const check=$('#menu-check-version'),auto=$('#menu-auto-install');
  const activity=state.ui?.updateActivity;
  check.disabled=auto.disabled=Boolean(activity);
  check.textContent=activity==='checking'?'新版を確認中… / Checking…':activity==='installing'?'更新を取得・検証中… / Updating…':'アプリの更新を確認 / Check for updates';
  auto.hidden=!state.ui?.canAutoUpdate;
  auto.setAttribute('aria-checked',String(Boolean(state.ui?.autoInstall)));
  auto.textContent='アプリ更新を自動適用 / Auto-install '+(state.ui?.autoInstall?'ON':'OFF');
  const claudeToggle=$('#menu-claude-toggle');
  if(claudeToggle){
    const managed=Boolean(state.claude?.data?.integration?.managed);
    claudeToggle.textContent=managed?'Claude statusLine 連携を解除 / Disable':'Claude statusLine 連携を設定 / Enable';
  }
  const pinBtn=$('#pin');
  pinBtn.setAttribute('aria-pressed',String(state.pinned));
  pinBtn.textContent=state.pinned?'最前面 ON':'最前面 OFF';
  const maxBtn=$('#maximize');
  if(maxBtn){
    const isMax=Boolean(state.maximized);
    maxBtn.replaceChildren();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 12 12');svg.setAttribute('width','11');svg.setAttribute('height','11');svg.setAttribute('aria-hidden','true');
    if(isMax){
      const back=document.createElementNS('http://www.w3.org/2000/svg','path');
      back.setAttribute('d','M3.5 3.5V1.8H10.2V8.5H8.5');back.setAttribute('fill','none');back.setAttribute('stroke','currentColor');back.setAttribute('stroke-width','1.2');
      const front=document.createElementNS('http://www.w3.org/2000/svg','rect');
      front.setAttribute('x','1.8');front.setAttribute('y','3.5');front.setAttribute('width','6.7');front.setAttribute('height','6.7');front.setAttribute('fill','none');front.setAttribute('stroke','currentColor');front.setAttribute('stroke-width','1.2');
      svg.append(back,front);
    }else{
      const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
      rect.setAttribute('x','1.6');rect.setAttribute('y','1.6');rect.setAttribute('width','8.8');rect.setAttribute('height','8.8');rect.setAttribute('fill','none');rect.setAttribute('stroke','currentColor');rect.setAttribute('stroke-width','1.2');
      svg.append(rect);
    }
    maxBtn.append(svg);
    maxBtn.title=isMax?'Restore down / 元に戻す':'Maximize / 最大化';
    maxBtn.setAttribute('aria-label',maxBtn.title);
  }
  if(state.version)$('#app-version').textContent='v'+state.version;
  renderStatus();
  scheduleFitHeight();
}

function renderStatus(){
  const status=$('#status');
  const pending=DEFAULT_ORDER.filter(id=>providerSlice(id).refreshing);
  const failed=DEFAULT_ORDER.filter(id=>providerSlice(id).error||providerSlice(id).data?.status==='unknown');
  const names=ids=>ids.map(id=>PROVIDER_META[id].badge).join('・');
  const latest=Math.max(0,...DEFAULT_ORDER.map(id=>Date.parse(providerSlice(id).data?.updatedAt)||0));
  status.textContent=pending.length?'取得中 · '+names(pending)
    :failed.length?'取得できませんでした · '+names(failed)
    :latest?'Last update / 最終取得 · '+updateTime.format(new Date(latest)):'No data yet / まだ取得できていません';
  for(const id of ['codex','antigravity','muse','claude','grok']){
    const el=document.querySelector(`[data-provider-status="${id}"]`);
    if(el)el.textContent=formatSliceStatus(id,providerSlice(id));
  }
}
render();
