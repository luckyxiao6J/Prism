import GenieCover from './GenieCover'
import { playerSpring, playerFlightSpring } from './playerMotion'
import TitleBar from './TitleBar'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useTransform, useReducedMotion } from 'motion/react'
import { ChevronDown, AlignLeft } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
import PlayerBar from './PlayerBar'
import SyncedLyrics from './SyncedLyrics'
import CoverFlow from './CoverFlow'
import CloudyBackdrop from './CloudyBackdrop'
import { useImmersivePalette } from './useImmersivePalette'
import type { CSSProperties } from 'react'
import type { PlaylistTrack } from '../../shared/auth'

type Pose = { x:number; y:number; scale:number; opacity:number }
const resting:Pose = {x:0,y:0,scale:1,opacity:1}

export default function NowPlaying({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const anchor = useRef<HTMLDivElement>(null)
  const [closing,setClosing] = useState(false)
  const [flying,setFlying] = useState(true)
  const [meshFrame,setMeshFrame] = useState({left:0,top:0,width:420,height:420})
  const [origin,setOrigin] = useState<Pose|null>(null)
  const [destination,setDestination] = useState<Pose>(resting)
  const [expanded,setExpanded] = useState(false)
  const [queueOpen,setQueueOpen] = useState(false)
  const [lyricsVisited,setLyricsVisited] = useState(false)
  const reduced = useReducedMotion()
  const progress=useMotionValue(reduced?1:0)
  const liveOpacity=useTransform(progress,[0,.94,1],[0,0,1])
  // Fullscreen background and content enter together only as the sheet lands.
  // While it flies, the actual library and its actual transport stay visible.
  const backgroundOpacity=useTransform(progress,[.86,1],[0,1])
  const chromeOpacity=useTransform(progress,[.86,1],[0,1])
  const queueLength = usePlayerStore(state=>state.playQueue.length)
  const song = usePlayerStore(state=>state.currentSong)
  const [preview,setPreview] = useState<PlaylistTrack|null>(null)
  const displayedSong=preview||song
  const theme=useImmersivePalette(song?.cover||'')
  const stage=useRef<HTMLDivElement>(null)
  const unit=useRef<HTMLDivElement>(null)
  const albumSlot=useRef<HTMLDivElement>(null)
  const controlsSlot=useRef<HTMLDivElement>(null)
  const albumNode=useRef<HTMLElement>(null)
  const [placement,setPlacement]=useState({albumX:0,albumY:0,cover:420,controlsX:0,controlsY:0,controlsWidth:1000})
  const spring=reduced?{duration:0}:playerSpring
  const flightSpring=reduced?{duration:0}:playerFlightSpring
  const toggleLyrics=()=>{setLyricsVisited(true);setExpanded(value=>!value)}

  // Flight uses measured viewport geometry, outside Cover Flow's 3D transforms.
  // No layout projection competes with the carousel or the hover tilt.
  function bottomPose(useSlot=false):Pose {
    const target=(useSlot?albumSlot.current:anchor.current)?.getBoundingClientRect()
    const source=document.querySelector('.library-content .playing-cover')?.getBoundingClientRect()
    if(!target||!source||!target.width)return {x:0,y:400,scale:.2,opacity:0}
    return {x:source.left-target.left,y:source.top-target.top,scale:source.width/target.width,opacity:1}
  }
  function requestClose(){
    if(closing)return
    setDestination(reduced?{...resting,opacity:0}:bottomPose())
    if(anchor.current){const rect=anchor.current.getBoundingClientRect();setMeshFrame({left:rect.left,top:rect.top,width:rect.width,height:rect.height})}
    setFlying(true)
    setClosing(true)
  }
  function finishClose(){dialog.current?.close();onClose()}

  useLayoutEffect(()=>{
    const element=dialog.current!
    const previous=document.activeElement as HTMLElement|null
    element.showModal()
    setOrigin(reduced?resting:bottomPose(true))
    if(albumSlot.current){const rect=albumSlot.current.getBoundingClientRect();setMeshFrame({left:rect.left,top:rect.top,width:rect.width,height:rect.height})}
    closeButton.current?.focus()
    return()=>{element.close();if(previous?.isConnected)previous.focus({preventScroll:true})}
  },[])
  useLayoutEffect(()=>{
    const measure=()=>{
      if(!stage.current||!unit.current||!albumSlot.current||!controlsSlot.current)return
      const base=stage.current.getBoundingClientRect(),slot=albumSlot.current.getBoundingClientRect(),control=controlsSlot.current.getBoundingClientRect()
      const next={albumX:slot.left-base.left,albumY:slot.top-base.top,cover:slot.width,controlsX:control.left-base.left,controlsY:control.top-base.top,controlsWidth:control.width}
      setPlacement(old=>Object.keys(next).every(key=>Math.abs(old[key as keyof typeof old]-next[key as keyof typeof next])<.25)?old:next)
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(unit.current!);observer.observe(albumSlot.current!);observer.observe(controlsSlot.current!)
    window.addEventListener('resize',measure)
    return()=>{observer.disconnect();window.removeEventListener('resize',measure)}
  },[expanded,queueOpen,displayedSong?.name,displayedSong?.artists])
  useEffect(()=>{if(!song)requestClose()},[song])

  useEffect(()=>{
    if(!origin)return
    if(reduced){progress.jump(closing?0:1);if(closing)finishClose();else setFlying(false);return}
    const control=animate(progress,closing?0:1,{...playerFlightSpring,restDelta:.001,restSpeed:.01,onComplete:()=>{if(closing)finishClose();else setFlying(false)}})
    return()=>control.stop()
  },[origin,closing,reduced,progress])

  const reveal={y:closing?6:0}
  return createPortal(<dialog ref={dialog} className="now-playing-dialog" aria-labelledby="now-playing-title"
    onCancel={event=>{event.preventDefault();requestClose()}}>
    <TitleBar/>
    <div data-queue-open={queueOpen} className={`now-playing-surface player-spatial-surface ${expanded?'lyrics-layout':'cover-layout'}`}>
      <motion.div className="player-spatial-background" style={{opacity:backgroundOpacity}}
        transition={{...flightSpring,delay:reduced||closing?0:.05}} aria-hidden="true">
        <div className="now-playing-backdrop" data-cover={song?.cover} data-reason="playing"><CloudyBackdrop palette={theme.palette} status={theme.status}/><div className="now-playing-blur"/></div>
        <div className="now-playing-noise"/>
      </motion.div>
      <motion.header className="now-playing-header" style={{opacity:chromeOpacity}} initial={{y:6}} animate={reveal}
        transition={{...flightSpring,delay:reduced||closing?0:.1}} inert={closing}>
        <button ref={closeButton} type="button" className="now-playing-icon" aria-label="收起播放页" title="收起播放页 · Esc" onClick={requestClose}><ChevronDown size={24}/></button>
        <h2 id="now-playing-title" className="sr-only">正在播放</h2>
        <button type="button" className="now-playing-icon" aria-label={expanded?'隐藏歌词':'显示歌词'} aria-pressed={expanded} title={expanded?'返回封面模式':'显示歌词'} onClick={toggleLyrics}><AlignLeft size={21}/></button>
      </motion.header>
      <div ref={stage} className="now-playing-stage night-stage" inert={closing}>
        <div ref={unit} className="player-unit-grid">
          <div className="player-album-slot" aria-hidden="true" inert>
            <div ref={albumSlot} className="player-cover-slot"/>
            <div className="player-slot-metadata"><h3>{displayedSong?.name||'尚未播放'}</h3><p>{displayedSong?.artists||'选择一首歌，开启旅程'}</p></div>
          </div>
          <div ref={controlsSlot} className="player-controls-slot" aria-hidden="true"/>
          <motion.section id="now-playing-lyrics" className="now-playing-lyrics night-lyrics" aria-label="歌曲歌词" aria-hidden={!expanded||closing} inert={!expanded||closing} initial={false}
            style={{pointerEvents:expanded&&!closing?'auto':'none'}} animate={{opacity:expanded&&!closing?1:0,x:reduced?0:expanded?0:36}} transition={spring}>
            {song&&lyricsVisited&&<SyncedLyrics key={song.id} songId={song.id} visible={expanded&&!closing}/>}
          </motion.section>
        </div>
        <motion.section ref={albumNode} className="now-playing-album night-album" initial={false}
          style={{'--cover-size':placement.cover+'px'} as CSSProperties}
          animate={{x:placement.albumX,y:placement.albumY,scale:1}} transition={spring}>
          <motion.div ref={anchor} layout transition={spring} className="cover-flight-anchor">
            <motion.div className="cover-live" style={{opacity:liveOpacity}}>
              {queueLength?<CoverFlow sharedCover={false} expanded={expanded} onToggle={toggleLyrics} onPreview={setPreview}/>:<button className="empty-queue-cover" onClick={toggleLyrics} aria-label="切换歌词视图">{song?.cover&&<img src={song.cover} alt={song.name}/>}</button>}
            </motion.div>
          </motion.div>
          <motion.div layout="position" transition={spring} className="now-playing-metadata" style={{opacity:chromeOpacity}}>
            <h3>{displayedSong?.name||'尚未播放'}</h3><p>{displayedSong?.artists||'选择一首歌，开启旅程'}</p>
          </motion.div>
        </motion.section>
        <motion.div className="now-playing-controls" initial={false}
          style={{opacity:chromeOpacity,width:placement.controlsWidth}}
          animate={{x:placement.controlsX,y:placement.controlsY}} transition={spring} inert={closing}>
          <PlayerBar variant="immersive" lyricsMode={expanded} layoutKey={expanded+':'+placement.controlsWidth} onQueueOpenChange={setQueueOpen}/>
        </motion.div>
      </div>
    </div>
    <AnimatePresence initial={false}>
      {origin&&flying&&displayedSong?.cover&&<GenieCover key="genie-cover" progress={progress} origin={closing?destination:origin} width={meshFrame.width} height={meshFrame.height} left={meshFrame.left} top={meshFrame.top} cover={displayedSong.cover}/>}
    </AnimatePresence>
  </dialog>,document.body)
}
