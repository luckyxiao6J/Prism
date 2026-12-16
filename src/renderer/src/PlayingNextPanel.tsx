import QueueTrackList from './QueueTrackList'
import { floatingGlassPanelClassName } from './glassPanel'
import type { Ref } from 'react'
import { motion, useIsPresent } from 'motion/react'
import { X } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
interface PlayingNextPanelProps {
  panelRef: Ref<HTMLElement>
  reduced: boolean
  folded?: boolean
  docked?: boolean
  onClose: () => void
}
export default function PlayingNextPanel({ panelRef, reduced, onClose, docked = false, folded = false }: PlayingNextPanelProps) {
  const present = useIsPresent()
  const queue = usePlayerStore(state => state.playQueue)
  const index = usePlayerStore(state => state.currentIndex)
  const clearQueue = usePlayerStore(state => state.clearQueue)
  const playAtIndex = usePlayerStore(state => state.playAtIndex)
  return <motion.aside
    ref={panelRef}
    className={`player-queue-drawer rounded-3xl ${floatingGlassPanelClassName} ${docked ? 'queue-layout-column' : ''}`}
    data-fold-mode={folded?'wing':'drawer'} style={{pointerEvents:present?'auto':'none',transformOrigin:'right center'}} inert={!present}
    role={docked ? 'complementary' : 'dialog'} aria-labelledby="playing-next-title"
    initial={{opacity:reduced?1:0,x:reduced?0:folded?36:docked?32:24,rotateY:!reduced&&folded?-36:0}} animate={{opacity:1,x:0,rotateY:!reduced&&folded?-36:0}} exit={{opacity:0,x:reduced?0:folded?36:docked?32:24,rotateY:!reduced&&folded?-36:0}}
    transition={reduced?{duration:0}:{duration:.26,ease:[.2,.75,.25,1]}}
  >
    <div className="queue-content">
    <header className="queue-header border-b border-white/5">
      <strong id="playing-next-title">待播清单</strong>
      <button type="button" className="queue-clear queue-remove" disabled={!queue.length} onClick={clearQueue}>移除全部</button>
      <button type="button" className="queue-close" aria-label="关闭待播清单" title="关闭待播清单" onClick={onClose}><X size={16} strokeWidth={1.5} aria-hidden="true" /></button>
    </header>
    <QueueTrackList queue={queue} currentIndex={index} onPlay={playAtIndex}/>
    </div>
  </motion.aside>
}
