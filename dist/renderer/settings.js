import {t,english,setLanguage} from './deluxe/locale.js'
import {themeMode,themes,sleepOptions,googleHint} from './deluxe/theme.js'
import {openShortcuts} from './deluxe/shortcuts.js'

const $=selector=>document.querySelector(selector)
const api=window.settings
const providers={codex:'Codex',antigravity:'Antigravity',muse:'Muse Code',grok:'Grok Build'}
document.documentElement.lang=english()?'en':'ja'
$('#language').value=document.documentElement.lang
$('#menuTitle').textContent=t('接続・アカウント設定','Connections & accounts')
$('#menuCancel').title=t('キャンセル','Cancel')
$('#menuCancel').setAttribute('aria-label',$('#menuCancel').title)
$('#menuShortcuts').textContent=t('ショートカット','Shortcuts')+' ›'
$('#menuApply').textContent=t('確定','Apply')
$('#themeLabel').textContent=t('配色','Appearance')
$('#theme').replaceChildren(...themes().map(([v,label])=>new Option(label,v)))
$('#theme').value=themeMode()
$('#powerLabel').textContent=t('スリープ抑止','Keep awake')
$('#sleepMode').replaceChildren(...sleepOptions().map(([v,label])=>new Option(label,v)))
$('#sleepMode').value=localStorage.sleepMode||'off'
$('#connectionHint').textContent=googleHint()
$('.langRow span').textContent=t('言語','Language')
$('.menu-group-label').textContent=t('再ログイン・アカウント切替','Sign in or switch accounts')
$('#app-menu-popover').setAttribute('aria-label',t('接続・アカウント設定','Connections & accounts'))
$('.menu-note').textContent=t('Claude のログインは Claude Code CLI から行います。','Sign in to Claude through Claude Code CLI.')
$('#menu-quit').textContent=t('アプリを終了','Quit AI Usage')
document.title='AI Usage · '+$('#menuTitle').textContent
$('#discard').textContent=t('キャンセル','Cancel')
$('#discard').onclick=$('#menuCancel').onclick=()=>window.close()
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!document.querySelector('dialog[open]'))window.close()
})
$('#menuApply').onclick=async()=>{
  const mode=$('#sleepMode').value
  const saved=await api.sleepMode(mode)
  if(saved?.mode!==mode)return
  localStorage.sleepMode=mode
  localStorage.theme=$('#theme').value
  setLanguage($('#language').value)
  window.close()
}
$('#menuShortcuts').onclick=()=>openShortcuts(api)
$('#menu-check-version').onclick=()=>api.action('update')
$('#menu-auto-install').onclick=()=>api.action('auto')
$('#menu-quit').onclick=()=>api.action('quit')
const buttons=document.querySelectorAll('[data-relogin]')
for(const button of buttons){
  const id=button.dataset.relogin
  button.textContent=providers[id]+t(' に再ログイン',' · Sign in')
  const info=document.createElement('div')
  info.className='menu-note'
  info.setAttribute('role','status')
  info.hidden=true
  button.after(info)
  button.onclick=()=>api.action(info.hidden?'login':'cancel',id)
}
const feedback={
  complete:t('認証が完了しました。残量を再取得します。','Signed in. Refreshing usage.'),
  cancelled:t('認証を中止しました。','Sign-in cancelled.'),
  failed:t('操作を完了できませんでした。CLIの状態をご確認ください。','Could not complete the action. Check the CLI.'),
  missing:t('ログインを開始できません。CLIのインストールと起動設定をご確認ください。','Cannot start sign-in. Check the CLI installation and launch settings.'),
  busy:t('別の処理が進行中です。完了後にもう一度お試しください。','Another operation is in progress. Try again when it finishes.'),
  custom:t('独自の statusLine があるため、設定を保護しました。','Your custom statusLine was left unchanged.'),
  changed:t('Claude の連携設定を更新しました。','Updated Claude integration.')
}
for(const button of [...buttons,$('#menu-claude-toggle')]){
  const note=document.createElement('div')
  note.id='result-'+(button.dataset.relogin||'claude')
  note.setAttribute('role','status')
  note.className='menu-note'
  note.hidden=true
  ;(button.dataset.relogin?button.nextElementSibling:button).after(note)
}
api.onResult((id,kind)=>{
  const note=document.getElementById('result-'+id)
  if(!note)return
  note.textContent=feedback[kind]||''
  note.hidden=!note.textContent
})
api.onState(state=>{
  const check=$('#menu-check-version'),auto=$('#menu-auto-install');
  const activity=state.ui?.updateActivity;
  check.disabled=auto.disabled=Boolean(activity);
  check.textContent=activity==='checking'?t("新版を確認中…","Checking…"):activity==='installing'?t("更新を取得・検証中…","Updating…"):t("アプリの更新を確認","Check for updates");
  auto.hidden=!state.ui?.canAutoUpdate;
  auto.setAttribute('aria-checked',String(Boolean(state.ui?.autoInstall)));
  auto.textContent=t('アプリ更新を自動適用 ','Auto-install ')+(state.ui?.autoInstall?'ON':'OFF');
  const claudeToggle=$('#menu-claude-toggle');
  if(claudeToggle){
    const managed=state.managed;
    claudeToggle.textContent=managed?t('Claude statusLine 連携を解除','Disable Claude statusLine'):t('Claude statusLine 連携を設定','Enable Claude statusLine');
  }
  claudeToggle.onclick=()=>api.action('claude',state.managed)
  for(const button of buttons){
    const id=button.dataset.relogin,login=state.ui.login[id],info=button.nextElementSibling
    button.disabled=activity==='installing'||Boolean(login?.preparing)
    info.hidden=!login?.active
    info.textContent=login?.active?(login.code?t('確認コード　','Code: ')+login.code:
      login.preparing?t('準備中…','Preparing…'):t('ブラウザーで認証してください。','Complete sign-in in your browser.')):''
    button.textContent=providers[id]+(login?.active?t(' の認証を中止',' · Cancel sign-in'):t(' に再ログイン',' · Sign in'))
  }
})
api.action('ready')
$('#language').focus()
