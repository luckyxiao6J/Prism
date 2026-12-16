import { useLayoutEffect, useRef } from 'react'
import type { MotionValue } from 'motion/react'
import type { LyricWord } from './lyrics'
import { lyricWordProgress } from './lyrics'
import { wordLift } from './lyricPresentation'

// Only the current row subscribes to the shared clock. Settled tokens do no DOM work.
export default function TimedLyricText({ words, time, active, instant, reduced }: {
  words: LyricWord[]; time: MotionValue<number>; active: boolean; instant: boolean; reduced: boolean
}) {
  const ink = useRef<(HTMLSpanElement | null)[]>([])
  const body = useRef<(HTMLSpanElement | null)[]>([])
  const tokens = useRef<(HTMLSpanElement | null)[]>([])
  useLayoutEffect(() => {
    const last = words.map(() => -1)
    const lastLift=words.map(()=>-1)
    const phraseEnd=words.reduce((end,word)=>Math.max(end,word.time+word.duration),0)
    let paintedAt=-Infinity,paintedTime=-Infinity
    const paint = (now: number, settle = false) => {
      const wall=performance.now()
      // Keep the native clock exact, but don't repaint glyph masks at 144/240Hz.
      // Seeks and new rows still land immediately; pointer/scene transforms are
      // independent and continue at the display's refresh rate.
      if(!settle&&!reduced&&now>=paintedTime&&now-paintedTime<.12&&wall-paintedAt<1000/60-1.5)return
      paintedAt=wall;paintedTime=now
      for (let i = 0; i < words.length; i++) {
        const raw = lyricWordProgress(words[i], now)
        const progress = reduced ? now >= words[i].time ? 1 : 0 : raw
        const lift=!reduced?wordLift(words[i],now,phraseEnd):0
        if (last[i] === progress && lastLift[i]===lift && !settle) continue
        const inkChanged = last[i] !== progress
        last[i] = progress
        lastLift[i]=lift
        if (inkChanged && ink.current[i]) {
          ink.current[i]!.style.clipPath = `inset(0 ${(1 - progress) * 100}% 0 0)`
          // Collapse the feather before removing the mask so the last strokes don't flash.
          const edge = progress * 100
          const feather = Math.min(14, edge, 100 - edge)
          ink.current[i]!.style.maskImage = feather > 0
            ? `linear-gradient(to right,#000 ${edge - feather}%,transparent ${edge}%)`
            : 'none'
        }
        if (body.current[i]) body.current[i]!.style.transform = lift > .001 ? `translateY(${-0.038 * lift}em)` : 'none'
        if (inkChanged && tokens.current[i]) tokens.current[i]!.dataset.wordState = progress >= 1 ? 'complete' : progress > 0 ? 'singing' : 'waiting'
      }
    }
    paint(time.get(), instant)
    const overlapping = words[0]?.time <= time.get() && phraseEnd+.32 > time.get()
    return active || overlapping ? time.on('change', value => paint(value)) : undefined
  }, [words, time, active, instant, reduced])
  return <span className="lyric-timed-text">{words.map((word, i) => word.text === '\n' ? <br key={i}/> :
    <span key={i} className="lyric-word lyric-karaoke-word" ref={node => { tokens.current[i] = node }} data-word-start={word.time} data-word-duration={word.duration}>
      <span className="lyric-word-size" aria-hidden="true">{word.text}</span>
      <span className="lyric-word-motion" ref={node => { body.current[i] = node }}>
        <span className="lyric-word-base">{word.text}</span>
        <span className="lyric-word-fill" aria-hidden="true" ref={node => { ink.current[i] = node }}>{word.text}</span>
      </span>
    </span>)}</span>
}
