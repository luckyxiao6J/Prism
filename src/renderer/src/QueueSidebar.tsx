import { forwardRef, useEffect, useRef } from 'react'
import { useReducedMotion } from 'motion/react'
import PlayingNextPanel from './PlayingNextPanel'
import { useQueueLayoutStore } from './useQueueLayoutStore'
const QueueSidebar = forwardRef<HTMLElement>(function QueueSidebar(_, forwardedRef) {
 const panel = useRef<HTMLElement>(null)
 const reduced = useReducedMotion()
 const close = () => useQueueLayoutStore.getState().setDocked(false)
 useEffect(() => {
  const element = panel.current
  const trigger = document.querySelector<HTMLButtonElement>('.library-content .queue-trigger')
  const key = (event: KeyboardEvent) => {
   if (event.key !== 'Escape' || document.querySelector('.player-action-sheet') || document.querySelector<HTMLDialogElement>('.now-playing-dialog')?.open) return
   event.preventDefault(); close()
  }
  document.addEventListener('keydown', key)
  return () => {
   document.removeEventListener('keydown', key)
   if ((element?.contains(document.activeElement) || document.activeElement === document.body) && trigger?.isConnected) trigger.focus({ preventScroll: true })
  }
 }, [])
 return <PlayingNextPanel docked panelRef={element => {
  panel.current = element
  if (typeof forwardedRef === 'function') forwardedRef(element)
  else if (forwardedRef) forwardedRef.current = element
 }} reduced={!!reduced} onClose={close} />
})
export default QueueSidebar
