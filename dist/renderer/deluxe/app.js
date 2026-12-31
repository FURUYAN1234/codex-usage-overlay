import {openShortcuts} from './shortcuts.js'
import {themes,themeMode,applyTheme,googleHint,sleepOptions} from './theme.js'
import {openDiagnostics} from './diagnostics.js'
import {arrange,setupBoard,resetBoard,localizeBoard,panelMenu,panelChoices,saveChoices,setupProviderOrder} from './board.js'
'use strict'
const $=id=>document.getElementById(id),state={},pad=n=>('0'+n).slice(-2)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths={
 refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8Z',
 mini:'M3 4h18v16H3zM12 12h6v5h-6z',full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',hide:'M4 16h16',
 monitor:'M3 4h18v13H3zM12 17v4m-5 0h10',left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',close:'M5 5l14 14M5 19L19 5',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',chart:'M3 19V9m6 10V4m6 15v-7m6 7V6',
 chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
 wave:'M2 12h4l3-9 5 18 3-9h5',calendar:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16',
 list:'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',eye:'M2 12Q12-3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',blind:'M3 3l18 18M2 12q4 6 10 7m-1-14q6-1 11 7'
}
const icon=(key)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[key]||key)+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
const dcode=(y,m,d=1)=>new Date(Date.UTC(y,m,d)).toISOString().slice(0,10)
const parts=k=>[+k.slice(0,4),+k.slice(5,7)-1,+k.slice(8,10)]
const number=n=>n.toLocaleString('ja-JP')
const fmt=n=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:2}).format(n)
import {t,english,setLanguage,modeBar,tool} from './locale.js'
import {localISO,validZone,pcZone,followingDay} from './time.js'
import {yearText,week,timeText,holiday,preferences,coverage} from './presentation.js'
import {pcDetails,runDetails,telemetryRow,performanceRow} from './insights.js'
import {openAlarms} from './alarms.js'
import {openGuide} from './guide.js'
const prefs=preferences(localStorage)
let zone=validZone(localStorage.zone)?localStorage.zone:pcZone()
const wall=ms=>localISO(+ms,zone)
const dayOf=ms=>wall(ms).slice(0,10),hm=ms=>timeText(wall(ms),prefs.hour12)
const stamp=ms=>ms?dayOf(ms).slice(5).replace('-','/')+' '+hm(ms):t('未取得','Unavailable')
const dow=k=>week(prefs.lang)[new Date(k).getUTCDay()]
const holidayFor=k=>holiday(k,english())
const yearFor=k=>yearText(k,prefs.era,english())
const dateLabel=k=>{
 const [y,m,d]=parts(k)
 return english()?new Intl.DateTimeFormat('en-US',{month:'short',timeZone:'UTC'}).format(new Date(k))+' '+d+' · '+dow(k):(m+1)+'月'+d+'日（'+dow(k)+'）'
}
const monthLabel=k=>english()?new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(new Date(k))+' '+yearFor(k):yearFor(k)+' '+(parts(k)[1]+1)+'月'

const providers={
 codex:['Codex','#55dfed','M3 7l6 5-6 5m9 0h9'],
 antigravity:['Antigravity','#83a6ff','M2 18Q6 17 8 9Q12-3 16 9Q18 17 22 18M8 16l4-6 4 6'],
 claude:['Claude Code','#ffa57a','M12 2v20M2 12h20M5 5l14 14M5 19L19 5M8 3l8 18M3 16l18-8M3 8l18 8M8 21l8-18'],
 grok:['Grok Build','#e1ebff','M3 21L20 3l-6 10zM7 18a8 8 0 0 0 12-9M5 15a8 8 0 0 1 10-10'],
 muse:['Muse Code','#bd90ff','M3 18V6l5 8 4-8 4 8 5-8v12']
}
let order=Object.keys(providers)
const field=createField($('field'))
let today=dayOf(Date.now()),selected=today,center=today,privacy=prefs.privacy,playing=localStorage.playing?localStorage.playing==='true':!matchMedia('(prefers-reduced-motion: reduce)').matches
function modal(title,markup,view=''){
 $('detail').dataset.view=view
 const closeLabel=view==='settings'?t('キャンセル','Cancel'):t('閉じる','Close')
 $('close').title=closeLabel;$('close').setAttribute('aria-label',closeLabel)
 $('caption').textContent=title;$('contents').innerHTML=markup
 if(!$('detail').open)$('detail').showModal()
}
$('close').onclick=()=>$('detail').close()
const item=(a,b,sub='')=>'<div class="item"><span>'+esc(a)+'<small>'+esc(sub)+'</small></span><b>'+esc(b)+'</b></div>'

function setZone(value){
 if(validZone(value))localStorage.zone=value
 else localStorage.removeItem('zone')
 deluxe.alarms('zone',localStorage.zone||'auto')
 const next=localStorage.zone||pcZone()
 if(next===zone)return
 zone=next
 today=selected=center=dayOf(Date.now())
 state.calendar=null;state.calendarError=false
 deluxe.action('zone',zone)
}
function zoneLabel(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:zone,timeZoneName:'short'}).formatToParts(new Date())
 return zone==='Asia/Tokyo'?'JST':parts.find(p=>p.type==='timeZoneName')?.value||zone
}
function localize(){
 $('openCouncil').querySelector('span').textContent=$('openCouncil').title=t('AI合議','AI Council')
 document.documentElement.lang=english()?'en':'ja'
 modeBar($('deluxeModes'),'deluxe')
 for(const id of ['mini','normal'])$(id).onclick=()=>deluxe.action(id)
 for(const id of ['settings','manual','alarm','refresh'])tool($(id),id,id==='settings')
 for(const [sel,label,sub] of [
  ['quota',t('利用枠の残り','Remaining quota'),t('残量　／　リセットまで','Left　/　Resets in')],
  ['core',t('AI 稼働状況','AI activity')],['system',t('システム','System')],
  ['models',t('モデル別','Models')],['tokens',t('トークン','Tokens')],
  ['turns',t('T3 実行履歴','T3 runs'),t('過去24時間 · 1時間ごと','Last 24h · hourly')],
  ['calendar',t('カレンダー','Calendar')]]){
  const h=document.querySelector('.'+sel+' h2')
  h.querySelector('i').nextSibling.textContent=label+' '
  if(sub)h.querySelector('small').textContent=sub
 }
 for(const [id,label] of Object.entries({zone:t('タイムゾーン','Time zone')+' · '+zone,screens:t('表示するディスプレイ','Select display'),full:t('全画面を切り替え','Full screen'),hide:t('トレイに収納','Hide to tray'),prev:t('前の月','Previous month'),next:t('次の月','Next month'),close:t('閉じる','Close'),modelRows:t('すべてのモデル','All models'),tokenBtn:t('トークン内訳','Token breakdown'),cacheToggle:t('キャッシュ集計の切り替え','Include or exclude cache'),activity:t('実行状況を確認','Inspect running jobs')})){
  $(id).title=label;$(id).setAttribute('aria-label',label)
 }
 $('today').textContent=t('今日','Today')
 $('zone').textContent=zoneLabel()
 pcMode(localStorage.pcExpanded==='true')
 $('runInfo').textContent=t('詳細','Details');localizeBoard()
 if(!state.tokens){$('modelCount').textContent=$('tokenStamp').textContent=t('直近7日','Last 7 days');$('modelRows').textContent=t('T3 集計中…','Reading T3…')}
 cacheLabel();motion();clock();months();quota();activityStats(state.turns)
 if(state.tokens&&!state.tokenError)showTokens(state.tokens)
 if(state.pc)hardware(false)
}
function settings(focus){
 const select=(id,label,options,value)=>'<label for="'+id+'">'+label+'<select id="'+id+'">'+options.map(([k,name])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+esc(name)+'</option>').join('')+'</select></label>'
 const zones=[...new Set(['UTC','Asia/Tokyo','America/Los_Angeles','America/New_York','Europe/London','Europe/Paris','Asia/Shanghai','Asia/Singapore','Australia/Sydney',zone,...Intl.supportedValuesOf('timeZone')])]
 modal(t('設定','Settings'),'<div class="settingShortcuts"><button id="panelPrefs" aria-haspopup="dialog"></button><button id="shortcutPrefs" aria-haspopup="dialog">'+t('ショートカット','Shortcuts')+' ›</button><button id="diagPrefs" aria-haspopup="dialog">'+t('診断・MCP','Diagnostics & MCP')+' ›</button></div><div class="prefs">'+
 select('language',t('アプリの言語','App language'),[['ja','日本語'],['en','English']],english()?'en':'ja')+
 select('theme',t('配色','Appearance'),themes(),themeMode())+
 select('sleepMode',t('スリープ抑止','Keep awake'),sleepOptions(),localStorage.sleepMode||'off')+
 select('timeZone',t('タイムゾーン','Time zone'),[['auto',t('PCと同じ','System')+' · '+pcZone()],...zones.map(z=>[z,z.replaceAll('_',' ')])],localStorage.zone||'auto')+
 select('era',t('年の表記','Year format'),[['gregory',t('西暦','Gregorian')],['japanese',t('和暦','Japanese era')]],prefs.era)+
 select('weekday',t('曜日の言語','Weekdays'),[['ja','日 月 火 水 木 金 土'],['en','Sun Mon Tue Wed Thu Fri Sat']],prefs.lang)+
 select('hour12',t('時計','Clock'),[['false',t('24時間制','24 hours')],['true',t('12時間制','12 hours · AM / PM')]],String(prefs.hour12))+
 select('hideTitles',t('予定名','Event titles'),[['false',t('表示','Show')],['true',t('非表示','Hide')]],String(privacy))+
 select('playing',t('アニメーション','Motion'),[['true',t('再生','Play')],['false',t('停止','Pause')]],String(playing))+
 '</div><p class="googleHint">'+googleHint()+'</p><div class="prefLinks"><button id="accounts">'+t('接続・アカウント設定','Connections & accounts')+' ↗</button><button id="guideLink">'+t('マニュアル','Manual')+'</button><button id="layoutReset">'+t('配置をリセット','Reset layout')+'</button></div>'+
 '<div class="prefActions"><button id="cancelPrefs">'+t('キャンセル','Cancel')+'</button><button id="applyPrefs">'+t('確定','Apply')+'</button></div>','settings')
 const cancel=()=>$('detail').close()
 $('accounts').onclick=()=>{cancel();deluxe.action('settings')}
 $('guideLink').onclick=()=>{cancel();openGuide()}
 $('cancelPrefs').onclick=cancel
 let draft=panelChoices()
 const count=()=>$('panelPrefs').textContent=t('コンソール表示','Visible panels')+'   '+draft.filter(Boolean).length+'/'+draft.length+'  ›'
 count()
 $('shortcutPrefs').onclick=()=>openShortcuts(deluxe)
 $('diagPrefs').onclick=openDiagnostics
 $('panelPrefs').onclick=()=>panelMenu(draft,selection=>{draft=selection;count()})
 let reset=false,prior

 $('layoutReset').onclick=()=>{
  reset=!reset
  if(reset){prior=draft;draft=draft.map(()=>true)}else draft=prior
  count()
  $('layoutReset').setAttribute('aria-pressed',String(reset))
  $('layoutReset').textContent=reset?t('確定時に初期配置に戻す ✓','Reset on Apply ✓'):t('配置をリセット','Reset layout')
 }
 $('applyPrefs').onclick=()=>{
  for(const el of document.querySelectorAll('.prefs select')){
   if(el.id==='language')setLanguage(el.value)
   else if(el.id!=='timeZone')localStorage[el.id]=el.value
  }
  deluxe.alarms('sleepMode',localStorage.sleepMode)
  setZone($('timeZone').value)
  Object.assign(prefs,preferences(localStorage));privacy=prefs.privacy;playing=localStorage.playing==='true'
  if(reset){resetBoard();localStorage.pcExpanded='false'}
  saveChoices(draft)
  applyTheme();cancel();localize()
 }
 if(focus)$(focus).focus()
}
window.addEventListener('storage',e=>{if(e.key==='language')localize()})
function measurements(rows){
 return rows.map(([a,b])=>'<div class="sensor"><span>'+esc(a)+'</span><b>'+esc(b)+'</b></div>').join('')
}
function extra(){
 $('telemetry').innerHTML=measurements(telemetryRow(state.system))
 const s=state.system,g=state.pc?.gpu
 $('ioRow').innerHTML=measurements(ioRow(s,g))
 if(!state.pc||$('pcDrawer').hidden)return
 const holder=document.createElement('div')
 holder.innerHTML=pcDetails(state,item,hm)
 const blocks=holder.querySelectorAll('.detailBlock')
 blocks.forEach((block,i)=>{
  let row=$('pcDrawer').children[i]
  if(!row){
   row=document.createElement('details')
   row.innerHTML='<summary></summary><div></div>'
   row.open=true
   $('pcDrawer').append(row)
  }
  row.firstChild.textContent=block.firstChild.textContent
  block.firstChild.remove()
  row.lastChild.replaceChildren(...block.childNodes)
 })
}
import {ioRow} from './insights.js'
function pcMode(expanded){
 $('pcDrawer').hidden=!expanded
 $('pcInfo').setAttribute('aria-expanded',String(expanded))
 $('pcInfo').textContent=expanded?t('標準に戻す','Restore layout'):t('全項目','All sensors')
 document.querySelector('.system').classList.toggle('expanded',expanded)
 arrange()
}
$('pcInfo').onclick=()=>{
 pcMode($('pcDrawer').hidden)
 for(const group of $('pcDrawer').children)group.open=true
 localStorage.pcExpanded=String(!$('pcDrawer').hidden);extra()
}
$('runInfo').onclick=()=>modal(t('T3 実行履歴 · 24時間','T3 runs · 24 hours'),runDetails(state.turns,item,providers))
$('settings').onclick=()=>settings()
$('zone').onclick=()=>settings('timeZone')
$('alarm').onclick=()=>openAlarms()
$('manual').onclick=()=>openGuide()

const tr=t
function windowName(label){return english()?label.replace('週間','Weekly').replace('月間','Monthly').replace('時間','h').replace('残量','Balance').replace('日間','d'):label}
function remaining(reset){
 if(!reset)return tr("時刻未通知","Unknown")
 const mins=Math.ceil((reset-Date.now())/60000)
 if(mins<=0)return tr("再取得待ち","Pending")
 if(mins>=1440)return Math.floor(mins/1440)+tr("日 ","d ")+Math.floor(mins/60%24)+tr("時間","h")
 return (mins>=60?Math.floor(mins/60)+tr("時間 ","h "):'')+(mins%60)+tr("分","m")
}
function lineLabel(w,id){
 let label=windowName(w.label)
 if(id==='antigravity')label=(/gemini/i.test(w.title)?'Gemini ':'Claude/GPT ')+label
 if(id==='grok'&&w.title==='autoPercentUsed')label='Auto '+label
 if(id==='grok'&&w.title==='totalPercentUsed')label=tr("全体 ","All ")+label
 return label
}
function quota(){
 if(providerOrder.deferRender(quota))return
 for(const id of order){
  const [name,color,path]=providers[id],q=state[id],age=Date.now()-q?.at
  const list=age<900000&&age>=-60000?q.windows.filter(w=>Number.isFinite(w.percent)&&(!w.reset||w.reset>Date.now())):[]
  let el=$('q_'+id)
  if(!el){
   el=document.createElement('button');el.type='button';el.className='provider';el.id='q_'+id;el.draggable=false
   $('providers').append(el);el.onclick=()=>showQuota(id)
  }
  el.title=tr('クリックで詳細 · ドラッグで並べ替え','Click for details · Drag to reorder')
  const reason=!q||q.refreshing?tr("取得中","Checking"):q.failed?tr("取得失敗","Unavailable"):q.windows.length?tr("期限切れ","Expired"):q.status==='pending'?tr("反映待ち","Pending"):tr("未取得","Unavailable")
  const credit=q?.credits?.balance!=null&&list.length?tr("残高 ","Credits ")+Number(q.credits.balance).toFixed(2):''
  const meta=[credit,q?.source==='T3'?'T3':'',q?.at?hm(q.at)+tr(" 確認"," checked"):''].filter(Boolean).join(' · ')
  el.style.setProperty('--accent',color)
  const rows=list.map(w=>'<span class="limit" title="'+esc(w.title+'　'+stamp(w.reset))+'"><span>'+esc(lineLabel(w,id))+'</span><span class="gauge"><span style="width:'+w.percent+'%"></span></span><b class="'+(w.percent<20?'low':'')+'">'+w.percent+'%</b><time>'+remaining(w.reset)+'</time></span>').join('')
  el.innerHTML='<span class="row"><span class="symbol">'+icon(path)+'</span>'+name+'<small>'+esc(meta)+'</small></span>'+(rows||'<span class="noValue">'+reason+(q?.status==='pending'?tr("　提供元からの通知なし"," · Waiting for provider"):'')+'</span>')
 }
 $('providers').classList.toggle('dense',$('providers').querySelectorAll('.limit').length>=10)
}
function showQuota(id){
 const q=state[id]
 modal(providers[id][0],'<p>'+esc(q?.source||'')+'　'+stamp(q?.at)+' '+zone+'　'+esc(q?.plan||'')+'</p>'+
  (q?.windows.map(w=>item((w.title==='monthly_spend'?tr("月間支出枠","Monthly spend"):w.title)+'　'+windowName(w.label),w.percent+'%'+(Date.now()-q.at>900000||w.reset&&w.reset<Date.now()?tr("（過去値）"," (previous)"):''),w.reset?tr("リセット ","Resets ")+stamp(w.reset):tr("リセット時刻の通知なし","Reset time unavailable"))).join('')||(q?.status==='pending'?tr("<p>提供元から残量が届いていません。初回利用前などに発生します。更新で再取得できます。</p>","<p>The provider has not sent usage yet. Try Refresh after the first use.</p>"):tr("<p>残量を取得できませんでした。更新で再取得できます。</p>","<p>No quota data. Try Refresh.</p>")))+
 (q?.credits?item(tr("クレジット","Credits"),q.credits.balance??(q.credits.kind==='unlimited'?tr("無制限","Unlimited"):tr("未通知","Unknown"))):'')+
 tr('<p>有効な利用枠を表示し、15分以上前の値は一覧から外します。</p><button id="up">↑ 上へ</button><button id="down">↓ 下へ</button>','<p>Valid quotas only. Readings expire after 15 minutes.</p><button id="up">↑ Up</button><button id="down">↓ Down</button>'))
 for(const [key,delta] of [['up',-1],['down',1]]){
  const i=order.indexOf(id),j=i+delta;$(key).disabled=!order[j]
  $(key).onclick=()=>{deluxe.action(key,id);$('detail').close()}
 }
}
let excludeCache=localStorage.excludeCache==='true'
function visibleTokens(t){
 return t&&excludeCache?{...t,...t.uncached}:t
}
function cacheLabel(){
 $('cacheToggle').textContent=excludeCache?tr("キャッシュ除外","No cache"):tr("キャッシュ込み","With cache")
 $('cacheToggle').setAttribute('aria-pressed',String(excludeCache))
}
cacheLabel()
$('cacheToggle').onclick=()=>{
 excludeCache=!excludeCache;localStorage.excludeCache=excludeCache;cacheLabel()
 if(state.tokens&&!state.tokenError)showTokens(state.tokens)
}
$('tokenBtn').onclick=()=>{
 const t=visibleTokens(state.tokens)
 modal(tr("トークン使用量","Token usage"),t?'<p>'+(state.tokenError?tr("更新失敗　前回値 ","Update failed. Previous reading "):'')+stamp(t.at)+tr(" 取得　T3 集計　"," · T3 · ")+esc(t.zone)+'　'+$('cacheToggle').textContent+'</p>'+Object.keys(t.days).sort().map(k=>item(k,number(t.days[k]))).join('')+tr('<p>モデル別　全件</p>','<p>All models</p>')+t.models.map(([k,v])=>item(k,number(v))).join(''):tr('<p>更新ボタンで再取得できます。</p>','<p>No data. Try Refresh.</p>'))
}

const sums=v=>v.reduce((a,b)=>a+b,0)
function showTokens(raw){
 const t=visibleTokens(raw)
 const sorted=Object.entries(t.days).sort(),total=sums(Object.values(t.days)),max=Math.max(1,...Object.values(t.days))
 $('tokenCount').textContent=fmt(total)
 $('tokenCount').title=number(total)
 $('tokenStamp').textContent=tr("7日・","7 days · ")+(t.zone||'UTC')+'　'+(t.missing?tr("未取得 ","Missing ")+t.missing+tr(" 件",""):hm(t.at)+tr(" 更新"," updated"))
 $('modelCount').textContent=t.models.length+tr(" モデル　/　"," models　/　")+(excludeCache?tr("キャッシュ除外","No cache"):tr("7日間の構成比","7-day share"))
 $('modelRows').innerHTML=t.models.slice(0,5).map(([k,n],i)=>{
  const ratio=total?n*100/total:0
  return '<span class="ranking" style="--accent:'+['#57e4fe','#aa90ff','#5ee9ba','#ffa57a','#739cff'][i]+'"><span>'+esc(k)+'</span><span class="gauge"><span style="width:'+ratio+'%"></span></span><b>'+fmt(n)+'</b><small>'+(ratio>0&&ratio<.1?'&lt;0.1':ratio.toFixed(1))+'%</small></span>'
 }).join('')||tr("取得できた記録はありません","No records available")
 const days=Array.from({length:7},(_,i)=>new Date(Date.parse(t.until||sorted.at(-1)?.[0]||dayOf(Date.now()))-(6-i)*86400000).toISOString().slice(0,10))
 $('daily').innerHTML=days.map(k=>{
  const n=t.days[k]
  return '<span class="dayBar" title="'+k+'　'+(n==null?tr("未集計","Not counted"):number(n))+'"><b>'+(n==null?'—':fmt(n))+'</b><span style="height:'+((n||0)/max*62)+'%"></span><small>'+k.slice(5).replace('-','/')+'</small></span>'
 }).join('')
 $('split').innerHTML=[tr("入力","Input"),tr("キャッシュ読取","Cache read"),tr("書込","Write"),tr("出力","Output")].map((label,i)=>'<span class="'+(excludeCache&&(i===1||i===2)?'excluded':'')+'">'+label+' <b>'+fmt(Object.values(t.categories)[i])+'</b></span>').join('')
}
$('modelRows').onclick=()=>{
 const t=visibleTokens(state.tokens)
 if(t)modal(tr("モデル別トークン　/　7日間","Tokens by model · 7 days"),t.models.map(([k,v])=>item(k,number(v))).join('')+'<p>T3　'+$('cacheToggle').textContent+tr('。未取得の集計元は合計に含みません。</p>','. Unavailable sources are excluded.</p>'))
}
function activityStats(v){
 $('runRate').innerHTML=measurements(performanceRow(v))
 const s=v?.status
 $('turnStats').innerHTML=s?Object.entries({completed:tr("完了","Done"),running:tr("実行中","Active"),interrupted:tr("中断","Stopped"),failed:tr("失敗","Failed"),...(s.other?{other:tr("その他","Other")}:{})}).map(([k,label])=>'<span>'+label+'<b>'+s[k]+'</b></span>').join(''):tr("T3 の記録を取得できません","T3 runs unavailable")
 const max=Math.max(1,...(v?.hours||[]))
 $('turnChart').innerHTML=(v?.hours||[]).map((n,i)=>'<span title="'+(24-i)+tr('時間前からの1時間　','h ago · ')+n+'" style="height:'+100*n/max+'%">'+(n?'<b>'+n+'</b>':'')+'</span>').join('')
}
function elapsed(){
 const jobs=state.turns?.jobs
 const oldest=jobs?.at(-1)?.started
 const seconds=oldest?Math.max(0,Math.floor((Date.now()-Date.parse(oldest))/1000)):0
 $('elapsed').innerHTML=tr("<small>最長の実行時間</small><b>","<small>Longest run</small><b>")+(oldest?Math.floor(seconds/3600)+':'+pad(Math.floor(seconds/60)%60)+':'+pad(seconds%60):'—')+'</b>'
}

function months(){
 const [y,m]=parts(center)
 let html='',firstHoliday=''
 for(let i=-1;i<=1;i++){
  const begin=dcode(y,m+i),[yy,mm]=parts(begin)
  const outside=yy<coverage[0]||yy>coverage[1]
  html+='<div class="month '+(i===0?'center':'')+'"><strong>'+monthLabel(begin)+(outside?t('　祝日未公表',' · No holiday data'):'')+'</strong>'
  week(prefs.lang).forEach((c,j)=>html+='<small class="'+(j===0?'sun':j===6?'sat':'')+'">'+c+'</small>')
  const start=new Date(begin).getUTCDay()
  html+='<span></span>'.repeat(start)
  for(let d=1;d<=new Date(Date.UTC(yy,mm+1,0)).getUTCDate();d++){
   const key=dcode(yy,mm,d),idx=(start+d-1)%7,name=holidayFor(key)
   const label=key+(name?' · '+name:'')
   if(name&&!firstHoliday&&key>=today)firstHoliday=key
   html+='<button aria-label="'+esc(label)+'" title="'+esc(label)+'" data-key="'+key+'" class="day '+(name?'holiday ':'')+(key===today?'now ':'')+(key===selected?'chosen ':'')+(idx===0?'sun ':idx===6?'sat ':'')+(dayEvents(key).length?'mark':'')+'">'+d+'</button>'
  }
  html+='</div>'
 }
 $('months').innerHTML=html
 $('nextHoliday').hidden=!firstHoliday
 $('nextHoliday').textContent=firstHoliday?'◆ '+firstHoliday.slice(5).replace('-','/')+'  '+holidayFor(firstHoliday):''
 $('nextHoliday').title=t('日本の祝日','Japan holidays')+' · '+coverage.join('–')
 $('nextHoliday').onclick=()=>document.querySelector('[data-key="'+firstHoliday+'"]')?.click()
 agenda()
}
function indexEvents(cal){
 // Index only calendar dates. Never modify user event text or convert floating all-day dates.
 for(const e of cal.events){
  const all=e.start.length===10
  e.first=all?e.start:dayOf(Date.parse(e.start))
  e.last=all?new Date(Date.parse(e.end)-86400000).toISOString().slice(0,10):dayOf(Math.max(Date.parse(e.start),Date.parse(e.end)-1))
 }
}
function dayEvents(k){
 return (state.calendar?.events||[]).filter(e=>e.first<=k&&e.last>=k)
 .sort((a,b)=>Number(a.start.length>10)-Number(b.start.length>10)||Date.parse(a.start)-Date.parse(b.start))
}
function agenda(){
 const cal=state.calendar,next=followingDay(selected),current=selected===today
 $('agendaTitle').textContent=t('予定','Agenda')
 $('eventCount').textContent=current?t('今日・明日','Today & tomorrow'):t('選択日・翌日','Selected day & next')
 $('private').innerHTML=icon(privacy?'blind':'eye')
 $('private').title=privacy?t('予定名を表示','Show event titles'):t('予定名を隠す','Hide event titles')
 $('private').setAttribute('aria-label',$('private').title)
 $('private').setAttribute('aria-pressed',String(privacy))
 $('sync').textContent=(state.calendarError?t('更新失敗 · ','Sync failed · '):'')+'Google Calendar · '+(cal?hm(cal.at)+' · '+cal.events.length+t('件',' events'):state.calendarError?t('未接続','Offline'):t('接続中','Connecting'))
 function dayPanel(key,label){
  const ev=dayEvents(key),name=holidayFor(key)
  const inRange=cal&&key>=dayOf(Date.parse(cal.from))&&key<dayOf(Date.parse(cal.until))
  const count=inRange?'<small>'+t(ev.length+'件',ev.length+(ev.length===1?' event':' events'))+'</small>':''
  const head='<h3><b>'+label+'</b><span>'+dateLabel(key)+'</span>'+count+'</h3>'
  const banner=name?'<div class="holidayName">◆ '+esc(name)+'</div>':''
  const unavailable=!cal?(state.calendarError?t('更新で再接続','Refresh to reconnect'):t('予定を取得中…','Loading events…')):!inRange?t('同期範囲外','Outside sync range'):t('予定なし','No events')
  const rows=!inRange||!ev.length?'<div class="empty">'+unavailable+'</div>':ev.map((e,i)=>{
   const a=Date.parse(e.start),b=Date.parse(e.end)
   const time=e.start.length===10?t('終日','All day'):(e.first<key?timeText(key+'T00:00:00',prefs.hour12):hm(a))+' – '+(dayOf(b)>key?(prefs.hour12?t('翌日 ','Next day ')+'12:00 AM':'24:00'):hm(b))
   const title=privacy?t('予定 ','Event ')+(i+1):e.title
   return '<div class="event" style="--accent:'+['var(--cyan)','var(--purple)','var(--mint)'][i%3]+'"><time>'+time+'</time><span>'+esc(title)+'</span></div>'
  }).join('')
  return '<div class="agendaDay" data-date="'+key+'">'+head+'<div class="dayList" tabindex="0" aria-label="'+esc(dateLabel(key))+'">'+banner+rows+'</div></div>'
 }
 $('events').innerHTML=dayPanel(selected,current?t('今日','Today'):t('選択日','Selected'))+dayPanel(next,current?t('明日','Tomorrow'):t('翌日','Next day'))
}
$('months').onclick=e=>{
 const k=e.target.dataset.key;if(!k)return
 selected=k;document.querySelector('.chosen')?.classList.remove('chosen');e.target.classList.add('chosen');agenda()
}
for(const [id,step] of [['prev',-1],['next',1],['today',0]])$(id).onclick=()=>{
 const [y,m]=parts(center);center=selected=step?dcode(y,m+step):today;months()
}
$('private').onclick=()=>{privacy=!privacy;localStorage.hideTitles=String(privacy);agenda()}

const metrics=[['GPU','#59e8ff'],['VRAM','#ab8aff'],['CPU','#57e7b8'],['RAM','#659dff']]
const history=metrics.map(()=>[])
$('metrics').innerHTML=metrics.map(([label,color],i)=>'<div class="metric" style="--accent:'+color+'"><div><label>'+label+'</label><b id="value'+i+'">—</b></div><canvas id="graph'+i+'"></canvas></div>').join('')
function spark(i){
 const canvas=$('graph'+i),w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const d=devicePixelRatio,c=canvas.getContext('2d')
 canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);c.scale(d,d)
 const light=document.documentElement.dataset.theme==='light'
 c.lineWidth=1;c.strokeStyle=light?'#d6e1ec':'#213044'
 for(let j=0;j<5;j++){c.beginPath();c.moveTo(0,2+(h-4)*j/4);c.lineTo(w,2+(h-4)*j/4);c.stroke()}
 const v=history[i],color=light?['#007996','#6948be','#0b8065','#305abc'][i]:metrics[i][1]
 const gradient=c.createLinearGradient(0,0,0,h);gradient.addColorStop(0,color+'80');gradient.addColorStop(1,color+'0a')
 let x,y,first
 c.lineWidth=2;c.strokeStyle=color
 for(let j=0;j<v.length;j++){
  if(!Number.isFinite(v[j])){first=undefined;continue}
  x=3+(w-6)*(1-(v.length-j-1)/Math.max(10,v.length-1));y=h-4-(h-8)*v[j]/100
  if(first===undefined){first=x;c.beginPath();c.moveTo(x,y)}else c.lineTo(x,y)
  if(!Number.isFinite(v[j+1])){
   c.stroke();c.lineTo(x,h);c.lineTo(first,h);c.closePath();c.fillStyle=gradient;c.fill()
   c.fillStyle=color;c.beginPath();c.arc(x,y,2.8,0,Math.PI*2);c.fill()
  }
 }
}
new ResizeObserver(()=>metrics.forEach((_,i)=>spark(i))).observe($('metrics'))
function hardware(record=true){
 const p=state.pc
 if(!p)return
 document.body.classList.remove('stale')
 const g=p.gpu,ram=p.mem
 const vals=[g?.load,g?.total&&g.used!=null?g.used/g.total*100:null,p.cpu.load,ram.used/ram.total*100]
 $('device').textContent=g?.name.replace('NVIDIA GeForce ','')||tr("GPU 未取得","GPU unavailable")
 $('device').title=p.cpu.name+' / '+p.cpu.threads+' threads'
 metrics.forEach(([label],i)=>{
  const v=vals[i],unit=i===1?1024:2**30,mem=i===1?g:ram
  $('value'+i).innerHTML=!Number.isFinite(v)?'—':i%2?(mem.used/unit).toFixed(2)+'<small> / '+Math.round(mem.total/unit)+' GB</small>':v.toFixed(2)+'<small> %</small>'
  const hist=history[i];if(record)hist.push(v);if(hist.length>60)hist.shift();spark(i)
 })
 $('sensors').innerHTML=[[tr("GPU 温度","GPU temp"),g?.temp,'°C'],[tr("電力","Power"),g?.power,' W'],[tr("ファン","Fan"),g?.fan,'%'],[tr("クロック","Clock"),g?.mhz,' MHz']].map(([title,n,u])=>'<div class="sensor"><span>'+title+'</span><b>'+(n==null?'—':n+u)+'</b></div>').join('')
 $('sensors').title=tr("ファン ","Fan ")+(g?.fan??'—')+tr("%　電力上限 ","%　Power limit ")+(g?.limit??'—')+'W'
 extra();showJobs()
}
function showJobs(){
 const p=state.pc;if(!p)return
 p.jobs=state.turns?.jobs??null
 const counts={}
 for(const j of p.jobs||[])counts[j.driver]=(counts[j.driver]||0)+1
 $('loaded').innerHTML=tr("<small>VRAM 空き</small><b>","<small>Free VRAM</small><b>")+(p.gpu?.total&&p.gpu.used!=null?((p.gpu.total-p.gpu.used)/1024).toFixed(1)+' GB':'—')+'</b>'
 const n=p.jobs?.length||0,queue=p.comfy||0
 const jobs=Object.entries(counts).map(([k,v])=>(providers[({cursor:'grok',claudeAgent:'claude'})[k]||k]?.[0]||k)+' × '+v)
 if(queue)jobs.push(tr("ComfyUI キュー × ","ComfyUI queue × ")+queue)
 $('activity').innerHTML='<strong>'+(n?tr("AI 稼働中　<em>","AI active　<em>")+n+tr("</em> 件","</em>"):p.jobs?tr("T3 待機中","T3 idle"):tr("T3 未接続","T3 offline"))+'</strong><div>'+esc(jobs.join('　/　')||tr("T3 実行状況　/　ローカル接続","T3 activity　/　Local services"))+'</div>'
 field.set(n+queue)
 $('live').textContent='LIVE';$('live').classList.toggle('running',!!n)
 $('engines').innerHTML=[['Ollama',p.ollama],['LM Studio',p.lm],['Strata',p.strata],['ComfyUI',p.comfy]].map(([k,v])=>{
  const busy=k==='Strata'?0:Array.isArray(v)?v.length:v
  return '<button class="engine" data-name="'+k+'"><span><i class="led '+(v==null?'off':busy?'busy':'')+'"></i>'+k+'</span><small>'+(v==null?tr("未接続","Offline"):Array.isArray(v)?busy?busy+tr(" 読込済み"," loaded"):tr("接続済み","Connected"):tr("キュー ","Queue ")+v+tr(" 件",""))+'</small></button>'
 }).join('')
 $('foot').textContent=p.cpu.name.replaceAll('(R)','').replaceAll('(TM)','')+'　 /　'+p.cpu.threads+tr(" threads　 /　稼働 "," threads　 /　Uptime ")+Math.floor(p.up/3600)+'h '+Math.floor(p.up/60%60)+tr("m　 /　更新 ","m　 /　Updated ")+timeText(wall(p.at),prefs.hour12,true)
}
$('engines').onclick=e=>{
 const p=state.pc,k=e.target.closest('button')?.dataset.name;if(!k)return
 const val={'Ollama':p.ollama,'LM Studio':p.lm,'Strata':p.strata,'ComfyUI':p.comfy}[k]
 if(k==='Strata'){
  modal(k,item(t('接続状態','Status'),val?t('接続済み','Connected'):t('未接続','Offline'))+
   (val||[]).map(v=>item(t('モデル','Model'),v)).join('')+
   '<p>'+t('このPCのStrataをポート8080・8082で確認します。モデル一覧への応答だけでは生成中と判定しません。','Checks Strata locally on ports 8080 and 8082. Model availability alone does not indicate active generation.')+'</p>')
  return
 }
 modal(k,(val==null?tr("<p>ローカルの接続を確認できませんでした。</p>","<p>Local service unavailable.</p>"):Array.isArray(val)?item(tr("読込済みモデル","Loaded models"),val.length)+val.map(v=>item(tr("モデル","Model"),v)).join(''):item(tr("実行中・待機中の合計","Running and queued"),val))+tr("<p>中央の件数はT3で実行中の処理です。モデルの読み込みだけでは稼働件数に含みません。</p>","<p>Activity counts T3 jobs. Loading a model alone does not count as an active job.</p>")+
 (p.jobs||[]).map(j=>item(providers[({cursor:'grok',claudeAgent:'claude'})[j.driver]||j.driver]?.[0]||j.driver,stamp(Date.parse(j.started))+tr(" 開始"," started"))).join(''))
}
$('nextAlert').onclick=()=>openAlarms()
function nextIndicator(now){
 const b=$('nextAlert'),v=state.nextAlert
 b.hidden=!v
 if(!v)return
 const s=Math.max(0,Math.ceil((v.at-now)/1000))
 const date=dayOf(v.at)
 const label=date===dayOf(now)?'':date.slice(5).replace('-','/')+' '
 const at=label+(v.repeat==='timer'?timeText(wall(v.at),prefs.hour12,true):hm(v.at))
 const left=(s>=86400?Math.floor(s/86400)+t('日 ','d '):'')+[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(pad).join(':')
 b.innerHTML='<span>'+t('次の通知 ','Next ')+at+'</span><b>'+t('あと ','In ')+left+'</b>'
 b.title=(v.label||t('アラーム','Alarm'))+' · '+date+' '+at
}
function clock(){
 elapsed()
 const now=Date.now(),s=wall(now)
 nextIndicator(now)
 if(!localStorage.zone&&s.endsWith(':00')&&zone!==pcZone()){setZone('auto');localize();return}
 if(today!==dayOf(now)){const change=today.slice(0,7)!==dayOf(now).slice(0,7);today=center=selected=dayOf(now);months();if(change)deluxe.action('refresh')}
 const time=timeText(s,prefs.hour12,true)
 $('clock').innerHTML=time.slice(0,5)+'<span>'+time.slice(5,8)+'</span><small>'+time.slice(8)+'</small>'
 $('date').textContent=yearFor(today)+'  '+dateLabel(today)
 if(s.endsWith(':00'))$('zone').textContent=zoneLabel()
 if(state.system&&now-state.system.at>35000){state.system=null;extra()}
 if(state.pc&&now-state.pc.at>12000){
  document.body.classList.add('stale');$('live').textContent=tr("更新停止","Stale");$('activity').textContent=tr("稼働状況を再取得中","Refreshing activity");field.set(0)
  $('foot').textContent=tr("最終取得 ","Last reading ")+stamp(state.pc.at)
 }
 if(s.slice(17,19)==='00')quota()
}
function motion(){
 $('motion').innerHTML=icon(playing?'pause':'play');$('motion').title=playing?tr("アニメーションを停止","Pause motion"):tr("アニメーションを再開","Resume motion")
 document.body.classList.toggle('paused',!playing);field.play(playing)
}
$('motion').onclick=()=>{playing=!playing;localStorage.playing=playing;motion()}
for(const id of ['hide','full','refresh'])$(id).onclick=()=>deluxe.action(id)
$('screens').onclick=async()=>{
 const screens=await deluxe.screens()
 modal(tr("表示ディスプレイ","Display"),screens.map((d,i)=>'<button data-screen="'+i+'">'+(d.current?'● ':'')+esc(d.name||tr("モニター ","Monitor ")+(i+1))+'　'+d.w+' × '+d.h+'</button>').join('')+tr("<p>選んだ画面に全画面で表示し、次回の起動時にも使います。</p>","<p>The selected display will also be used next time.</p>"))
 $('contents').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('detail').close();deluxe.screen(+b.dataset.screen)})
}
window.onkeydown=e=>{
 if(e.ctrlKey&&e.code==='Comma'){
  e.preventDefault()
  providerOrder.reset()
  if(!document.querySelector('dialog[open]'))settings('language')
  return
 }
 if(document.querySelector('dialog[open]'))return
 if(e.key==='Escape'){
  if(providerOrder.cancel()){e.preventDefault();return}
  deluxe.action('escape')
 }
 if(e.key==='F11'){e.preventDefault();deluxe.action('full')}
}
function receive(key,value){
 state[key]=value
 if(key==='nextAlert')nextIndicator(Date.now())
 if(key==='ringing'){document.body.classList.toggle('ringing',value);field.alarm(value)}
 if(key==='pc')hardware()
 if(key==='system')extra()
 if(key==='refreshing'){$('refresh').disabled=value;$('refresh').classList.toggle('spin',value)}
 if(Object.hasOwn(providers,key))quota()
 if(key==='calendar'||key==='calendarError'){
  if(key==='calendar'){state.calendarError=false;
   indexEvents(value)}
  months()
 }
 if(key==='tokens'){state.tokenError=false;showTokens(value)}
 if(key==='turns'){activityStats(value);showJobs()}
 if(key==='usage'){
  if(order.join()!==value.order.join()){providerOrder.reset();$('providers').replaceChildren()}
  order=value.order
  Object.assign(state,value.rows)
  $('version').textContent='AI USAGE DELUXE　v'+value.version
  quota()
 }
 if(key==='tokenError'&&value){$('tokenCount').textContent=tr("取得失敗","Unavailable");$('modelRows').textContent=tr("再取得待ち","Pending");$('daily').textContent='';$('split').textContent=''}
 if(key==='cooldown'){$('refresh').disabled=true;setTimeout(()=>{$('refresh').disabled=!!state.refreshing},Math.max(0,value-Date.now()))}
}
const providerOrder=setupProviderOrder($('providers'),(id,index)=>deluxe.action('reorder',{id,index}))
deluxe.listen(receive)
if(deluxe.testing)Object.defineProperties(window,{state:{get:()=>state},selected:{get:()=>selected},dayEvents:{value:dayEvents},excludeCache:{get:()=>excludeCache},$:{value:$},number:{value:number},clock:{value:clock},dayOf:{value:dayOf}})
setupBoard();localize();deluxe.action('zone',zone);deluxe.alarms('zone',localStorage.zone||'auto');deluxe.alarms('ringing').then(v=>receive('ringing',!!v?.length));setInterval(clock,1000)
$('activity').tabIndex=0
$('activity').setAttribute('role','button')
$('activity').title=t('実行状況を確認','Running jobs')
$('activity').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('activity').click()}}
$('activity').onclick=()=>{
 const p=state.pc;if(!p)return
 modal('AI Activity',item(tr("T3 実行中","Running in T3"),p.jobs?.length??tr("未接続","Offline"),stamp(p.at)+tr(" 取得"," updated"))+
 (p.jobs||[]).map(j=>item(providers[({cursor:'grok',claudeAgent:'claude'})[j.driver]||j.driver]?.[0]||j.driver,stamp(Date.parse(j.started))+tr(" 開始"," started"))).join('')+
 item('Strata',p.strata?t('接続済み','Connected'):t('未接続','Offline'))+
 item(tr("ComfyUI キュー","ComfyUI queue"),p.comfy??tr("未接続","Offline"))+item(tr("Ollama 読込済み","Loaded in Ollama"),p.ollama?.length??tr("未接続","Offline"))+item(tr("LM Studio 読込済み","Loaded in LM Studio"),p.lm?.length??tr("未接続","Offline"))+
 tr("<p>稼働件数はT3が実行中と報告した処理です。入力待ちを含むことがあります。生成の負荷は右側のGPU・CPUグラフで確認できます。</p>","<p>T3 activity may include input waits. Check the CPU and GPU graphs to see system load.</p>"))
}
$('openCouncil').onclick=()=>deluxe.action('council')
