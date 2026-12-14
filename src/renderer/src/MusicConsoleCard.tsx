import PlatformBadge from './PlatformBadge'
import type { CSSProperties, MouseEvent } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import './music-console.css'

export const musicPlatforms = [
  { id: 'netease', name: '网易云音乐', english: 'NETEASE CLOUD MUSIC', color: '#d7a3a6', note: '让热爱彼此相遇' },
  { id: 'qq', name: 'QQ 音乐', english: 'QQ MUSIC', color: '#a6c9b8', note: '听见生活的每一面' },
  { id: 'kugou', name: '酷狗音乐', english: 'KUGOU MUSIC', color: '#9fb9d7', note: '总有一首，唱进心里' },
  { id: 'spotify', name: 'Spotify', english: 'SPOTIFY', color: '#a4c4a6', note: '发现下一首喜欢' },
  { id: 'apple', name: 'Apple Music', english: 'APPLE MUSIC', color: '#cfaebf', note: '沉浸于每一个音符' }
] as const
export type MusicPlatform = typeof musicPlatforms[number]

export function PlatformMark({ id }: { id: MusicPlatform['id'] }) { return <PlatformBadge source={id} decorative /> }

/** A shared chassis keeps all five connection controls in the same visual family. */
export default function MusicConsoleCard({ platform, onSelect }: {
  platform: MusicPlatform
  onSelect: (platform: MusicPlatform, event: MouseEvent<HTMLButtonElement>) => void
}) {
  const reduced = useReducedMotion()
  return <motion.button type="button" className="music-console" aria-haspopup="dialog"
    aria-label={platform.name + (platform.id === 'netease' ? '，扫码连接' : '，敬请期待')}
    style={{ '--console-accent': platform.color, transformPerspective: 1000 } as CSSProperties}
    initial={false} animate={{ rotateX: reduced ? 0 : 3 }}
    whileHover={reduced ? undefined : { y: -4 }} whileTap={reduced ? undefined : { y: -1 }}
    transition={{ type: 'spring', stiffness: 280, damping: 28, mass: .8 }}
    onClick={event => onSelect(platform, event)}>
    <span className="console-topline" aria-hidden="true"><span>Prism</span><span className="console-fastener" /></span>
    <span className="console-platter" aria-hidden="true">
      <span className="console-platter-ring" />
      <span className="console-mark"><PlatformMark id={platform.id} /></span>
    </span>
    <span className="console-copy"><span className="console-name">{platform.name}</span>
      <span className="console-english">{platform.english}</span>
    </span>
    <span className="console-note">{platform.note}</span>
    <span className="console-bottom">
      <span className="console-level" aria-hidden="true">{[0, 1, 2, 3].map(index => <i key={index} style={{ '--level-delay': index * 70 + 'ms' } as CSSProperties} />)}</span>
      <span className="console-action">{platform.id === 'netease' ? '扫码连接' : '敬请期待'}<ChevronRight size={12} /></span>
    </span>
  </motion.button>
}
