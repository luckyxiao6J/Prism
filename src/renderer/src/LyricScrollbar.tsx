import { useCallback, useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'
import { motion, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'

export interface LyricScrollBounds { min: number; max: number; height: number }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
function thumbSize(bounds: LyricScrollBounds): number {
  return Math.min(bounds.height, Math.max(24, bounds.height ** 2 / Math.max(1, bounds.max - bounds.min + bounds.height)))
}

export default function LyricScrollbar({ y, bounds, controls, onStart, onOffset, onEnd, onBrowse }: {
  y: MotionValue<number>; bounds: MotionValue<LyricScrollBounds>; controls: string
  onStart: () => void; onOffset: (offset: number) => void; onEnd: () => void; onBrowse: (delta: number) => void
}) {
  const rail = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ id: number; top: number; travel: number; grab: number; min: number; max: number } | null>(null)
  const height = useTransform(bounds, thumbSize)
  const transform = useTransform(() => {
    const value = bounds.get(), range = value.max - value.min
    const ratio = range > 0 ? clamp((-y.get() - value.min) / range, 0, 1) : 0
    return `translate3d(0,${ratio * Math.max(0, value.height - thumbSize(value))}px,0)`
  })
  const opacity = useTransform(bounds, value => value.max > value.min && value.height > 0 ? 1 : 0)
  const finish = useCallback(() => {
    const drag = pointer.current
    if (!drag) return
    pointer.current = null
    const element = rail.current
    if (element) {
      delete element.dataset.dragging
      if (element.hasPointerCapture(drag.id)) element.releasePointerCapture(drag.id)
    }
    onEnd()
  }, [onEnd])
  useEffect(() => {
    window.addEventListener('blur', finish)
    const stopBounds = bounds.on('change', finish)
    return () => { window.removeEventListener('blur', finish); stopBounds() }
  }, [finish, bounds])
  useEffect(() => {
    let previous = -1
    const update = () => {
      const value = bounds.get(), range = value.max - value.min
      const percent = Math.round(range > 0 ? clamp((-y.get() - value.min) / range, 0, 1) * 100 : 0)
      if (percent !== previous) { rail.current?.setAttribute('aria-valuenow', String(percent)); previous = percent }
    }
    update()
    const stopY = y.on('change', update), stopBounds = bounds.on('change', update)
    return () => { stopY(); stopBounds() }
  }, [y, bounds])
  const apply = (clientY: number) => {
    const drag = pointer.current
    if (!drag) return
    const ratio = clamp((clientY - drag.top - drag.grab) / drag.travel, 0, 1)
    onOffset(drag.min + ratio * (drag.max - drag.min))
  }
  const down = (event: PointerEvent<HTMLDivElement>) => {
    const value = bounds.get()
    if (event.button !== 0 || pointer.current || value.max <= value.min || !value.height) return
    event.preventDefault(); event.stopPropagation()
    const rect = event.currentTarget.getBoundingClientRect(), size = thumbSize(value)
    const travel = Math.max(1, value.height - size)
    const top = clamp((-y.get() - value.min) / (value.max - value.min), 0, 1) * travel
    const relative = event.clientY - rect.top
    pointer.current = { id: event.pointerId, top: rect.top, travel, min: value.min, max: value.max,
      grab: relative >= top && relative <= top + size ? relative - top : size / 2 }
    onStart()
    event.currentTarget.dataset.dragging = 'true'
    event.currentTarget.setPointerCapture(event.pointerId)
    apply(event.clientY)
  }
  return <div ref={rail} className="lyric-scrollbar" role="scrollbar" aria-label="歌词滚动位置"
    aria-controls={controls} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}
    tabIndex={0} onPointerDown={down}
    onPointerMove={event => { if (pointer.current?.id === event.pointerId) apply(event.clientY) }}
    onPointerUp={event => { if (pointer.current?.id === event.pointerId) finish() }}
    onPointerCancel={finish} onLostPointerCapture={finish}
    onKeyDown={event => {
      const steps: Record<string, number> = { ArrowDown: 48, ArrowUp: -48, PageDown: bounds.get().height * .8, PageUp: -bounds.get().height * .8, Home: -Infinity, End: Infinity }
      if (event.key in steps) { event.preventDefault(); event.stopPropagation(); onBrowse(steps[event.key]) }
    }}>
    <motion.span className="lyric-scroll-thumb" aria-hidden="true" style={{ height, transform, opacity }} />
  </div>
}