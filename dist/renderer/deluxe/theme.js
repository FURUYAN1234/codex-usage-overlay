import {t} from './locale.js'
const system=matchMedia('(prefers-color-scheme: dark)')
export const themeMode=()=>['light','dark'].includes(localStorage.theme)?localStorage.theme:'auto'
export const themes=()=>[['auto',t('自動（Windows）','Auto (Windows)')],['light',t('ライト','Light')],['dark',t('ダーク','Dark')]]
export const sleepOptions=()=>[['off',t('オフ（Windowsに従う）','Off · Windows default')],['alarms',t('予約中のみスリープを抑止','Keep awake for alarms')],['display',t('起動中は画面も消さない','Keep display on while running')]]
export const googleHint=()=>t('Google カレンダーはCodex側で接続します。Antigravityと同じGoogleアカウントを選べますが、連携の許可は別です。接続済みなら再入力は不要です。','Connect Google Calendar in Codex. You can choose the Google account used for Antigravity. Calendar requires separate authorization. No new sign-in is needed if connected.')
export function applyTheme(){
 const mode=themeMode()
 document.documentElement.dataset.theme=mode==='auto'?(system.matches?'dark':'light'):mode
}
system.addEventListener('change',applyTheme)
window.addEventListener('storage',e=>{if(e.key==='theme')applyTheme()})
applyTheme()
