import { memo } from 'react'
import type { CSSProperties } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { ImmersivePalette } from './immersivePalette'
export default memo(function CloudyBackdrop({ palette, status }: { palette: ImmersivePalette; status: string }) {
  const reduced=useReducedMotion()
  const colors={
    '--cloud-base':palette.base,'--cloud-primary':palette.primary,
    '--cloud-secondary':palette.secondary,'--cloud-accent':palette.accent
  } as CSSProperties
  return <div className="cloudy-atmosphere" data-color={palette.colors.join('|')} data-kind={palette.kind} data-status={status}>
    <AnimatePresence initial={false}>
      <motion.div key={palette.colors.join('|')} className="cloudy-palette" style={colors}
        initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}
        transition={{duration:reduced?0:.85,ease:[.22,1,.36,1]}}/>
    </AnimatePresence>
  </div>
})
