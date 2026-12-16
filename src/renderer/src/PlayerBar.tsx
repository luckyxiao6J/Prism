import { useQueueLayoutStore } from './useQueueLayoutStore'
import { useLayoutStore } from './useLayoutStore'
import LyricFontControls from './LyricFontControls'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { playerSpring } from './playerMotion'
import { floatingGlassPanelClassName } from './glassPanel'
import PlayerTools from './PlayerTools'
import { LoaderCircle, Music2, Pause, Play, Repeat, Repeat1, Shuffle, Rewind, FastForward, Volume2, VolumeX, X } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'

const PlayerArtwork = memo(function PlayerArtwork({ cover, name, shared }: { cover?: string; name: string; shared: boolean }) {
  const reduced = useReducedMotion()
  return cover ? <motion.img layoutId={shared ? 'player-cover' : undefined} layoutDependency={cover} transition={reduced ? { duration: 0 } : playerSpring} style={{ borderRadius: 12 }} className="playing-cover" src={cover} alt={name + '专辑封面'} referrerPolicy="no-referrer" /> : <div className="playing-cover playing-cover-empty"><Music2 size={20}/></div>
})
function time(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}
const PlaybackProgress = memo(function PlaybackProgress({ lyricsMode }: { lyricsMode?: boolean }) {
  const currentTime = usePlayerStore(state => state.currentTime), duration = usePlayerStore(state => state.duration)
  const hasSong = usePlayerStore(state => !!state.currentSong), seekTo = usePlayerStore(state => state.seekTo)
  const played = duration ? Math.max(0, Math.min(100, currentTime / duration * 100)) : 0
  return <div className="playing-progress">
    <span>{time(currentTime)}</span>
    <input type="range" aria-label="播放进度" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)} disabled={!hasSong || !duration} style={{ '--played': played + '%' } as CSSProperties} onChange={event => seekTo(Number(event.target.value))}/>
    <span>{lyricsMode ? '-' + time(Math.max(0, duration - currentTime)) : time(duration)}</span>
  </div>
})
const TransportControls = memo(function TransportControls({ lyricsMode }: { lyricsMode?: boolean }) {
  const hasSong = usePlayerStore(state => !!state.currentSong), isPlaying = usePlayerStore(state => state.isPlaying), isLoading = usePlayerStore(state => state.isLoading)
  const queueLength = usePlayerStore(state => state.playQueue.length), playMode = usePlayerStore(state => state.playMode)
  const togglePlay = usePlayerStore(state => state.togglePlay), playNext = usePlayerStore(state => state.playNext), playPrev = usePlayerStore(state => state.playPrev), togglePlayMode = usePlayerStore(state => state.togglePlayMode)
  const setPlayMode = usePlayerStore(state => state.setPlayMode)
  const label = { list: '列表循环', single: '单曲循环', shuffle: '随机播放' }[playMode]
  const next = { list: '单曲循环', single: '随机播放', shuffle: '列表循环' }[playMode]
  return <div className="transport-controls">
    {lyricsMode ? <button type="button" className="transport-button mode-button" aria-label="随机播放" aria-pressed={playMode === 'shuffle'} title="随机播放" onClick={() => setPlayMode(playMode === 'shuffle' ? 'list' : 'shuffle')}><Shuffle size={17}/></button> : <button type="button" className="transport-button mode-button" data-play-mode={playMode} aria-label={label} title={label + '，点击切换' + next} onClick={togglePlayMode}>{playMode === 'shuffle' ? <Shuffle size={17}/> : playMode === 'single' ? <Repeat1 size={17}/> : <Repeat size={17}/>}</button>}
    <button type="button" className="transport-button" aria-label="上一首" disabled={!queueLength} onClick={() => { void playPrev() }}><Rewind size={19} fill="currentColor"/></button>
    <button type="button" className="transport-play" aria-label={isPlaying ? '暂停' : '播放'} disabled={!hasSong || isLoading} onClick={togglePlay}>{isLoading ? <LoaderCircle size={20} className="qr-loading"/> : isPlaying ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}</button>
    <button type="button" className="transport-button" aria-label="下一首" disabled={!queueLength} onClick={() => { void playNext() }}><FastForward size={19} fill="currentColor"/></button>
    {lyricsMode ? <button type="button" className="transport-button mode-button" data-play-mode={playMode} aria-label={playMode === 'single' ? '单曲循环' : '列表循环'} aria-pressed={playMode === 'single'} title="列表 / 单曲循环" onClick={() => setPlayMode(playMode === 'single' ? 'list' : 'single')}>{playMode === 'single' ? <Repeat1 size={17}/> : <Repeat size={17}/>}</button> : <span className="transport-balance" aria-hidden="true"/>}
  </div>
})
const StablePlayerTools = memo(PlayerTools)
const volumeReveal = { type:'spring', stiffness:380, damping:22, mass:.7 } as const

function CoverVolumeSlider({ open, volume, onChange }: { open: boolean; volume: number; onChange: (value: number) => void }) {
  const reduced = useReducedMotion()
  const indicator = useMotionValue(volume)
  const fillScale = useTransform(indicator, value => Math.max(0, Math.min(1, value)))
  const thumbOffset = useTransform(fillScale, value => (value * 100) + '%')
  const previous = useRef(volume)

  useLayoutEffect(() => {
    const increasing = volume >= previous.current
    previous.current = volume
    if (!open || reduced) { indicator.jump(volume); return }
    const animation = animate(indicator, volume, increasing
      ? { type:'spring', stiffness:520, damping:26, mass:.55 }
      : { type:'spring', stiffness:290, damping:31, mass:.72 })
    return () => animation.stop()
  }, [indicator, open, reduced, volume])

  return <motion.div className="volume-slider" inert={!open} initial={false}
    animate={{ scaleX:open?1:0, opacity:open?1:0 }}
    transition={reduced?{duration:0}:{scaleX:volumeReveal,opacity:{duration:.12}}}>
    <input type="range" aria-label="音量" min={0} max={1} step={0.01} value={volume}
      onChange={event => onChange(event.target.valueAsNumber)}/>
    <div className="cf-volume-track" aria-hidden="true">
      <motion.div className="cf-volume-fill" style={{scaleX:fillScale}}/>
      <motion.div className="cf-volume-thumb-travel" style={{x:thumbOffset}}><span/></motion.div>
    </div>
  </motion.div>
}
const PlaybackVolume = memo(function PlaybackVolume({ onQueueOpenChange, queueFolded, lyricsMode, immersive }: { immersive?: boolean; onQueueOpenChange?: (open: boolean) => void; queueFolded: boolean; lyricsMode?: boolean }) {
  const volume = usePlayerStore(state => state.volume), isMuted = usePlayerStore(state => state.isMuted)
  const setVolume = usePlayerStore(state => state.setVolume), toggleMute = usePlayerStore(state => state.toggleMute)
  const compactCoverVolume = immersive && !lyricsMode
  const [volumeHovered, setVolumeHovered] = useState(false)
  const [volumeFocused, setVolumeFocused] = useState(false)
  const [volumeDragging, setVolumeDragging] = useState(false)
  const volumeOpen = volumeHovered || volumeFocused || volumeDragging
  const displayedVolume = isMuted ? 0 : volume
  return <div className="playing-volume" role="group" aria-label="功能与音量">
    <div className="volume-control" data-volume-popover={compactCoverVolume || undefined} data-open={compactCoverVolume && volumeOpen}
      onPointerEnter={compactCoverVolume ? () => setVolumeHovered(true) : undefined}
      onPointerLeave={compactCoverVolume ? () => setVolumeHovered(false) : undefined}
      onFocus={compactCoverVolume ? event => { if (event.target.matches(':focus-visible')) setVolumeFocused(true) } : undefined}
      onPointerDown={compactCoverVolume ? event => {
        setVolumeFocused(false)
        if (event.target instanceof HTMLInputElement && event.button === 0) {
          event.target.setPointerCapture(event.pointerId)
          setVolumeDragging(true)
        }
      } : undefined}
      onPointerUp={compactCoverVolume ? () => {
        setVolumeDragging(false)
        setVolumeFocused(false)
      } : undefined}
      onPointerCancel={compactCoverVolume ? () => setVolumeDragging(false) : undefined}
      onLostPointerCapture={compactCoverVolume ? () => setVolumeDragging(false) : undefined}
      onKeyDown={compactCoverVolume ? () => setVolumeFocused(true) : undefined}
      onBlur={compactCoverVolume ? event => { if (!event.currentTarget.contains(event.relatedTarget)) setVolumeFocused(false) } : undefined}>

      <button type="button" className="transport-button" aria-label={isMuted || volume === 0 ? '取消静音' : '静音'} title={isMuted ? '取消静音' : '静音'} aria-pressed={isMuted} onClick={toggleMute}>{isMuted || volume === 0 ? <VolumeX size={18} strokeWidth={1.45}/> : <Volume2 size={18} strokeWidth={1.45}/>}</button>
      {compactCoverVolume ? <CoverVolumeSlider open={volumeOpen} volume={displayedVolume} onChange={setVolume}/>
        : <div className="volume-slider"><input type="range" aria-label="音量" min={0} max={1} step={0.01} value={displayedVolume} style={{ '--played': displayedVolume * 100 + '%' } as CSSProperties} onChange={event => setVolume(event.target.valueAsNumber)}/></div>}
    </div>
    <div className="player-auxiliary-row">{lyricsMode && <LyricFontControls/>}<StablePlayerTools cornerControls={immersive} queueFolded={queueFolded} onQueueOpenChange={onQueueOpenChange}/></div>
  </div>
})
export default function PlayerBar({ onOpen, variant = 'floating', onQueueOpenChange, queueFolded = false, lyricsMode = false }: { onOpen?: () => void; variant?: 'floating' | 'immersive'; queueFolded?: boolean; lyricsMode?: boolean; onQueueOpenChange?: (open: boolean) => void } = {}) {
  const reduced = useReducedMotion()
  const queueDocked = useQueueLayoutStore(state => state.docked)
  const sidebarCollapsed = useLayoutStore(state => state.isSidebarCollapsed)
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = bar.current, main = element?.closest('.library-content'), host = main || element?.closest('.now-playing-controls')
    if (!element || !host) return
    if (!main) {
      element.dataset.layout='wide'
      element.dataset.density='regular'
      Object.assign(element.style,{left:'auto',right:'auto',width:'100%'})
      return
    }
    const place = () => {
      const rect = host.getBoundingClientRect()
      if (rect.width <= 0) return
      const gap = main ? rect.width < 480 ? 12 : 24 : 0, width = main ? Math.max(0, rect.width - gap * 2) : rect.width
      element.dataset.layout = main && width < 820 ? 'compact' : 'wide'
      element.dataset.density = main && width < 480 ? 'narrow' : 'regular'
      if (main) { element.style.left = rect.left + (rect.width - width) / 2 + 'px'; element.style.right = 'auto'; element.style.width = width + 'px' }
      else { element.style.left = 'auto'; element.style.right = 'auto'; element.style.width = '100%' }
    }
    place(); const observer = new ResizeObserver(place); observer.observe(host); window.addEventListener('resize', place)
    return () => { observer.disconnect(); window.removeEventListener('resize', place) }
  }, [queueDocked, sidebarCollapsed])
  const song = usePlayerStore(state => state.currentSong), error = usePlayerStore(state => state.playbackError)
  const sequence = usePlayerStore(state => state.playbackSequence)
  const dismiss = usePlayerStore(state => state.setPlaybackError)
  useEffect(() => {
    if (!error) return
    const timer = window.setTimeout(() => {
      const current = usePlayerStore.getState()
      if (current.playbackSequence === sequence && current.playbackError === error) dismiss('')
    }, 3000)
    return () => window.clearTimeout(timer)
  }, [error, sequence, dismiss])
  return <motion.footer ref={bar} layout={variant === 'floating'} layoutDependency={queueDocked+':'+sidebarCollapsed} transition={reduced?{duration:0}:playerSpring} data-prism-player-bar="" data-variant={variant} className={'player-console ' + floatingGlassPanelClassName} aria-label="播放控制">
    {variant !== 'immersive' && (song ? <button type="button" className="playing-song playing-song-entry" onClick={onOpen} disabled={!onOpen} aria-label="展开正在播放"><PlayerArtwork cover={song.cover} name={song.name} shared={!!onOpen}/><div className="playing-song-copy"><p title={song.name}>{song.name}</p><span title={song.artists}>{song.artists}</span></div></button> : <div className="playing-song"><PlayerArtwork name="尚未播放" shared={false}/><div className="playing-song-copy"><p>尚未播放</p><span>选择一首歌，开启旅程</span></div></div>)}
    <div className="playing-center" role="group" aria-label="播放与进度"><TransportControls lyricsMode={true}/><PlaybackProgress lyricsMode={lyricsMode}/></div>
    <PlaybackVolume onQueueOpenChange={onQueueOpenChange} queueFolded={queueFolded} lyricsMode={lyricsMode} immersive={variant === 'immersive'}/>
    {error && <div className={'player-error ' + floatingGlassPanelClassName} role="alert"><span>{error}</span><button type="button" aria-label="关闭播放提示" onClick={event=>{event.stopPropagation();dismiss('')}}><X size={15} strokeWidth={1.6}/></button></div>}
  </motion.footer>
}
