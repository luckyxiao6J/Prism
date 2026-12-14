import { floatingGlassPanelClassName } from './glassPanel'
import PlatformBadge from './PlatformBadge'
import PlayingNextPanel from './PlayingNextPanel'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Check, ListMusic, X } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
import { useQueueLayoutStore } from './useQueueLayoutStore'
import { sourceOrder } from '../../shared/search'
import type { MusicSource } from '../../shared/search'
import type { PlaybackQuality } from '../../shared/auth'
const names: Record<MusicSource,string> = { netease:'网易云音乐',qq:'QQ 音乐',kugou:'酷狗音乐',spotify:'Spotify',apple:'Apple Music' }
const qualities: [PlaybackQuality,string][] = [['standard','标准'],['exhigh','极高'],['lossless','无损']]
export default function PlayerTools({ onQueueOpenChange }: { onQueueOpenChange?: (open: boolean) => void } = {}) {
 const [panel,setPanel] = useState<'source'|'queue'|null>(null), [message,setMessage] = useState('')
 const tools = useRef<HTMLDivElement>(null), surface = useRef<HTMLElement>(null), timer = useRef<ReturnType<typeof setTimeout>|null>(null), active = useRef(true)
 const song = usePlayerStore(s=>s.currentSong), quality = usePlayerStore(s=>s.quality), loading = usePlayerStore(s=>s.isLoading), currentSource = usePlayerStore(s=>s.currentSource)
 const docked = useQueueLayoutStore(state=>state.docked)
 const [inPlayer,setInPlayer] = useState(false)
 useLayoutEffect(()=>{setInPlayer(!!tools.current?.closest('.now-playing-dialog'))},[])
 const toggleQueue=()=>{
  if(tools.current?.closest('.now-playing-dialog'))setPanel(value=>value==='queue'?null:'queue')
  else {setPanel(null);const state=useQueueLayoutStore.getState();state.setDocked(!state.docked)}
 }
 useLayoutEffect(()=>{onQueueOpenChange?.(panel==='queue')},[panel,onQueueOpenChange])
 const reduced = useReducedMotion()
 const notify = (value: string) => { if (!active.current) return; if(timer.current)clearTimeout(timer.current);setMessage(value);timer.current=setTimeout(()=>setMessage(''),5000) }
 useEffect(()=>{active.current=true;return()=>{active.current=false;if(timer.current)clearTimeout(timer.current)}},[])
 useEffect(()=>{
  if(!panel)return
  const trigger = tools.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')
  const frame=requestAnimationFrame(()=>surface.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus())
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setPanel(null)}}
  document.addEventListener('keydown',key,true)
  return()=>{cancelAnimationFrame(frame);document.removeEventListener('keydown',key,true);trigger?.focus({preventScroll:true})}
 },[panel])
 const switchSource=async(source:MusicSource)=>{
  const state=usePlayerStore.getState(), current=state.currentSong
  if(!current)return
  if(source==='spotify'||source==='apple'){
   notify(names[source]+' 因版权加密，暂不支持内置播放，即将打开官方页面。')
   try{const result=await window.musicAuth.openMusicSource(source,current.name+' '+current.artists);if(!result.ok)notify(result.error)}catch{notify('打开官方页面失败。')}
   return
  }
  const available=current.availableSources?.[source]
  if(source!=='netease'||available?.demo){notify(names[source]+' 音源尚未接入，当前为演示数据。');return}
  if(source===state.currentSource){notify('当前正在使用网易云音源。');return}
 }
 const host=tools.current?.closest('.now-playing-dialog')||document.body
 return <div ref={tools} className="player-tools">
  <button className="transport-button source-quality-trigger" type="button" aria-label="音源与音质" aria-haspopup="dialog" aria-expanded={panel==='source'} disabled={!song} onClick={()=>setPanel(value=>value==='source'?null:'source')}><PlatformBadge source={currentSource} decorative /></button>
  <button className="transport-button queue-trigger" type="button" aria-label="待播清单" aria-haspopup="dialog" aria-expanded={inPlayer ? panel==='queue' : docked} onClick={toggleQueue}><ListMusic size={18}/></button>
  {createPortal(<AnimatePresence>{panel&&<motion.div key={panel} className="player-panel-layer" data-panel={panel} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:.15}}>
   {panel==='source'&&<button className="player-panel-dismiss" aria-label="关闭播放面板" onClick={()=>setPanel(null)}/>}
   {panel==='source'?<motion.section ref={surface} className={'player-action-sheet '+floatingGlassPanelClassName} role="dialog" aria-label="音源与音质设置" initial={{y:reduced?0:24}} animate={{y:0}} exit={{y:reduced?0:16}} transition={{type:'spring',stiffness:280,damping:30}}>
    <header><strong>播放设置</strong><button aria-label="关闭音源与音质" onClick={()=>setPanel(null)}><X size={17}/></button></header>
    <div className="player-sheet-columns"><section><h3>音源切换</h3>{sourceOrder.filter(source=>source==='netease'||song?.availableSources?.[source]).map(source=><button className="sheet-option" key={source} onClick={()=>void switchSource(source)} aria-pressed={currentSource===source}><PlatformBadge source={source} /><span>{names[source]}</span>{song?.availableSources?.[source]?.demo&&<small>演示</small>}{source===currentSource&&<Check size={14}/>}</button>)}</section>
    <section><h3>音质选择</h3>{qualities.map(([value,label])=><button key={value} className="sheet-option" disabled={loading} aria-pressed={quality===value} onClick={async()=>{await usePlayerStore.getState().setQuality(value);const error=usePlayerStore.getState().playbackError;if(error)notify(error)}}><span>{label}</span>{quality===value&&<Check size={14}/>}</button>)}<p>可用音质取决于版权与账号权限。</p></section></div>
   </motion.section>:<PlayingNextPanel panelRef={surface} reduced={!!reduced} onClose={()=>setPanel(null)} />}
  </motion.div>}</AnimatePresence>,host)}
  {message&&createPortal(<div className={'music-toast '+floatingGlassPanelClassName} role="status">{message}</div>,host)}
 </div>
}
