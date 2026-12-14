import { useState } from 'react'
import type { CSSProperties } from 'react'
const labelTints = { netease: '#8e3546', qq: '#326d54', kugou: '#345d87', spotify: '#35643f', apple: '#84526b' }
const labelLetters = { netease: 'N', qq: 'Q', kugou: 'K', spotify: 'S', apple: '♪' }
import type { MusicPlatform } from './MusicConsoleCard'

export default function VinylArtwork({ platform, large = false }: { platform: MusicPlatform; large?: boolean }) {
  const [missing, setMissing] = useState(false)
  return <span className={'vinyl-artwork' + (large ? ' vinyl-artwork-large' : '')}>
    <img className="vinyl-image" src={import.meta.env.BASE_URL + 'assets/vinyl.png'} alt="" draggable={false}
      decoding="async" hidden={missing} onError={() => setMissing(true)} />
    <span className="vinyl-platform-mark overflow-hidden border-0 bg-[radial-gradient(ellipse_at_38%_28%,#1b1b1e,#111114_78%)] shadow-[inset_0_2px_5px_rgba(0,0,0,0.55),inset_0_-1px_0_rgba(255,255,255,0.045)]" aria-hidden="true" style={{ '--vinyl-label-tint': labelTints[platform.id] } as CSSProperties}>
      <span className="pointer-events-none absolute inset-0 rounded-full bg-[var(--vinyl-label-tint)] opacity-20 transition-opacity duration-300 group-hover/vinyl:opacity-30 group-focus-visible/vinyl:opacity-30 motion-reduce:transition-none"/>
      <span className="relative font-light tracking-widest text-white/75 opacity-[.67] text-[clamp(12px,1.6vw,22px)] drop-shadow-[0_1px_0_rgba(0,0,0,0.8)] transition-opacity duration-300 group-hover/vinyl:opacity-100 group-focus-visible/vinyl:opacity-100 motion-reduce:transition-none">{labelLetters[platform.id]}</span>
    </span>
    {missing && <span className="vinyl-placeholder" aria-hidden="true">3D 唱片图片待添加</span>}
  </span>
}
