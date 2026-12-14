import { useQueueLayoutStore } from './useQueueLayoutStore'
import { useLayoutStore } from './useLayoutStore'
import LyricFontControls from './LyricFontControls'
import { memo, useLayoutEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { playerSpring } from './playerMotion'
import { floatingGlassPanelClassName } from './glassPanel'
import PlayerTools from './PlayerTools'
import { LoaderCircle, Music2, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'

const PlayerArtwork = memo(function PlayerArtwork({ cover, name, shared }: { cover?: string; name: string; shared: boolean }) {
  const reduced = useReducedMotion()
  return cover ? <motion.img layoutId={shared ? 'player-cover' : undefined} layoutDependency={cover} transition={reduced ? { duration: 0 } : playerSpring} style={{ borderRadius: 12 }} className="playing-cover" src={cover} alt={name + '专辑封面'} referrerPolicy="no-referrer" /> : <div className="playing-cover playing-cover-empty"><Music2 size={20}/></div>
})
function time(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
}
const PlaybackProgress = memo(function PlaybackProgress({ layoutKey, lyricsMode }: { layoutKey?: string; lyricsMode?: boolean }) {
  const reduced=useReducedMotion()
  const currentTime = usePlayerStore(state => state.currentTime), duration = usePlayerStore(state => state.duration)
  const hasSong = usePlayerStore(state => !!state.currentSong), seekTo = usePlayerStore(state => state.seekTo)
  const played = duration ? Math.max(0, Math.min(100, currentTime / duration * 100)) : 0
  return <motion.div layout={layoutKey?"position":false} layoutDependency={layoutKey} transition={reduced?{duration:0}:playerSpring} className="playing-progress">
    <span>{time(currentTime)}</span>
    <input type="range" aria-label="播放进度" min={0} max={duration || 1} step={0.1} value={Math.min(currentTime, duration || 1)} disabled={!hasSong || !duration} style={{ '--played': played + '%' } as CSSProperties} onChange={event => seekTo(Number(event.target.value))}/>
    <span>{lyricsMode ? '-' + time(Math.max(0, duration - currentTime)) : time(duration)}</span>
  </motion.div>
})
const TransportControls = memo(function TransportControls({ layoutKey, lyricsMode }: { layoutKey?: string; lyricsMode?: boolean }) {
  const reduced=useReducedMotion()
  const hasSong = usePlayerStore(state => !!state.currentSong), isPlaying = usePlayerStore(state => state.isPlaying), isLoading = usePlayerStore(state => state.isLoading)
  const queueLength = usePlayerStore(state => state.playQueue.length), playMode = usePlayerStore(state => state.playMode)
  const togglePlay = usePlayerStore(state => state.togglePlay), playNext = usePlayerStore(state => state.playNext), playPrev = usePlayerStore(state => state.playPrev), togglePlayMode = usePlayerStore(state => state.togglePlayMode)
  const setPlayMode = usePlayerStore(state => state.setPlayMode)
  const label = { list: '列表循环', single: '单曲循环', shuffle: '随机播放' }[playMode]
  const next = { list: '单曲循环', single: '随机播放', shuffle: '列表循环' }[playMode]
  return <motion.div layout={layoutKey?"position":false} layoutDependency={layoutKey} transition={reduced?{duration:0}:playerSpring} className="transport-controls">
    {lyricsMode ? <button type="button" className="transport-button mode-button" aria-label="随机播放" aria-pressed={playMode === 'shuffle'} title="随机播放" onClick={() => setPlayMode(playMode === 'shuffle' ? 'list' : 'shuffle')}><Shuffle size={17}/></button> : <button type="button" className="transport-button mode-button" data-play-mode={playMode} aria-label={label} title={label + '，点击切换' + next} onClick={togglePlayMode}>{playMode === 'shuffle' ? <Shuffle size={17}/> : playMode === 'single' ? <Repeat1 size={17}/> : <Repeat size={17}/>}</button>}
    <button type="button" className="transport-button" aria-label="上一首" disabled={!queueLength} onClick={() => { void playPrev() }}><SkipBack size={19} fill="currentColor"/></button>
    <button type="button" className="transport-play" aria-label={isPlaying ? '暂停' : '播放'} disabled={!hasSong || isLoading} onClick={togglePlay}>{isLoading ? <LoaderCircle size={20} className="qr-loading"/> : isPlaying ? <Pause size={20} fill="currentColor"/> : <Play size={20} fill="currentColor"/>}</button>
    <button type="button" className="transport-button" aria-label="下一首" disabled={!queueLength} onClick={() => { void playNext() }}><SkipForward size={19} fill="currentColor"/></button>
    {lyricsMode ? <button type="button" className="transport-button mode-button" data-play-mode={playMode} aria-label={playMode === 'single' ? '单曲循环' : '列表循环'} aria-pressed={playMode === 'single'} title="列表 / 单曲循环" onClick={() => setPlayMode(playMode === 'single' ? 'list' : 'single')}>{playMode === 'single' ? <Repeat1 size={17}/> : <Repeat size={17}/>}</button> : <span className="transport-balance" aria-hidden="true"/>}
  </motion.div>
})
const StablePlayerTools = memo(PlayerTools)
const PlaybackVolume = memo(function PlaybackVolume({ onQueueOpenChange, layoutKey, lyricsMode }: { onQueueOpenChange?: (open: boolean) => void; layoutKey?: string; lyricsMode?: boolean }) {
  const reduced=useReducedMotion()
  const volume = usePlayerStore(state => state.volume), isMuted = usePlayerStore(state => state.isMuted)
  const setVolume = usePlayerStore(state => state.setVolume), toggleMute = usePlayerStore(state => state.toggleMute)
  return <motion.div layout={layoutKey?"position":false} layoutDependency={layoutKey} transition={reduced?{duration:0}:playerSpring} className="playing-volume" role="group" aria-label="功能与音量">
    <div className="player-auxiliary-row">{lyricsMode && <LyricFontControls/>}<StablePlayerTools onQueueOpenChange={onQueueOpenChange}/></div>
    <div className="volume-control">
      <button type="button" className="transport-button" aria-label={isMuted || volume === 0 ? '取消静音' : '静音'} title={isMuted ? '取消静音' : '静音'} aria-pressed={isMuted} onClick={toggleMute}>{isMuted || volume === 0 ? <VolumeX size={18}/> : <Volume2 size={18}/>}</button>
      <input type="range" aria-label="音量" min={0} max={1} step={0.01} value={isMuted ? 0 : volume} style={{ '--played': (isMuted ? 0 : volume * 100) + '%' } as CSSProperties} onChange={event => setVolume(Number(event.target.value))}/>
    </div>
  </motion.div>
})
export default function PlayerBar({ onOpen, variant = 'floating', onQueueOpenChange, layoutKey, lyricsMode = false }: { onOpen?: () => void; variant?: 'floating' | 'immersive'; layoutKey?: string; lyricsMode?: boolean; onQueueOpenChange?: (open: boolean) => void } = {}) {
  const reduced = useReducedMotion()
  const queueDocked = useQueueLayoutStore(state => state.docked)
  const sidebarCollapsed = useLayoutStore(state => state.isSidebarCollapsed)
  const bar = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const element = bar.current, main = element?.closest('.library-content'), host = main || element?.closest('.now-playing-controls')
    if (!element || !host) return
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
  return <motion.footer ref={bar} layout={variant === 'floating'} layoutDependency={queueDocked+':'+sidebarCollapsed} transition={reduced?{duration:0}:playerSpring} data-prism-player-bar="" data-variant={variant} className={'player-console ' + floatingGlassPanelClassName} aria-label="播放控制">
    {variant !== 'immersive' && (song ? <button type="button" className="playing-song playing-song-entry" onClick={onOpen} disabled={!onOpen} aria-label="展开正在播放"><PlayerArtwork cover={song.cover} name={song.name} shared={!!onOpen}/><div className="playing-song-copy"><p title={song.name}>{song.name}</p><span title={song.artists}>{song.artists}</span></div></button> : <div className="playing-song"><PlayerArtwork name="尚未播放" shared={false}/><div className="playing-song-copy"><p>尚未播放</p><span>选择一首歌，开启旅程</span></div></div>)}
    <div className="playing-center" role="group" aria-label="播放与进度"><TransportControls layoutKey={layoutKey} lyricsMode={lyricsMode}/><PlaybackProgress layoutKey={layoutKey} lyricsMode={lyricsMode}/></div>
    <PlaybackVolume onQueueOpenChange={onQueueOpenChange} layoutKey={layoutKey} lyricsMode={lyricsMode}/>
    {error && <div className={'player-error ' + floatingGlassPanelClassName} role="alert">{error}</div>}
  </motion.footer>
}
