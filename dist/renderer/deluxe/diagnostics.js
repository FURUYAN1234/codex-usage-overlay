import {showTimeline} from './timeline.js'
import {t,english} from './locale.js'
const clock=ms=>ms?new Date(ms).toLocaleTimeString(english()?'en-US':'ja-JP',{hour12:false}):'—'
const call=(name,data)=>window.deluxe.diagnostics(name,data)
export function openDiagnostics(){
 const d=document.createElement('dialog')
 d.className='guideDialog diagnostics'
 const tr=(ja,en)=>t(ja,en)
 d.innerHTML='<div class="guideHead"><h2>'+tr('診断・MCP','Diagnostics & MCP')+'</h2><button id="diagClose" aria-label="'+tr('キャンセル','Cancel')+'">×</button></div>'+
 '<div class="diagPart"><label><input id="logOpt" type="checkbox" role="switch">'+tr('診断ログを記録','Record diagnostic history')+'</label><b id="logState"></b></div>'+
 '<p>'+tr('デラックス表示中、PC負荷・AIの利用状況・取得失敗を15秒ごとに記録。直近7日分をこのPCに保存します。予定名、会話、読み上げ文は含みません。','While Deluxe is open, record PC load, AI usage and failed readings every 15 seconds. Keep 7 days locally. No event titles, chats or spoken text.')+'</p>'+
 '<div class="diagPart"><label><input id="mcpOpt" type="checkbox" role="switch">'+tr('MCP接続を許可','Allow MCP access')+'</label><b id="mcpState"></b></div>'+
 '<p>'+tr('このPCのAIクライアントから現在の数値を読み取れます。記録中は履歴も読めます。確定後、接続設定を信頼するクライアントにだけ登録してください。','Local AI clients can read current metrics and, when recording, history. After applying, add the configuration only to a trusted client.')+'</p>'+
 '<div class="diagTools"><code id="urlState"></code><button id="copyConfig" disabled>'+tr('接続設定をコピー（認証キー含む）','Copy config with key')+'</button></div>'+
 '<div class="diagPart"><strong>'+tr('障害時のレポート','Incident report')+'</strong><button id="openLogs">'+tr('保存先を開く','Open log folder')+'</button></div>'+
 '<p>'+tr('PCの時刻を指定すると前後5分、空欄なら直近10分の記録をコピーします。内容を確認してからAIに貼り付けてください。','Enter local PC time for ±5 minutes, or leave blank for the last 10 minutes. Review before sharing with an AI.')+'</p>'+
 '<div class="diagTools"><input type="datetime-local" id="reportAt" aria-label="'+tr('障害発生日時','Incident time')+'"><button id="timeline">'+tr('時系列で見る','Timeline')+'</button><button id="copyReport">'+tr('レポートをコピー','Copy report')+'</button></div>'+
 '<div id="diagResult" role="status"></div><div class="prefActions"><button id="diagCancel">'+tr('キャンセル','Cancel')+'</button><button id="diagSave" disabled>'+tr('確定','Apply')+'</button></div>'
 const $=id=>d.querySelector('#'+id)
 const msg=text=>$('diagResult').textContent=text
 let editing=false,last
 function display(v,init=false){
  if(!d.open)return
  last=v
  if(init){$('logOpt').checked=v.logging;$('mcpOpt').checked=v.mcp;$('diagSave').disabled=false}
  $('logState').textContent=!v.logging?'OFF':v.error==='write'?tr('保存失敗','Write failed'):tr('記録中 ','Recording ')+clock(v.lastWrite)
  $('mcpState').textContent=!v.mcp?'OFF':v.lastAccess?tr('最終アクセス ','Last request ')+clock(v.lastAccess):tr('接続待ち','Ready')
  $('urlState').textContent=v.url||tr('MCP接続はオフ','MCP is off')
  $('copyConfig').disabled=!v.mcp||!$('mcpOpt').checked
  if(v.error==='connect')msg(tr('接続を開始できません。別のAI UsageでMCPが有効か確認してください。','Cannot start. Check if another AI Usage instance is using MCP.'))
 }
 $('diagSave').onclick=async()=>{
  editing=true;$('diagSave').disabled=true
  const v=await call('apply',{logging:$('logOpt').checked,mcp:$('mcpOpt').checked})
  editing=false
  if(v?.error||!v||v.ok===false){$('diagSave').disabled=false;msg(tr('設定を確認してください。','Check settings.'));if(v?.error)display(v,true);return}
  d.close()
 }
 $('diagClose').onclick=$('diagCancel').onclick=()=>d.close()
 $('mcpOpt').onchange=()=>{
  $('copyConfig').disabled=!last?.mcp||!$('mcpOpt').checked
  msg(tr('確定で変更を保存します。接続設定は保存後にこの画面でコピーできます。','Apply, then reopen this dialog to copy the configuration.'))
 }
 $('copyConfig').onclick=async()=>msg((await call('config'))?.ok?tr('認証キーを含みます。公開・共有しないでください。','Contains a private key. Do not share or publish.'):tr('先に接続を許可してください。','Enable access first.'))
 $('openLogs').onclick=async()=>{if(!(await call('open'))?.ok)msg(tr('保存先を開けません。','Cannot open folder.'))}
 $('timeline').onclick=$('copyReport').onclick=async e=>{
  const timeline=e.currentTarget.id==='timeline'
  const input=$('reportAt'),ms=input.value?new Date(input.value).getTime():null
  if(!input.validity.valid||ms!==null&&(!Number.isFinite(ms)||ms>Date.now())){msg(tr('過去の日時を指定してください。','Choose a past time.'));return}
  const r=await call(timeline?'timeline':'report',ms)
  if(r?.rows){msg('');showTimeline(r);return}
  msg(r?.ok?tr(r.count+'件をコピーしました。',r.count+' readings copied.'):r?.empty?tr('この時間帯の記録がありません。','No readings for this period.'):tr('記録を読み取れません。','Cannot read the log.'))
 }
 document.body.append(d);d.showModal()
 call('status').then(v=>display(v,true))
 const poll=setInterval(()=>{if(!editing)call('status').then(v=>display(v))},2000)
 d.onclose=()=>{clearInterval(poll);d.remove()}
}
