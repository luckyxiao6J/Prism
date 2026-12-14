import { memo } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useAlbumPalette } from './useAlbumPalette'
export function PaletteGlow({ palette, status = '', duration = 1 }: { palette: [string, string]; status?: string; duration?: number }) {
  const reduced = useReducedMotion()
  return <div className="album-ambient-glow" data-color={palette.join('|')} data-status={status}>
    <AnimatePresence initial={false}><motion.div className="ambient-palette" key={palette.join()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : duration, ease: 'easeInOut' }}>
      <div className="album-glow-orb album-glow-primary" style={{ background: 'radial-gradient(ellipse,' + palette[0] + ' 0%,transparent 70%)' }} />
      <div className="album-glow-orb album-glow-secondary" style={{ background: 'radial-gradient(ellipse,' + palette[1] + ' 0%,transparent 70%)' }} />
    </motion.div></AnimatePresence>
  </div>
}
function AlbumGlow({ cover }: { cover: string; staticGradient?: boolean }) {
  const { palette, status } = useAlbumPalette(cover)
  return <PaletteGlow palette={palette} status={status} />
}
export default memo(AlbumGlow)
