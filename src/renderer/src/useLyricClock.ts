import { useLayoutEffect, useRef, useState } from 'react'
import { useMotionValue } from 'motion/react'
import { usePlayerStore } from './usePlayerStore'
import { lyricPresentation } from './lyricPresentation'
import type { LyricLine } from './lyrics'
import { readLyricTime } from './playbackLyricClock'

export function useLyricClock(songId: number, visible: boolean, lines: LyricLine[]) {
  const time = useMotionValue(usePlayerStore.getState().currentTime)
  const [presentation,setPresentation]=useState({index:-1,active:[] as number[]})
  const lastKey=useRef('')
  useLayoutEffect(() => {
    // The CF page keeps lyric markup for the next visit, not a hidden playback
    // animation. Re-entering this effect reads the native clock before paint.
    if(!visible)return
    let frame = 0
    const update = (value: number) => {
      time.set(value)
      const next=lyricPresentation(lines,value),key=next.index+':'+next.active.join(',')
      if(lastKey.current!==key){lastKey.current=key;setPresentation(next)}
    }
    const tick = () => {
      frame = 0
      const state = usePlayerStore.getState()
      if (!visible || document.hidden || !state.isPlaying || state.currentSong?.id !== songId) return
      update(readLyricTime(songId, state.currentTime))
      frame = requestAnimationFrame(tick)
    }
    const schedule = () => {
      const state = usePlayerStore.getState()
      if (!frame && visible && !document.hidden && state.isPlaying && state.currentSong?.id === songId) frame = requestAnimationFrame(tick)
    }
    update(readLyricTime(songId,usePlayerStore.getState().currentTime))
    const unsubscribe = usePlayerStore.subscribe((state, previous) => {
      if (state.currentSong?.id !== songId) return
      if (state.seekRequest !== previous.seekRequest || !state.isPlaying || !visible) update(previous.isPlaying && !state.isPlaying ? readLyricTime(songId, state.currentTime) : state.currentTime)
      if (!state.isPlaying && frame) { cancelAnimationFrame(frame); frame = 0 }
      schedule()
    })
    const visibility = () => {
      if (frame) { cancelAnimationFrame(frame); frame = 0 }
      if (!document.hidden) { update(readLyricTime(songId, usePlayerStore.getState().currentTime)); schedule() }
    }
    document.addEventListener('visibilitychange', visibility)
    schedule()
    return () => { unsubscribe(); cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', visibility) }
  }, [songId, visible, lines, time])
  return { time, index:presentation.index, active:presentation.active }
}
