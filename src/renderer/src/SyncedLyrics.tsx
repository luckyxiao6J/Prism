import { withEstimatedFill } from './estimatedFill'
import TimedLyricText from './TimedLyricText'
import { useLyricClock } from './useLyricClock'
import { useLyricsSettings } from './useLyricsSettings'
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { MotionValue } from 'motion/react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { usePlayerStore } from './usePlayerStore'
import { parseSongLyrics } from './lyrics'
import { lyricReadingOffset } from './lyricPresentation'
import type { LyricLine, LyricWord } from './lyrics'
import LyricScrollbar from './LyricScrollbar'
import type { LyricScrollBounds } from './LyricScrollbar'

const lyricDepthEnabled = import.meta.env.VITE_LYRIC_DEPTH !== '0'
const lyricWords = new Intl.Segmenter(undefined, { granularity: 'word' })
// Bold sizing glyphs reserve each word's width before any highlighting starts.
// Thus changing emphasis never changes wrapping or row geometry.
const StableLyricWords = memo(function StableLyricWords({ text, timing, compact=false }: { text: string; timing?: LyricWord[];compact?:boolean }) {
  const words = useMemo(() => timing ? [timing.map(word => word.text)] : text.split('\n').map(line => Array.from(lyricWords.segment(line), part => part.segment)), [text, timing])
  return <>{words.map((line, index) => <span className="lyric-text-line" key={index}>
    {index > 0 && <br />}{line.map((word, i) => word === '\n' ? <br key={i}/> : compact?<span className="lyric-reserved-word" data-text={word} key={i}>{word}</span>:<span className="lyric-word" key={i}><span className="lyric-word-size" aria-hidden="true">{word}</span><span className="lyric-ink">{word}</span></span>)}
  </span>)}</>
})


function LyricTravel({ y, reflow, enabled, distance, children }: { y: MotionValue<number>; reflow: MotionValue<number>; enabled: boolean; distance: number; children: ReactNode }) {
  const local = useMotionValue(y.get())
  const settings = useRef({enabled,distance})
  settings.current = {enabled,distance}
  const drift = useTransform(() => enabled ? local.get() - y.get() : 0)
  useLayoutEffect(() => {
    let control: ReturnType<typeof animate> | undefined
    const settle = () => { control?.stop(); local.jump(y.get()) }
    const unsubscribe = y.on('change', target => {
      control?.stop()
      const {enabled,distance}=settings.current
      if (!enabled) local.jump(target)
      else control = animate(local, target, { duration: .42 + Math.min(distance, 4) * .04, delay: Math.min(distance, 4) * .035, ease: [.16, .88, .24, 1] })
    })
    const stopReflow = reflow.on('change', settle)
    return () => { unsubscribe(); stopReflow(); control?.stop() }
  }, [y, local, reflow])
  useLayoutEffect(()=>{if(!enabled)local.jump(y.get())},[enabled,local,y])
  return <motion.div className="lyric-travel" style={{ y: drift }}>{children}</motion.div>
}

// Animate the ink's position; switching text-align would teleport every glyph.
function useTextAlignment(centered: MotionValue<number>, scale: MotionValue<number>,side?:'left'|'right') {
  // The track supplies the available width, and % resolves against this line.
  // No per-line observers or synchronous reads while the player is resizing.
  return useTransform(() => {
    const factor = side === 'right' ? 1 : side === 'left' ? 0 : centered.get() / 2
    return factor === 0 ? '0px' : 'calc(' + 100*factor + 'cqw - ' + 16*factor + 'px - ' + 100*factor*scale.get() + '%)'
  })
}
function useLyricScale(target:number,instant:boolean){
  const value=useMotionValue(target)
  useLayoutEffect(()=>{
    const control=animate(value,target,{duration:instant?0:.3,ease:[.22,1,.36,1]})
    return()=>control.stop()
  },[value,target,instant])
  return value
}
function FocusText({ text, original, blurred, current, tier, instant, children, timing }: { timing?: LyricWord[]; children?: ReactNode; text: string; original?: boolean; blurred: boolean; current: boolean; tier: string; instant: boolean }) {
  const amount = !blurred || current ? 0 : tier === 'near' ? .9 : 1
  const transition = { duration: instant ? 0 : .3, ease: [.22, 1, .36, 1] as [number, number, number, number] }
  const content = children ?? (original ? <StableLyricWords text={text} timing={timing} compact={!blurred&&!current}/> : text)
  const blurredContent = original ? <StableLyricWords text={text} timing={timing}/> : text
  return <span className="lyric-focus-text"><motion.span className="lyric-focus-sharp" initial={false} animate={{ opacity: 1 - amount }} transition={transition}>{content}</motion.span>
    {blurred && <motion.span className="lyric-focus-blur" aria-hidden="true" initial={false} animate={{ opacity: amount }} transition={transition}>{blurredContent}</motion.span>}
  </span>
}

function BackgroundLyric({reading,line,active,nearby,time,instant,reduced,centered,side}:{line:LyricLine;active:boolean;reading:boolean;nearby:boolean;time:MotionValue<number>;instant:boolean;reduced:boolean;centered:MotionValue<number>;side?:'left'|'right'}){
  const scale=useLyricScale(1,true),alignment=useTextAlignment(centered,scale,line.alignment||side)
  return <motion.span className="lyric-background" data-background-time={line.time} style={{x:alignment}} initial={false} animate={{opacity:reading?.72:active?.68:.35}} transition={{duration:instant||reduced?0:.3}}>
    <FocusText text={line.text} timing={line.words} original current={active} tier="near" blurred={nearby&&!reduced&&!reading} instant={instant||reduced}>{line.words&&nearby?<TimedLyricText words={line.words} time={time} active={active} instant={instant} reduced={reduced}/>:undefined}</FocusText>
    {line.translation&&<span className="lyric-background-translation">{line.translation}</span>}
  </motion.span>
}

interface LyricRowProps {
  reading:boolean;preview:boolean;past:boolean;focused:boolean;centered:MotionValue<number>; reflow:MotionValue<number>; mediaTime: MotionValue<number>; line: LyricLine; row: number; current: boolean; tabbable: boolean; instant: boolean; reduced: boolean; tier: 'near' | 'middle' | 'far'; nearby: boolean; trackY: MotionValue<number>; wave: boolean; distance: number; onJump: (time: number) => void
}
function AnimatedLyricContents({reading,line,current,preview,past,instant,reduced,tier,nearby,trackY,reflow,wave,distance,mediaTime,centered}:LyricRowProps){
  const brightness = current ? 1 : reading ? .85 : preview ? .85 : past ? .24 : tier === 'near' ? .55 : tier === 'middle' ? .4 : .28
  const translationBrightness = reading ? .72 : current ? .68 : past ? .2 : tier === 'near' ? .45 : tier === 'middle' ? .34 : .24
  const transition = { duration: reduced || instant ? 0 : .3, ease: [.22, 1, .36, 1] as [number, number, number, number] }
  const scale=useLyricScale(reduced?1:current?1.045:tier==='near'?.985:tier==='middle'?.96:.93,reduced||instant)
  const translationScale=useLyricScale(reduced?1:current?1:tier==='near'?.985:tier==='middle'?.96:.93,reduced||instant)
  const originalAlignment=useTextAlignment(centered,scale,line.alignment),translationAlignment=useTextAlignment(centered,translationScale,line.alignment)
  const text = <>
    <motion.span className="lyric-original" aria-label={line.text || '♪'} initial={false} style={{x:originalAlignment,scale}} animate={{opacity:brightness}} transition={transition}><FocusText text={line.text || '♪'} timing={line.words} original blurred={nearby && !reduced && !preview && !reading} current={current} tier={tier} instant={instant || reduced}>{line.words && (current || (nearby && distance <= 1)) ? <TimedLyricText words={line.words} time={mediaTime} active={current} instant={instant} reduced={reduced}/> : undefined}</FocusText></motion.span>
    {line.translation && <motion.span className="lyric-translation" initial={false} style={{x:translationAlignment,scale:translationScale}} animate={{opacity:translationBrightness}} transition={transition}><FocusText text={line.translation} blurred={nearby && !reduced && !preview && !reading} current={current} tier={tier} instant={instant || reduced}/></motion.span>}
    {line.background?.map((bg,i)=><BackgroundLyric key={i} line={bg} reading={reading} active={current} nearby={nearby} time={mediaTime} instant={instant} reduced={reduced} centered={centered} side={line.alignment} />)}
  </>
  return <LyricTravel y={trackY} reflow={reflow} enabled={nearby&&wave} distance={distance}>{text}</LyricTravel>
}
// Offscreen rows retain their real text and exact sizing, but don't mount a
// spring, alignment subscription and blur machinery for every word of a song.
function StaticLyricContents({reading,line,past,tier,reduced,centered}:LyricRowProps){
  const scale=reduced?1:tier==='near'?.985:tier==='middle'?.96:.93
  const side=line.alignment||(centered.get()>.5?'center':'left')
  const edge={marginInlineStart:side==='left'?undefined:'auto',marginInlineEnd:side==='center'?'auto':undefined}
  return <div className="lyric-travel">
    <span className="lyric-original" aria-label={line.text||'♪'} style={{...edge,transform:`scale(${scale})`,opacity:reading?.85:past?.24:tier==='near'?.55:tier==='middle'?.4:.28}}><span className="lyric-focus-text"><span className="lyric-focus-sharp"><StableLyricWords text={line.text||'♪'} timing={line.words} compact/></span></span></span>
    {line.translation&&<span className="lyric-translation" style={{...edge,transform:`scale(${scale})`,opacity:reading?.72:past?.2:tier==='near'?.45:tier==='middle'?.34:.24}}>{line.translation}</span>}
    {line.background?.map((bg,i)=><span key={i} className="lyric-background" style={{...edge,opacity:.35}}><span className="lyric-focus-text"><span className="lyric-focus-sharp"><StableLyricWords text={bg.text} timing={bg.words} compact/></span></span>{bg.translation&&<span className="lyric-background-translation">{bg.translation}</span>}</span>)}
  </div>
}
const LyricRow=memo(function LyricRow(props:LyricRowProps){
  const {line,row,current,preview,past,focused,tabbable,onJump,nearby,tier}=props
  return <button type="button" className={`lyric-line ${current ? 'lyric-emphasis' : ''}`}
    data-preview={preview} data-distance-tier={tier} data-lyric-index={row} data-lyric-time={line.time} data-past={past} data-reading-focus={focused} data-agent={line.agent} data-alignment={line.alignment} aria-current={focused ? 'true' : undefined}
    tabIndex={tabbable ? 0 : -1} title="点击跳转到这句歌词" onClick={() => onJump(line.time)}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onJump(line.time) }
    }}>
    {nearby||current||preview?<AnimatedLyricContents {...props}/>:<StaticLyricContents {...props}/>}
  </button>
})

export default function SyncedLyrics({ songId, visible = true, centered = false }: { songId: number; visible?: boolean; centered?: boolean }) {
  const [lines, setLines] = useState<LyricLine[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState(false)
  const showTranslation = useLyricsSettings(state => state.showTranslation)
  const fontSize = useLyricsSettings(state => state.fontSize)
  const { time: mediaTime, index, active } = useLyricClock(songId, visible, lines)
  const seekRequest = usePlayerStore(state => state.seekRequest)
  const previousPosition = useRef({ index, seekRequest })
  const instant = seekRequest !== previousPosition.current.seekRequest || Math.abs(index - previousPosition.current.index) > 1
  const instantScroll = useRef(false)
  instantScroll.current = instant
  const systemReduced = useReducedMotion()
  const [reduced, setReduced] = useState(!!systemReduced)
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(media.matches)
    update(); media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [nearbyRows, setNearbyRows] = useState<Set<number>>(() => new Set())
  const viewportId = useId()
  const y = useMotionValue(0)
  const reflow = useMotionValue(0)
  const centerAmount=useMotionValue(centered?1:0)
  useLayoutEffect(()=>{
    const control=animate(centerAmount,centered?1:0,reduced?{duration:0}:{duration:.26,ease:[.2,.75,.25,1]})
    return()=>control.stop()
  },[centered,reduced,centerAmount])
  const scrollBounds = useMotionValue<LyricScrollBounds>({ min: 0, max: 0, height: 0 })
  const scrollbarDragging = useRef(false)
  const touchBrowsing = useRef(false)
  const animation = useRef<ReturnType<typeof animate> | null>(null)
  const fontAnimation = useRef<ReturnType<typeof animate> | null>(null)
  const fontScale = useMotionValue(1)
  const fontAnchor = useRef(0)
  const previousFont = useRef(fontSize)
  const targetOffset = useRef<number | null>(null)
  // One explicit GPU transform for both spring travel and font-size FLIP.
  const transform = useTransform(() =>
    'translate3d(0,' + (y.get() + fontAnchor.current * (1 - fontScale.get())) + 'px,0) scale(' + fontScale.get() + ')')
  const [isUserScrolling, setIsUserScrolling] = useState(false)
  const userScrolling = useRef(false)
  const timerVersion = useRef(0)
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const touchY = useRef(0)
  const geometry = useRef({ centers: [] as number[], height: 0 })
  const current = useRef({ index, visible })
  current.current = { index, visible }

  const moveTo = useCallback((offset: number, manual = false) => {
    if (targetOffset.current !== null && Math.abs(targetOffset.current - offset) < .05 && !reduced) return
    animation.current?.stop()
    targetOffset.current = offset
    if (reduced || (!manual && instantScroll.current)) y.jump(-offset)
    else if (!manual && lyricDepthEnabled) y.set(-offset)
    else animation.current = animate(y, -offset, {
      duration: manual ? .22 : .3, ease: [.22, 1, .36, 1]
    })
  }, [reduced, y])
  const align = useCallback(() => {
    if (scrollbarDragging.current || !current.current.visible || userScrolling.current) return
    const { centers, height } = geometry.current
    const center = centers[Math.max(0, current.current.index)]
    if (center !== undefined) moveTo(center - lyricReadingOffset(height))
  }, [moveTo])
  const clearResumeTimer = useCallback(() => {
    timerVersion.current += 1
    clearTimeout(resumeTimer.current)
    resumeTimer.current = undefined
  }, [])
  const pauseFollowing = useCallback(() => {
    clearResumeTimer()
    animation.current?.stop()
    // The ref closes the same-event race before React commits the visible state.
    if (!userScrolling.current) { userScrolling.current = true; setIsUserScrolling(true) }
  }, [clearResumeTimer])
  const resumeFollowing = useCallback(() => {
    clearResumeTimer()
    if(scrollbarDragging.current||touchBrowsing.current)return
    const version=timerVersion.current
    const center=geometry.current.centers[Math.max(0,current.current.index)]
    animation.current?.stop()
    if(center===undefined){userScrolling.current=false;setIsUserScrolling(false);return}
    targetOffset.current=center-lyricReadingOffset(geometry.current.height)
    const done=()=>{
      if(version!==timerVersion.current)return
      userScrolling.current=false
      reflow.set(reflow.get()+1)
      setIsUserScrolling(false)
      targetOffset.current=null
      align()
    }
    if(reduced){y.jump(-targetOffset.current);done()}
    else animation.current=animate(y,-targetOffset.current,{duration:.42,ease:[.22,1,.36,1],onComplete:done})
  },[clearResumeTimer,align,reduced,y,reflow])
  const scheduleResume = useCallback(() => {
    clearResumeTimer()
    const version=timerVersion.current
    resumeTimer.current=setTimeout(()=>{
      if(version!==timerVersion.current||scrollbarDragging.current||touchBrowsing.current)return
      resumeFollowing()
    },6000)
  },[clearResumeTimer,resumeFollowing])
  const jumpTo = useCallback((timestamp: number) => {
    const state = usePlayerStore.getState()
    if (state.currentSong?.id !== songId || !state.duration || state.isLoading) return
    clearResumeTimer(); animation.current?.stop(); targetOffset.current=null;userScrolling.current = false; setIsUserScrolling(false)
    state.seekTo(timestamp); state.setPlaying(true)
    // The index effect aligns after the seek has committed.
  }, [songId, clearResumeTimer])
  const startScrollbar = useCallback(() => {
    scrollbarDragging.current = true
    pauseFollowing(); animation.current?.stop()
  }, [pauseFollowing])
  const offsetScrollbar = useCallback((offset: number) => {
    pauseFollowing()
    targetOffset.current = offset; y.set(-offset)
    // A held pointer keeps ownership even if it stays still for more than 2s.
  }, [y, pauseFollowing])
  const endScrollbar = useCallback(() => {
    scrollbarDragging.current = false
    scheduleResume() // The 2s idle window begins on release/cancel, not pointerdown.
  }, [scheduleResume])
  const browse = (delta: number) => {
    if (scrollbarDragging.current) return
    const { centers, height } = geometry.current
    if (!centers.length) return
    pauseFollowing()
    const offset = Math.max(centers[0] - lyricReadingOffset(height),
      Math.min(centers[centers.length - 1] - lyricReadingOffset(height), (targetOffset.current ?? -y.get()) + delta))
    moveTo(offset, true)
    scheduleResume()
  }

  // Layout cleanup invalidates queued callbacks before a song change/unmount.
  useLayoutEffect(() => {
    clearResumeTimer(); userScrolling.current = false; scrollbarDragging.current = false;touchBrowsing.current=false
    setIsUserScrolling(false)
    return () => {
      clearResumeTimer(); userScrolling.current = false; scrollbarDragging.current = false;touchBrowsing.current=false
      animation.current?.stop(); fontAnimation.current?.stop()
    }
  }, [songId, retry, clearResumeTimer])

  useEffect(() => {
    let cancelled = false
    setLoading(true); setLines([]); setMessage(''); setError(false)
    animation.current?.stop(); targetOffset.current = null; y.set(0)
    const song = usePlayerStore.getState().currentSong
    const lyricSource = song?.availableSources?.netease?.track
    const ref = song?.playbackRef ?? song?.ref
    if (ref && ref.platform !== 'netease' && !lyricSource) {
      setLoading(false);setMessage('此平台歌词尚未接入');return
    }
    void window.musicAuth.getLyrics(lyricSource?.id ?? (ref?.platform === 'netease' ? ref.trackId : songId)).then(result => {
      if (cancelled) return
      if (!result.ok) throw new Error(result.error)
      const parsed = withEstimatedFill(parseSongLyrics(result.data))
      if (!parsed.some(line => line.text)) setMessage(result.data.instrumental ? '纯音乐，请欣赏' : '暂无可用歌词')
      else setLines(parsed)
    }).catch(cause => {
      if (cancelled) return
      setError(true); setMessage(cause instanceof Error ? cause.message : '歌词加载失败，请重试。')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [songId, retry, y])

  useEffect(() => {
    if (!visible || loading || !viewport.current || !track.current) { setNearbyRows(new Set()); return }
    const observer = new IntersectionObserver(entries => {
      setNearbyRows(previous => {
        const next = new Set(previous)
        for (const entry of entries) { const row = Number((entry.target as HTMLElement).dataset.lyricIndex); if (entry.isIntersecting) next.add(row); else next.delete(row) }
        return next.size === previous.size && [...next].every(row => previous.has(row)) ? previous : next
      })
    }, { root: viewport.current, rootMargin: '64px 0px' })
    for (const row of track.current.querySelectorAll('[data-lyric-index]')) observer.observe(row)
    return () => observer.disconnect()
  }, [visible, loading, lines])
  useLayoutEffect(() => {
    const box = viewport.current, rail = track.current
    if (!box || !rail) return
    // Cache geometry after layout changes, never on audio ticks or animation frames.
    const measure = () => {
      const oldCenter = geometry.current.centers[Math.max(0, current.current.index)]
      geometry.current = {
        centers: Array.from(rail.querySelectorAll<HTMLElement>('[data-lyric-index]'), row => row.offsetTop),
        height: box.clientHeight
      }
      const { centers, height } = geometry.current
      scrollBounds.set({ min: (centers[0] ?? 0) - lyricReadingOffset(height), max: (centers[centers.length - 1] ?? 0) - lyricReadingOffset(height), height })
      if (previousFont.current !== fontSize) {
        const center = geometry.current.centers[Math.max(0, current.current.index)] ?? 0
        fontAnchor.current = center
        fontAnimation.current?.stop()
        animation.current?.stop()
        targetOffset.current = null
        // Invert the size jump once, then animate scale; no per-frame font layout.
        if (oldCenter !== undefined) y.set(y.get() + oldCenter - center)
        fontScale.set(reduced ? 1 : previousFont.current / fontSize)
        if (!reduced) fontAnimation.current = animate(fontScale, 1, { duration: .18, ease: 'easeOut' })
        previousFont.current = fontSize
      }
      // A container resize is layout maintenance, not a new lyric arrival.
      // Keep the current row at its focus without starting staggered chase animations.
      if(!userScrolling.current&&!scrollbarDragging.current&&current.current.visible){
        const center=centers[Math.max(0,current.current.index)]
        if(center!==undefined){animation.current?.stop();targetOffset.current=center-lyricReadingOffset(height);y.jump(-targetOffset.current);reflow.set(reflow.get()+1)}
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box); observer.observe(rail)
    return () => observer.disconnect()
  }, [lines, fontSize, showTranslation, loading, align, reduced, fontScale, y, scrollBounds, reflow])
  useLayoutEffect(() => {
    if (instant) { animation.current?.stop(); targetOffset.current = null }
    align()
    previousPosition.current = { index, seekRequest }
  }, [index, visible, seekRequest, instant, align])
  useEffect(() => () => { animation.current?.stop(); fontAnimation.current?.stop(); clearTimeout(resumeTimer.current) }, [])

  return <div className="lyrics-panel" data-show-translation={showTranslation} data-user-scrolling={isUserScrolling} style={{ '--lyric-font-size': `${fontSize}px` } as CSSProperties}>
    {loading ? <p className="lyrics-status" role="status">正在加载歌词…</p> : message ? <div className="lyrics-status" role="status">
      <p>{message}</p>{error && <button type="button" className="lyrics-retry" onClick={() => setRetry(value => value + 1)}>重新加载</button>}
    </div> : <div className="lyrics-scroller"><div id={viewportId} ref={viewport} className="lyrics-lines lyrics-synced lyrics-viewport" tabIndex={0} role="region" aria-label="实时歌词，可用滚轮或方向键浏览"
      onWheel={event => browse(event.deltaY * (event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? geometry.current.height : 1))}
      onTouchStart={event => {touchBrowsing.current=true;clearResumeTimer();touchY.current = event.touches[0].clientY }}
      onTouchEnd={() => {touchBrowsing.current=false;if(userScrolling.current)scheduleResume()}}
      onTouchCancel={() => {touchBrowsing.current=false;if(userScrolling.current)scheduleResume()}}
      onTouchMove={event => { const next = event.touches[0].clientY; browse(touchY.current - next); touchY.current = next }}
      onKeyDown={event => {
        const steps: Record<string, number> = { ArrowDown: 64, ArrowUp: -64, PageDown: geometry.current.height * .8, PageUp: -geometry.current.height * .8, Home: -Infinity, End: Infinity }
        if (event.key in steps) { event.preventDefault(); browse(steps[event.key]) }
      }}>
      <motion.div ref={track} className="lyrics-track" style={{ transform, transformOrigin: '50% 0' }}>
        {lines.map((line, row) => <LyricRow key={`${line.time}-${row}`} line={line} row={row} reading={isUserScrolling} current={active.includes(row)} preview={index<0 && row===0} focused={row===index} past={row<index}
          nearby={lyricDepthEnabled && nearbyRows.has(row) && visible} centered={centerAmount} reflow={reflow} mediaTime={mediaTime} trackY={y} wave={!reduced && !instant && !isUserScrolling && previousFont.current === fontSize} distance={Math.min(5,Math.abs(row - index))} tier={Math.abs(row - index) <= 1 ? 'near' : Math.abs(row - index) <= 3 ? 'middle' : 'far'} instant={instant} reduced={reduced} tabbable={visible && row === Math.max(0, index)} onJump={jumpTo} />)}
      </motion.div>
    </div>{isUserScrolling&&<button type="button" className="lyrics-resume" onClick={resumeFollowing}>回到当前歌词</button>}<LyricScrollbar y={y} bounds={scrollBounds} controls={viewportId} onStart={startScrollbar} onOffset={offsetScrollbar} onEnd={endScrollbar} onBrowse={browse} /></div>}
  </div>
}
