import { useEffect, useId, useRef } from 'react'
import type { CSSProperties } from 'react'
import { Check, X } from 'lucide-react'
import { useThemeStore } from './useThemeStore'
import { buildCoverTheme, coverThemeVariables, themeModeLabels, themeModes } from './coverTheme'
import AppleSwitch from './AppleSwitch'
import { usePlaybackSettings } from './usePlaybackSettings'
import DesktopLyricSettings from './DesktopLyricSettings'
import { floatingGlassPanelClassName } from './glassPanel'
const descriptions={cover:'封面里的颜色，化作连续的柔和环境光。',nebula:'跟随封面色，让柔光色团缓慢流动。'}
export default function AppearanceSettings({onClose}:{onClose:()=>void}){
 const smartTransition=usePlaybackSettings(state=>state.smartTransition)
 const setSmartTransition=usePlaybackSettings(state=>state.setSmartTransition)
 const dialog=useRef<HTMLDialogElement>(null),title=useId()
 const mode=useThemeStore(s=>s.mode),palette=useThemeStore(s=>s.palette),setMode=useThemeStore(s=>s.setMode)
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null
  dialog.current?.showModal()
  dialog.current?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus()
  return()=>{dialog.current?.close();if(previous?.isConnected)previous.focus({preventScroll:true})}
 },[])
 return <dialog ref={dialog} className="appearance-dialog" aria-labelledby={title} onCancel={event=>{event.preventDefault();onClose()}} onClick={event=>{if(event.target===event.currentTarget)onClose()}}>
  <section className={'appearance-sheet '+floatingGlassPanelClassName}>
   <header><div><p>设置</p><h2 id={title}>外观</h2></div><button type="button" className="appearance-close" onClick={onClose} aria-label="关闭外观设置"><X size={20}/></button></header>
   <p className="appearance-description">选择你的音乐氛围。封面色会随当前歌曲或歌单变化。</p>
   <div className="appearance-options" role="radiogroup" aria-label="主题模式" onKeyDown={event=>{
    if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(event.key))return
    event.preventDefault()
    const index=themeModes.indexOf(mode),count=themeModes.length,next=event.key==='Home'?0:event.key==='End'?count-1:(index+(['ArrowLeft','ArrowUp'].includes(event.key)?count-1:1))%count
    setMode(themeModes[next]);dialog.current?.querySelector<HTMLButtonElement>(`[data-theme-choice=${themeModes[next]}]`)?.focus()
   }}>{themeModes.map(value=><button type="button" role="radio" aria-checked={mode===value} tabIndex={mode===value?0:-1} data-theme-choice={value} key={value} onClick={()=>setMode(value)}>
    <span className="appearance-preview" data-mode={value} style={coverThemeVariables(buildCoverTheme(palette,value)) as CSSProperties}><span className="appearance-preview-light"/><span className="appearance-preview-cloud"/><span className="appearance-preview-sidebar"/><span className="appearance-preview-cover"/><span className="appearance-preview-line"/><span className="appearance-preview-player"/></span>
    <span className="appearance-option-heading"><strong>{themeModeLabels[value]}</strong><span className="appearance-selected" aria-hidden="true">{mode===value&&<Check size={13}/>}</span></span><span className="appearance-option-description">{descriptions[value]}</span>
   </button>)}</div>
   <fieldset className="desktop-lyric-settings playback-settings"><legend>播放</legend>
    <AppleSwitch label="智能过渡" checked={smartTransition} onChange={setSmartTransition}/>
    <small>自动换曲时提前缓冲，并根据曲长平滑衔接。</small>
   </fieldset>
   <DesktopLyricSettings/>
  </section>
 </dialog>
}
