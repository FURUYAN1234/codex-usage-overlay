export const english=()=>localStorage.language==='en'
export const t=(ja,en)=>english()?en:ja
export function bilingual(value){
 if(typeof value!=='string'||!value.includes(' / '))return value
 const split=value.split(' / ')
 if(split.length!==2)return value
 const jp=s=>/[ぁ-んァ-ヶ一-龠]/.test(s)
 if(jp(split[0])===jp(split[1]))return value
 return split.find(s=>jp(s)!==english())
}
export function setLanguage(lang){
 localStorage.language=lang==='en'?'en':'ja'
 document.documentElement.lang=localStorage.language
}
const icons={
 alarm:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20q2 2 4 0M12 2v1',
 refresh:'M20 11a8 8 0 1 0-2 6M20 4v7h-7',
 settings:'M4 5h4m4 0h8M4 12h10m4 0h2M4 19h3m4 0h9M12 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 manual:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 pin:'M8 3h8l-1 8 4 4H5l4-4-1-8M12 15v7'
}
export function modeBar(el,active){
 const ids={standard:['mini-toggle','','deluxe'],mini:['','mini-expand','mini-deluxe'],deluxe:['mini','normal','']}[active]
 el.className='modeBar'
 el.setAttribute('role','group')
 el.setAttribute('aria-label',t('表示モード','Display mode'))
 el.innerHTML=ids.map((id,i)=>'<button type="button" '+(id?'id="'+id+'"':'disabled aria-current="true"')+'>'+t(['小型','標準','デラックス'][i],['Mini','Standard','Deluxe'][i])+'</button>').join('')
}
export function tool(el,kind,showText=false){
 const label={alarm:t('アラーム','Alarms'),manual:t('マニュアル','Manual'),settings:t('設定','Settings'),refresh:t('更新','Refresh'),pin:t('最前面','Always on top')}[kind]
 el.title=label;el.setAttribute('aria-label',label);el.classList.add('commonTool')
 el.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[kind]+'"/></svg>'+(showText?'<span>'+label+'</span>':'')
}
