import { useLyricsSettings } from './useLyricsSettings'
import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react'
import { usePlayerStore } from './usePlayerStore'
import { activeLyricIndex, parseBilingualLrc } from './lyrics'
import type { LyricLine } from './lyrics'
import LyricScrollbar from './LyricScrollbar'
import type { LyricScrollBounds } from './LyricScrollbar'

const LyricRow = memo(function LyricRow({ line, row, current, tabbable, onJump }: {
  line: LyricLine; row: number; current: boolean; tabbable: boolean; onJump: (time: number) => void
}) {
  return <button type="button" className={`lyric-line ${current ? 'lyric-emphasis' : ''}`}
    data-lyric-index={row} data-lyric-time={line.time} aria-current={current ? 'true' : undefined}
    tabIndex={tabbable ? 0 : -1} title="点击跳转到这句歌词" onClick={() => onJump(line.time)}
    onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); event.stopPropagation(); onJump(line.time) }
    }}>
    <span>{line.text || '♪'}</span>
    {line.translation && <span className="lyric-translation">{line.translation}</span>}
  </button>
})

export default function SyncedLyrics({ songId, visible = true }: { songId: number; visible?: boolean }) {
  const [lines, setLines] = useState<LyricLine[]>([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  const [error, setError] = useState(false)
  const fontSize = useLyricsSettings(state => state.fontSize)
  // Zustand only notifies this component when the selected line index changes.
  const index = usePlayerStore(state => activeLyricIndex(lines, state.currentTime))
  const reduced = useReducedMotion()
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const viewportId = useId()
  const y = useMotionValue(0)
  const scrollBounds = useMotionValue<LyricScrollBounds>({ min: 0, max: 0, height: 0 })
  const scrollbarDragging = useRef(false)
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
    const velocity = y.getVelocity()
    animation.current?.stop()
    targetOffset.current = offset
    if (reduced) y.set(-offset)
    else animation.current = animate(y, -offset, {
      type: 'spring', stiffness: manual ? 170 : 100, damping: manual ? 26 : 20,
      mass: 1, velocity, restDelta: .1, restSpeed: 2
    })
  }, [reduced, y])
  const align = useCallback(() => {
    if (scrollbarDragging.current || !current.current.visible || userScrolling.current) return
    const { centers, height } = geometry.current
    const center = centers[Math.max(0, current.current.index)]
    if (center !== undefined) moveTo(center - height / 2)
  }, [moveTo])
  const clearResumeTimer = useCallback(() => {
    timerVersion.current += 1
    clearTimeout(resumeTimer.current)
    resumeTimer.current = undefined
  }, [])
  const pauseFollowing = useCallback(() => {
    clearResumeTimer()
    // The ref closes the same-event race before React commits the visible state.
    if (!userScrolling.current) { userScrolling.current = true; setIsUserScrolling(true) }
  }, [clearResumeTimer])
  const scheduleResume = useCallback(() => {
    clearResumeTimer()
    const version = timerVersion.current
    resumeTimer.current = setTimeout(() => {
      if (version !== timerVersion.current || scrollbarDragging.current) return
      resumeTimer.current = undefined
      userScrolling.current = false
      setIsUserScrolling(false)
      targetOffset.current = null
      align() // Reads the latest highlighted index, never a captured old index.
    }, 2000)
  }, [align, clearResumeTimer])
  const jumpTo = useCallback((timestamp: number) => {
    const state = usePlayerStore.getState()
    if (state.currentSong?.id !== songId || !state.duration || state.isLoading) return
    clearResumeTimer(); userScrolling.current = false; setIsUserScrolling(false)
    state.seekTo(timestamp); state.setPlaying(true)
    align()
  }, [songId, align, clearResumeTimer])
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
    const offset = Math.max(centers[0] - height / 2,
      Math.min(centers[centers.length - 1] - height / 2, (targetOffset.current ?? -y.get()) + delta))
    moveTo(offset, true)
    scheduleResume()
  }

  // Layout cleanup invalidates queued callbacks before a song change/unmount.
  useLayoutEffect(() => {
    clearResumeTimer(); userScrolling.current = false; scrollbarDragging.current = false
    setIsUserScrolling(false)
    return () => {
      clearResumeTimer(); userScrolling.current = false; scrollbarDragging.current = false
      animation.current?.stop(); fontAnimation.current?.stop()
    }
  }, [songId, retry, clearResumeTimer])

  useEffect(() => {
    let cancelled = false
    setLoading(true); setLines([]); setMessage(''); setError(false)
    animation.current?.stop(); targetOffset.current = null; y.set(0)
    void window.musicAuth.getLyrics(songId).then(result => {
      if (cancelled) return
      if (!result.ok) throw new Error(result.error)
      const parsed = parseBilingualLrc(result.data.lrc, result.data.tlyric)
      if (!parsed.some(line => line.text)) setMessage(result.data.instrumental ? '纯音乐，请欣赏' : '暂无可用歌词')
      else setLines(parsed)
    }).catch(cause => {
      if (cancelled) return
      setError(true); setMessage(cause instanceof Error ? cause.message : '歌词加载失败，请重试。')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [songId, retry, y])

  useLayoutEffect(() => {
    const box = viewport.current, rail = track.current
    if (!box || !rail) return
    // Cache geometry after layout changes, never on audio ticks or animation frames.
    const measure = () => {
      const oldCenter = geometry.current.centers[Math.max(0, current.current.index)]
      geometry.current = {
        centers: Array.from(rail.querySelectorAll<HTMLElement>('[data-lyric-index]'), row => row.offsetTop + row.offsetHeight / 2),
        height: box.clientHeight
      }
      const { centers, height } = geometry.current
      scrollBounds.set({ min: (centers[0] ?? 0) - height / 2, max: (centers[centers.length - 1] ?? 0) - height / 2, height })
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
      align()
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box); observer.observe(rail)
    return () => observer.disconnect()
  }, [lines, fontSize, loading, align, reduced, fontScale, y, scrollBounds])
  useLayoutEffect(() => { align() }, [index, visible, align])
  useEffect(() => () => { animation.current?.stop(); fontAnimation.current?.stop(); clearTimeout(resumeTimer.current) }, [])

  return <div className="lyrics-panel" data-user-scrolling={isUserScrolling} style={{ '--lyric-font-size': `${fontSize}px` } as CSSProperties}>
    {loading ? <p className="lyrics-status" role="status">正在加载歌词…</p> : message ? <div className="lyrics-status" role="status">
      <p>{message}</p>{error && <button type="button" className="lyrics-retry" onClick={() => setRetry(value => value + 1)}>重新加载</button>}
    </div> : <div className="lyrics-scroller"><div id={viewportId} ref={viewport} className="lyrics-lines lyrics-synced lyrics-viewport" tabIndex={0} role="region" aria-label="实时歌词，可用滚轮或方向键浏览"
      onWheel={event => browse(event.deltaY * (event.deltaMode === 1 ? 20 : event.deltaMode === 2 ? geometry.current.height : 1))}
      onTouchStart={event => { touchY.current = event.touches[0].clientY }}
      onTouchMove={event => { const next = event.touches[0].clientY; browse(touchY.current - next); touchY.current = next }}
      onKeyDown={event => {
        const steps: Record<string, number> = { ArrowDown: 64, ArrowUp: -64, PageDown: geometry.current.height * .8, PageUp: -geometry.current.height * .8, Home: -Infinity, End: Infinity }
        if (event.key in steps) { event.preventDefault(); browse(steps[event.key]) }
      }}>
      <motion.div ref={track} className="lyrics-track" style={{ transform, transformOrigin: '50% 0' }}>
        {lines.map((line, row) => <LyricRow key={`${line.time}-${row}`} line={line} row={row} current={row === index}
          tabbable={visible && row === Math.max(0, index)} onJump={jumpTo} />)}
      </motion.div>
    </div><LyricScrollbar y={y} bounds={scrollBounds} controls={viewportId} onStart={startScrollbar} onOffset={offsetScrollbar} onEnd={endScrollbar} onBrowse={browse} /></div>}
  </div>
}