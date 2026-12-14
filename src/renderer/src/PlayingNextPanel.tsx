import QueueTrackList from './QueueTrackList'
import { floatingGlassPanelClassName } from './glassPanel'
import type { Ref } from 'react'
import { motion, useIsPresent } from 'motion/react'
import { X } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
interface PlayingNextPanelProps {
  panelRef: Ref<HTMLElement>
  reduced: boolean
  docked?: boolean
  onClose: () => void
}
export default function PlayingNextPanel({ panelRef, reduced, onClose, docked = false }: PlayingNextPanelProps) {
  const present = useIsPresent()
  const queue = usePlayerStore(state => state.playQueue)
  const index = usePlayerStore(state => state.currentIndex)
  const clearQueue = usePlayerStore(state => state.clearQueue)
  const playAtIndex = usePlayerStore(state => state.playAtIndex)
  return <motion.aside
    ref={panelRef}
    className={`player-queue-drawer rounded-3xl ${floatingGlassPanelClassName} ${docked ? 'queue-layout-column' : ''}`}
    style={{willChange:'opacity',pointerEvents:present?'auto':'none'}}
    role={docked ? 'complementary' : 'dialog'} aria-labelledby="playing-next-title"
    initial={{opacity:reduced?1:0,x:docked&&!reduced?32:0}} animate={{opacity:1,x:0}} exit={{opacity:0,x:docked&&!reduced?32:0}}
    transition={reduced?{duration:0}:{type:'spring',stiffness:150,damping:20}}
  >
    <motion.div className="queue-content" initial={{x:reduced||docked?0:48}} animate={{x:0}} exit={{x:reduced||docked?0:48}} transition={{duration:reduced?0:.18,ease:[.22,.8,.25,1]}}>
    <header className="queue-header border-b border-white/5">
      <strong id="playing-next-title">待播清单</strong>
      <button type="button" className="queue-clear queue-remove" disabled={!queue.length} onClick={clearQueue}>移除全部</button>
      <button type="button" className="queue-close" aria-label="关闭待播清单" title="关闭待播清单" onClick={onClose}><X size={16} strokeWidth={1.5} aria-hidden="true" /></button>
    </header>
    <QueueTrackList queue={queue} currentIndex={index} onPlay={playAtIndex}/>
    </motion.div>
  </motion.aside>
}
