import {t} from './locale.js'

export function openShortcuts(api){
 const dlg=document.createElement('dialog')
 dlg.id='shortcutDialog'
 dlg.setAttribute('aria-labelledby','shortcutTitle')
 dlg.innerHTML='<header><strong id="shortcutTitle">'+t('ショートカット','Shortcuts')+'</strong><button autofocus aria-label="'+t('閉じる','Close')+'">×</button></header>'+
  '<p>'+t('現在のユーザーにすぐ反映します。リンクを削除しても本体と履歴は残ります。','Changes apply immediately to your Windows account. Removing a shortcut keeps the app and history.')+'</p>'
 dlg.querySelector('button').onclick=()=>dlg.close()
 dlg.addEventListener('close',()=>dlg.remove(),{once:true})
 const states={
  absent:[t('未作成','Not added'),'create',t('作成','Create')],
  present:[t('この版に設定済み','Points to this version'),'remove',t('削除','Remove')],
  previous:[t('以前の版に設定済み','Points to a previous version'),'switch',t('この版に切替','Switch here')],
  duplicate:[t('同名と旧名の両方があり、変更できません','Duplicate shortcuts. No changes made.')],
  conflict:[t('同名のリンクを保護しています','Existing shortcut protected')],
  unsupported:[t('Windows配布版で利用できます','Requires the Windows build')],
  error:[t('操作できませんでした','Action failed'),'status',t('再確認','Retry')]
 }
 states.legacy=states.previous
 states.other=[t('別のAI Usageに設定済み','Points to another AI Usage build'),'switch',t('この版に切替','Switch here')]
 const edition=document.createElement('p')
 api.shortcut('startup','edition').then(kind=>{
   if(!dlg.isConnected||!['single','folder'].includes(kind))return
   edition.textContent=kind==='single'?t('登録先　単体EXE版（保存したEXE）','Target · Standalone EXE'):t('登録先　フォルダー版（Codex Usage.exe）','Target · Folder build (Codex Usage.exe)')
 }).catch(()=>{})
 dlg.append(edition)
 for(const where of ['desktop','startup']){
  const row=document.createElement('div')
  const label=where==='desktop'?t('デスクトップ','Desktop'):t('スタートアップ','Startup')
  row.innerHTML='<div><b>'+label+'</b><span role="status"></span></div><button data-location="'+where+'"></button>'
  const button=row.querySelector('button'),info=row.querySelector('span')
  async function change(action){
   button.disabled=true
   info.textContent=t('確認中…','Checking…')
   let result
   try{result=await api.shortcut(where,action)}catch{}
   const [text,next,title]=states[result]||states.error
   info.textContent=text
   button.hidden=!next
   button.textContent=title||''
   button.setAttribute('aria-label',label+' '+(title||''))
   button.onclick=()=>change(next)
   button.disabled=!next
  }
  dlg.append(row)
  change('status')
 }
 const note=document.createElement('p')
 note.textContent=t('スタートアップに登録すると、Windowsへのサインイン時にAI Usageが起動します。','Startup opens AI Usage when you sign in to Windows.')
 dlg.append(note)
 document.body.append(dlg)
 dlg.showModal()
}
