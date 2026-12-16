import GenieCover from './GenieCover'
import { rectangularFlight, type FlightQuad } from './playerFlightGeometry'
import { useReducedMotionPreference } from './useReducedMotionPreference'
import { playerFlightSpring } from './playerMotion'
import TitleBar from './TitleBar'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from 'motion/react'
import { ChevronDown, AlignLeft } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
import PlayerPlaylistButton from './PlayerPlaylistButton'
import type { PlaylistMenuContext } from './AddToPlaylistMenu'
import PlayerBar from './PlayerBar'
import SyncedLyrics from './SyncedLyrics'
import CoverFlow from './CoverFlowScene'
import ThemeAtmosphere from './ThemeAtmosphere'
import type { CSSProperties } from 'react'
import type { PlaylistTrack } from '../../shared/auth'

type Pose = { x:number; y:number; scale:number; scaleY?:number; opacity:number }
const coverCanvasSize = 420
const layoutMotion = { duration: .26, ease: [.2, .75, .25, 1] as const }
const noMotion = { duration: 0 }
const resting:Pose = {x:0,y:0,scale:1,opacity:1}

export default function NowPlaying({ onClose, playlistMenu }: { onClose: () => void; playlistMenu?: PlaylistMenuContext }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const anchor = useRef<HTMLDivElement>(null)
  const [closing,setClosing] = useState(false)
  const wingAngle=useMotionValue(0)
  const [flying,setFlying] = useState(true)
  const [meshFrame,setMeshFrame] = useState({left:0,top:0,width:420,height:420})
  const [flightSurface,setFlightSurface]=useState<FlightQuad>()
  const [flightCover,setFlightCover]=useState<string>()
  const [origin,setOrigin] = useState<Pose|null>(null)
  const [destination,setDestination] = useState<Pose>(resting)
  const [expanded,setExpanded] = useState(false)
  const [queueOpen,setQueueOpen] = useState(false)
  const [wide,setWide] = useState(() => window.innerWidth >= 1280)
  useEffect(() => { const update = () => setWide(window.innerWidth >= 1280); window.addEventListener('resize',update); return () => window.removeEventListener('resize',update) }, [])
  const [lyricsVisited,setLyricsVisited] = useState(false)
  const reduced = useReducedMotionPreference()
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
  const stage=useRef<HTMLDivElement>(null)
  const unit=useRef<HTMLDivElement>(null)
  const albumSlot=useRef<HTMLDivElement>(null)
  const controlsSlot=useRef<HTMLDivElement>(null)
  const lyricsSlot=useRef<HTMLDivElement>(null)
  const [placement,setPlacement]=useState({albumX:0,albumY:0,cover:420,controlsX:0,controlsY:0,controlsWidth:1000,lyricsX:0,lyricsY:0,lyricsWidth:600,lyricsHeight:600})
  const layoutTransition = reduced || !origin || flying ? noMotion : layoutMotion
  const flightSpring=reduced?{duration:0}:playerFlightSpring
  const toggleLyrics = useCallback(() => setExpanded(value => !value), [])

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
    if(flying&&!reduced){setDestination(origin||bottomPose(true));setClosing(true);return}
    const points=[...(anchor.current?.querySelectorAll<HTMLElement>('.cover-flow-object [data-cover-corner]')||[])].map(node=>{const r=node.getBoundingClientRect();return{x:r.left,y:r.top}})
    const rect=anchor.current?.getBoundingClientRect()
    const source=document.querySelector('.library-content .playing-cover')?.getBoundingClientRect()
    if(rect&&source){
      const left=points.length===4?Math.min(...points.map(p=>p.x)):rect.left,top=points.length===4?Math.min(...points.map(p=>p.y)):rect.top
      const width=points.length===4?Math.max(...points.map(p=>p.x))-left:rect.width,height=points.length===4?Math.max(...points.map(p=>p.y))-top:rect.height
      setMeshFrame({left,top,width,height})
      setFlightSurface(points.length===4?points.map(p=>({x:p.x-left,y:p.y-top})) as FlightQuad:rectangularFlight(width,height))
      setDestination({x:source.left-left,y:source.top-top,scale:source.width/width,scaleY:source.height/height,opacity:1})
      setFlightCover(anchor.current?.querySelector<HTMLImageElement>('.cover-flow-object .now-playing-artwork img')?.src||displayedSong?.cover)
    }else setDestination(bottomPose())
    setFlying(true)
    setClosing(true)
  }
  const folded=expanded&&queueOpen&&wide
  const lyricPadding=Math.min(32,Math.max(16,window.innerWidth*.02))
  const lyricInset = queueOpen ? 0 : -12
  useEffect(()=>{
    const control=animate(wingAngle,folded&&!reduced?36:0,layoutTransition)
    return()=>control.stop()
  },[folded,reduced,wingAngle,layoutTransition])
  useEffect(() => {
    if (!expanded) { setLyricsVisited(false); return }
    const timer = window.setTimeout(() => setLyricsVisited(true), layoutTransition.duration * 1000)
    return () => window.clearTimeout(timer)
  }, [expanded, layoutTransition])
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
      const height=stage.current.clientHeight+'px'
      if(stage.current.style.getPropertyValue('--stage-height')!==height)stage.current.style.setProperty('--stage-height',height)
      const base=stage.current.getBoundingClientRect(),slot=albumSlot.current.getBoundingClientRect(),control=controlsSlot.current.getBoundingClientRect()
      const lyrics=lyricsSlot.current?.getBoundingClientRect()
      const next={albumX:slot.left-base.left,albumY:slot.top-base.top,cover:slot.width,controlsX:control.left-base.left,controlsY:control.top-base.top,controlsWidth:control.width,lyricsX:lyrics?lyrics.left-base.left:0,lyricsY:lyrics?lyrics.top-base.top:0,lyricsWidth:lyrics?.width||600,lyricsHeight:lyrics?.height||600}
      setPlacement(old=>Object.keys(next).every(key=>Math.abs(old[key as keyof typeof old]-next[key as keyof typeof next])<.25)?old:next)
    }
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(stage.current!);observer.observe(unit.current!);observer.observe(albumSlot.current!);observer.observe(controlsSlot.current!)
    if(lyricsSlot.current)observer.observe(lyricsSlot.current)
    window.addEventListener('resize',measure)
    return()=>{observer.disconnect();window.removeEventListener('resize',measure)}
  },[expanded,queueOpen,wide])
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
    <div data-queue-open={queueOpen} data-closing={closing} className={`now-playing-surface player-spatial-surface ${expanded?'lyrics-layout':'cover-layout'}`}>
      <motion.div className="player-spatial-background" style={{opacity:backgroundOpacity}}
        transition={{...flightSpring,delay:reduced||closing?0:.05}} aria-hidden="true">
        <div className="now-playing-backdrop" data-cover={song?.cover} data-reason="playing"><ThemeAtmosphere/></div>
        <div className="now-playing-noise"/>
      </motion.div>
      <motion.header className="now-playing-header" style={{opacity:chromeOpacity}} initial={{y:6}} animate={reveal}
        transition={{...flightSpring,delay:reduced||closing?0:.1}} inert={closing}>
        <button ref={closeButton} type="button" className="now-playing-icon" aria-label="收起播放页" title="收起播放页 · Esc" onClick={requestClose}><ChevronDown size={24}/></button>
        <h2 id="now-playing-title" className="sr-only">正在播放</h2>
        <button type="button" className="now-playing-icon" aria-label={expanded?'隐藏歌词':'显示歌词'} aria-pressed={expanded} title={expanded?'返回封面模式':'显示歌词'} onClick={toggleLyrics}><AlignLeft size={21}/></button>
      </motion.header>
      <motion.div className="player-corner-tools" role="group" aria-label="歌词与待播清单" style={{opacity:chromeOpacity}} inert={closing}/>
      <motion.div ref={stage} style={{opacity:closing?chromeOpacity:1}} data-fold-space={expanded&&wide} className="now-playing-stage night-stage" inert={closing}>
        <div ref={unit} className="player-unit-grid">
          <div className="player-album-slot" aria-hidden="true" inert>
            <div ref={albumSlot} className="player-cover-slot"/>
            <div className="player-slot-metadata"><h3>{displayedSong?.name||'尚未播放'}</h3><p>{displayedSong?.artists||'选择一首歌，开启旅程'}</p></div>
          </div>
          <div ref={controlsSlot} className="player-controls-slot" aria-hidden="true"/>
          <div ref={lyricsSlot} className="player-lyrics-slot" aria-hidden="true" inert/>
        </div>
        <motion.section id="now-playing-lyrics" className="now-playing-lyrics night-lyrics lyrics-live-column" aria-label="歌曲歌词" aria-hidden={!expanded||closing} inert={!expanded||closing} initial={false}
          style={{pointerEvents:expanded&&!closing?'auto':'none',width:placement.lyricsWidth,height:placement.lyricsHeight,paddingInlineStart:lyricPadding}} animate={{opacity:expanded&&!closing?1:0,x:placement.lyricsX+lyricInset-(folded?lyricPadding/2:0),y:placement.lyricsY}} transition={layoutTransition}>
          {song&&(lyricsVisited?<SyncedLyrics key={song.id} songId={song.id} visible={expanded&&!closing} centered={expanded&&queueOpen&&wide}/>:expanded?<p className="lyrics-status" role="status">正在加载歌词…</p>:null)}
        </motion.section>
        <motion.div className="player-left-wing" data-folded={folded} initial={false}
          style={{height:expanded?placement.controlsY-placement.albumY+184:placement.cover+126,rotateY:wingAngle,transformOrigin:'0 50%'}}
          animate={{x:placement.albumX,y:placement.albumY}} transition={layoutTransition}>
        <section className="now-playing-album night-album" style={{'--cover-size':placement.cover+'px'} as CSSProperties}>
          <div style={{height:placement.cover}}>
          <motion.div ref={anchor} className="cover-flight-anchor" initial={false}
            style={{width:coverCanvasSize,height:coverCanvasSize,transformOrigin:'top left'}}
            animate={{scale:placement.cover/coverCanvasSize}} transition={layoutTransition}>
            <div className="cover-wing"><motion.div className="cover-live" style={{opacity:closing?0:liveOpacity}}>
              {queueLength?<CoverFlow sharedCover={false} expanded={expanded} tiltLimit={reduced?0:folded?3:8} onToggle={toggleLyrics} onPreview={setPreview}/>:<button className="empty-queue-cover" onClick={toggleLyrics} aria-label="切换歌词视图">{song?.cover&&<img src={song.cover} alt={song.name}/>}</button>}
            </motion.div>
          </div></motion.div></div>
          <motion.div className="now-playing-metadata" style={{opacity:chromeOpacity}}>
            <div className="player-metadata-actions">{expanded && !closing && <PlayerPlaylistButton {...playlistMenu}/>}</div>
            <h3>{displayedSong?.name||'尚未播放'}</h3><p>{displayedSong?.artists||'选择一首歌，开启旅程'}</p>
          </motion.div>
        </section>
        <motion.div className="now-playing-controls" initial={false}
          style={{opacity:chromeOpacity,width:placement.controlsWidth}}
          animate={{x:placement.controlsX-placement.albumX,y:placement.controlsY-placement.albumY}} transition={layoutTransition} inert={closing}>
          <PlayerBar variant="immersive" lyricsMode={expanded} queueFolded={expanded&&wide} onQueueOpenChange={setQueueOpen}/>
        </motion.div>
        </motion.div>
      </motion.div>
    </div>
    <AnimatePresence initial={false}>
      {origin&&flying&&(flightCover||displayedSong?.cover)&&<GenieCover key="genie-cover" progress={progress} origin={closing?destination:origin} surface={flightSurface} closing={closing} width={meshFrame.width} height={meshFrame.height} left={meshFrame.left} top={meshFrame.top} cover={flightCover||displayedSong!.cover}/>}
    </AnimatePresence>
  </dialog>,document.body)
}
