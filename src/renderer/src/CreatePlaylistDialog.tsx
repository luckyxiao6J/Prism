import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import PlatformBadge from './PlatformBadge'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Folder } from 'lucide-react'
import TitleBar from './TitleBar'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import { createPlaylistRouter } from './createPlaylistRouter'
import { playlistSources } from '../../shared/playlists'
import type { CreatedPlaylist, PlaylistSource } from '../../shared/playlists'
const labels:Record<PlaylistSource,string>={local:'本地',netease:'网易云音乐',qq:'QQ音乐',kugou:'酷狗音乐',spotify:'Spotify',apple:'Apple Music'}
function DestinationIcon({source}:{source:PlaylistSource}){return source==='local'?<Folder size={15} strokeWidth={1.5} aria-hidden="true"/>:<PlatformBadge source={source} decorative />}
export default function CreatePlaylistDialog({onClose,onCreated,refreshCloud}:{onClose:()=>void;onCreated:(result:CreatedPlaylist)=>void;refreshCloud:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),button=useRef<HTMLButtonElement>(null),region=useRef<HTMLDivElement>(null),menu=useRef<HTMLDivElement>(null)
 const busy=useRef(false),alive=useRef(true),request=useRef<AbortController|null>(null),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const [name,setName]=useState(''),[menuOpen,setMenuOpen]=useState(false),[submitting,setSubmitting]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('')
 const source=useLocalPlaylistStore(state=>state.source),setSource=useLocalPlaylistStore(state=>state.setSource)
 const menuId=useId(),titleId=useId()
 const reduced=!!useReducedMotion()
 const dismissedOnBackdrop=useRef(false)
 const cancel=()=>{if(busy.current&&source==='netease')return;request.current?.abort();onClose()}
 useLayoutEffect(()=>{
  alive.current=true;const previous=document.activeElement as HTMLElement|null,element=dialog.current!
  element.showModal();input.current?.focus()
  return()=>{alive.current=false;request.current?.abort();if(toastTimer.current)clearTimeout(toastTimer.current);element.close();if(previous?.isConnected)previous.focus({preventScroll:true})}
 },[])
 useEffect(()=>{
  if(!menuOpen)return
  const outside=(event:PointerEvent)=>{if(!region.current?.contains(event.target as Node)){dismissedOnBackdrop.current=event.target===dialog.current;setMenuOpen(false)}}
  document.addEventListener('pointerdown',outside)
  return()=>document.removeEventListener('pointerdown',outside)
 },[menuOpen])
 return <dialog ref={dialog} className="create-playlist-dialog fixed inset-0 items-center justify-center [&::backdrop]:bg-black/40 [&::backdrop]:backdrop-blur-md" aria-labelledby={titleId} onCancel={event=>{event.preventDefault();if(menuOpen){setMenuOpen(false);button.current?.focus()}else cancel()}} onClick={event=>{if(event.target===event.currentTarget){if(menuOpen||dismissedOnBackdrop.current){dismissedOnBackdrop.current=false;setMenuOpen(false);return}cancel()}}}>
  <TitleBar/>
  <form className={'create-playlist-card playlist-adapter-card relative w-[400px] flex flex-col overflow-visible '+floatingGlassPanelClassName} aria-busy={submitting} onSubmit={async event=>{
   event.preventDefault();if(busy.current)return
   if(!name.trim()){setError('请输入歌单名称。');input.current?.focus();return}
   busy.current=true;setSubmitting(true);setMenuOpen(false);setError('');request.current=new AbortController()
   try{
    const result=await createPlaylistRouter({name,source},{signal:request.current.signal,refreshCloud})
    if(!alive.current)return
    if(result.kind==='pending'){setToast(result.message);if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4000)}else onCreated(result)
   }catch(reason){if(alive.current&&!(reason instanceof DOMException&&reason.name==='AbortError'))setError(reason instanceof Error?reason.message:'创建失败，请稍后重试。')}
   finally{busy.current=false;if(alive.current)setSubmitting(false)}
  }}>
   <div className="playlist-dialog-content px-6">
   <header><h2 id={titleId}>新建歌单</h2></header>
   <label className="sr-only" htmlFor="playlist-name">歌单名称</label><input ref={input} id="playlist-name" className={'rounded-lg '+glassPanelClassName} value={name} onChange={event=>setName(event.target.value)} maxLength={40} placeholder="歌单名称" disabled={submitting} aria-describedby={error?'create-playlist-error':undefined}/>
   <div ref={region} className="relative w-full">
    <button ref={button} type="button" className={'playlist-destination-trigger '+glassPanelClassName} disabled={submitting} aria-label={'保存位置：'+labels[source]} aria-haspopup="menu" aria-expanded={menuOpen} aria-controls={menuId} onClick={()=>setMenuOpen(value=>!value)} onKeyDown={event=>{if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setMenuOpen(true)}}}><DestinationIcon source={source}/><span>{labels[source]}</span><ChevronDown size={13} strokeWidth={1.5}/></button>
    <AnimatePresence initial={false}>{menuOpen&&<motion.div key="playlist-destination-menu" className="playlist-menu-reveal"
     initial={{height:0,opacity:0,marginTop:0}} animate={{height:'auto',opacity:1,marginTop:8,pointerEvents:'auto'}}
     exit={{height:0,opacity:0,marginTop:0,pointerEvents:'none',transition:{duration:reduced?0:.14,ease:[.4,0,.2,1]}}}
     transition={reduced?{duration:0}:{type:'spring',stiffness:300,damping:28}}
     onAnimationComplete={()=>{if(button.current?.getAttribute('aria-expanded')==='true')menu.current?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus({preventScroll:true})}}
     ><div ref={menu} id={menuId} data-playlist-menu="" className={'w-full rounded-xl flex flex-col overflow-y-auto [&::-webkit-scrollbar]:hidden '+floatingGlassPanelClassName} role="menu" aria-label="保存位置" onKeyDown={event=>{
     if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setMenuOpen(false);button.current?.focus();return}
     if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return
     event.preventDefault();const options=[...menu.current!.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')],index=options.indexOf(document.activeElement as HTMLButtonElement)
     options[event.key==='Home'?0:event.key==='End'?options.length-1:(index+(event.key==='ArrowUp'?-1:1)+options.length)%options.length]?.focus()
    }}>{playlistSources.map(item=><button key={item} type="button" role="menuitemradio" aria-checked={source===item} onClick={()=>{setSource(item);setMenuOpen(false);button.current?.focus()}}><DestinationIcon source={item}/><span>{labels[item]}</span>{source===item&&<Check size={13} strokeWidth={1.5}/>}</button>)}</div></motion.div>}</AnimatePresence>
   </div>
   {error&&<p id="create-playlist-error" className="create-playlist-error" role="alert">{error}</p>}
   <footer className="mt-auto"><button className={glassPanelClassName} type="button" disabled={submitting&&source==='netease'} onClick={cancel}>取消</button><button className={glassPanelClassName} type="submit" disabled={submitting||!name.trim()}>{submitting?'正在创建…':'创建'}</button></footer>
   </div>
  </form>
  {toast&&<div className={'music-toast '+floatingGlassPanelClassName} role="status" aria-live="polite">{toast}</div>}
 </dialog>
}
