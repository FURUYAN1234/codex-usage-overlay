import {t,english} from './locale.js'
const fmt=(v,unit='',places=0)=>Number.isFinite(v)?v.toFixed(places)+unit:'—'
const size=v=>Number.isFinite(v)?fmt(v/2**30,' GiB',1):'—'
const rate=v=>Number.isFinite(v)?v>=1048576?fmt(v/1048576,' MiB/s',1):v>=1024?fmt(v/1024,' KiB/s',1):v+' B/s':'—'
const duration=ms=>ms==null?'—':ms>=3600000?Math.floor(ms/3600000)+'h '+Math.floor(ms%3600000/60000)+'m':ms>=60000?Math.floor(ms/60000)+'m '+Math.floor(ms%60000/1000)+'s':fmt(ms/1000,'s',1)
const percent=s=>s?.completed+s?.failed>0?fmt(100*s.completed/(s.completed+s.failed),'%',1):'—'
const dual=(a,b)=>a+' / '+b

export function performanceRow(v){
 return [[t('完了率','Success'),percent(v?.status)],[t('中央値','Median'),duration(v?.median)],['P95',duration(v?.p95)]]
}
export function telemetryRow(sys){
 const drive=sys?.drives.find(d=>d.letter===sys.system)
 return [[t('受信 ↓','Down ↓'),rate(sys?.rx)],[t('送信 ↑','Up ↑'),rate(sys?.tx)],[t('プロセス','Processes'),fmt(sys?.processes)],[(sys?.system||'')+t(' 空き',' free'),size(drive?.free)]]
}
export function pcDetails(state,item,hm){
 const p=state.pc,s=state.system,g=p?.gpu,c=p?.cpu
 if(!p)return t('計測中…','Reading sensors…')
 const sub=(title,html)=>'<div class="detailBlock"><h3>'+title+'</h3>'+html+'</div>'
 const driveInfo=s?.drives.map(d=>{
  const used=100*(1-d.free/d.size)
  return item(d.letter+'　'+fmt(used,'%',1),size(d.free)+t(' 空き',' free'),size(d.size)+t(' 合計',' total'))+'<div class="diskTrack"><div style="width:'+used+'%;background:'+(used>90?'#f9b272':'var(--cyan)')+'"></div></div>'
 }).join('')||'—'
 return '<div class="detailGrid">'+sub('GPU',item(g?.name||'—',fmt(g?.load,'%',2),t('ドライバー ','Driver ')+(g?.driver||'—'))+
 item(t('VRAM 空き','VRAM available'),g?.used!=null&&g?.total?size((g.total-g.used)*1048576):'—')+
 item(t('メモリ稼働率','Memory activity'),fmt(g?.bandwidth,'%'))+
 item(t('GPU / メモリ','GPU / memory'),dual(fmt(g?.mhz,' MHz'),fmt(g?.memClock,' MHz')))+
 item(t('電力 / 上限','Power / limit'),dual(fmt(g?.power,' W'),fmt(g?.limit,' W')))+
 item(t('温度 / ファン','Temp / fan'),dual(fmt(g?.temp,' °C'),fmt(g?.fan,'%'))))+
 sub(t('システム','System'),item(s?.os||'Windows',fmt(c?.load,'%',2),c?.name)+
 item(t('コア / スレッド','Cores / threads'),dual(fmt(s?.cores),fmt(c?.threads)))+
 item(t('RAM 空き / 合計','RAM free / total'),dual(size(p.mem.total-p.mem.used),size(p.mem.total)))+
 item(t('プロセス数','Processes'),fmt(s?.processes))+
 item(t('連続稼働','Uptime'),duration(p.up*1000))+
 item(t('センサー更新','Sensors updated'),hm(p.at)))+
 sub(t('固定ドライブ','Fixed drives'),driveInfo)+
 sub(t('データ転送','Throughput'),item(t('ディスク読込','Disk read'),rate(s?.read))+item(t('ディスク書込','Disk write'),rate(s?.write))+
 item(t('ネット受信','Network RX'),rate(s?.rx))+item(t('ネット送信','Network TX'),rate(s?.tx))+
 item(t('物理回線の合計速度','Physical link speed'),s?.speed?fmt(s.speed/1e6,' Mbps'):'—')+
 item(t('転送量の更新','I/O updated'),s?hm(s.at):'—'))+
 '</div><p>'+t('PC全体の計測値です。通信速度は接続中の物理アダプターの合計です。初回計測中と取得できない値は「—」で表示します。','System-wide readings. Network rates cover active physical adapters. A dash indicates a pending or unavailable reading.')+'</p>'
}
export function runDetails(v,item,providers){
 if(!v)return t('実行履歴を取得できません','Run history unavailable')
 return performanceRow(v).map(([name,value])=>item(name,value)).join('')+
 item(t('時間を計測できた完了分','Timed completions'),v.timed)+
 '<p>'+t('完了率は完了と失敗の合計に占める完了の割合です。中央値とP95は完了した処理の開始から終了までの時間です。ツールや入力の待ち時間を含みます。','Success is completed runs divided by completions plus failures. Median and P95 measure completed runs from start to finish, including tools and waits.')+'</p>'+
 v.drivers.map(([key,s])=>item(providers[({cursor:'grok',claudeAgent:'claude'})[key]||key]?.[0]||key,percent(s),[t('完了','Done'),t('失敗','Failed'),t('中断','Stopped'),t('実行中','Running')].map((x,i)=>x+' '+[s.completed,s.failed,s.interrupted,s.running][i]).join(' · '))).join('')
}

export function ioRow(s,g){
 return [[t('読込','Disk read'),rate(s?.read)],[t('書込','Disk write'),rate(s?.write)],[t('メモリ負荷','Mem busy'),fmt(g?.bandwidth,'%')],[t('電力上限','Power cap'),fmt(g?.limit,' W')]]
}
