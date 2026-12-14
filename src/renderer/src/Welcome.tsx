import { PaletteGlow } from './AlbumGlow'
import { useDynamicThemeColor } from './useDynamicThemeColor'
import { floatingGlassPanelClassName } from './glassPanel'
import TitleBar from './TitleBar'
import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import NeteaseQrLogin from './NeteaseQrLogin'
import { musicPlatforms, PlatformMark } from './MusicConsoleCard'
import type { MusicPlatform } from './MusicConsoleCard'
import type { MusicSource } from '../../shared/search'
import type { PlatformIdentity } from '../../shared/platform-auth'
import prismLogo from './assets/prism.svg'
import './darkroom.css'
import VinylArtwork from './VinylArtwork'

const cameraSpring = { type: 'spring' as const, stiffness: 200, damping: 25, mass: 1.25 }

function DeviceFace({ platform }: { platform: MusicPlatform }) {
  return <><VinylArtwork platform={platform} /><span className="camera-device-label"><PlatformMark id={platform.id} /><span>{platform.name}</span></span></>
}

export default function Welcome({ onExplore, onConnected }: { onExplore: () => void; onConnected: (platform: MusicSource, identity: PlatformIdentity) => void }) {
  const theme = useDynamicThemeColor()
  const [selected, setSelected] = useState<MusicPlatform | null>(null)
  const [moving, setMoving] = useState(false)
  const groupId = useId()
  const lastId = useRef<string | null>(null)
  const returning = useRef(false)
  const back = useRef<HTMLButtonElement>(null)
  const reduced = !!useReducedMotion()
  const transition = reduced ? { duration: 0 } : cameraSpring
  const close = () => { returning.current = true; setMoving(true); setSelected(null) }
  useEffect(() => {
    if (!selected) return
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); returning.current = true; setMoving(true); setSelected(null) } }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [selected])
  useEffect(() => {
    if (!selected && !moving && returning.current) {
      const frame = requestAnimationFrame(() => {
        document.querySelector<HTMLButtonElement>('[data-platform="' + lastId.current + '"]')?.focus({ preventScroll: true })
        returning.current = false
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [selected, moving])
  const finished = () => { setMoving(false); if (selected && !returning.current) back.current?.focus({ preventScroll: true }) }
  return <div className="darkroom-shell camera-login">
    <div className="context-atmosphere" aria-hidden="true" data-cover={theme.cover} data-reason={theme.reason}><PaletteGlow palette={theme.palette} status={theme.status}/></div>
    <div className="camera-spotlight" aria-hidden="true" />
    <TitleBar />
    <LayoutGroup id={groupId}>
      <main className="darkroom-stage camera-stage" aria-busy={moving}>
        <section className="darkroom-overview camera-overview" aria-label="选择平台登录" aria-hidden={!!selected} inert={!!selected}>
          <motion.div className="darkroom-intro" animate={{ opacity: selected ? 0 : 1 }} transition={{ duration: reduced ? 0 : .2 }}>
            <img className="camera-logo" src={prismLogo} width={56} height={56} alt="Prism 标志" />
            <div className="darkroom-headline"><h1>澄音</h1><p>选择平台登录</p></div>
          </motion.div>
          <div className="darkroom-devices camera-devices">
            {musicPlatforms.map(platform => <div className="camera-slot" key={platform.id}>
              <AnimatePresence initial={false} mode="sync">{!selected && <motion.button key={platform.id} type="button" className="darkroom-device group/vinyl" data-platform={platform.id}
                aria-label={'连接' + platform.name} disabled={moving || !!selected}
                initial={{ opacity: 0 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: lastId.current === platform.id ? 1 : 0, scale: lastId.current === platform.id || reduced ? 1 : .8 }} transition={{ duration: reduced ? 0 : .22 }}
                whileHover={selected || reduced ? undefined : { y: -4 }}
                onClick={event => { event.currentTarget.blur(); lastId.current = platform.id; returning.current = false; setMoving(true); setSelected(platform) }}>
                <motion.div className="device-chassis camera-device-card" layoutId={'card-' + platform.id}
                  style={{ '--device-color': platform.color } as CSSProperties} transition={transition} onLayoutAnimationComplete={finished}>
                  <DeviceFace platform={platform} />
                </motion.div>
                <span className="device-caption">{platform.id === 'netease' ? '扫码连接' : '即将接入'}</span>
              </motion.button>}</AnimatePresence>
            </div>)}
          </div>
          <motion.button className="darkroom-explore" type="button" animate={{ opacity: selected ? 0 : 1 }} onClick={onExplore}>先随便逛逛 <ArrowUpRight size={14} /></motion.button>
        </section>
        <AnimatePresence initial={false} mode="sync">
          {selected && <motion.section key={selected.id} className="darkroom-connection camera-connection" aria-label={selected.name + '连接'}
            initial={false} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .16 }}>
            <button ref={back} type="button" className="darkroom-back" onClick={close}><ArrowLeft size={17} />选择其他设备</button>
            <div className="camera-hero-column">
              <motion.div className="device-chassis camera-device-card camera-hero-card" layoutId={'card-' + selected.id}
                style={{ '--device-color': selected.color } as CSSProperties} transition={transition}
                onLayoutAnimationComplete={finished} onAnimationComplete={() => { if (reduced) finished() }}>
                <DeviceFace platform={selected} />
              </motion.div>
            </div>
            <motion.div className={'darkroom-panel '+floatingGlassPanelClassName} initial={{ opacity: 0, y: reduced ? 0 : 16 }} animate={{ opacity: 1, y: 0 }}
              transition={reduced ? { duration: 0 } : { ...cameraSpring, delay: .22 }}>
              <p className="darkroom-eyebrow">{selected.english}</p><h1>{selected.id === 'netease' ? '连接，开始聆听。' : '好音乐，即将相遇。'}</h1>
              <p className="darkroom-panel-description">{selected.id === 'netease' ? '打开网易云音乐 App，扫一扫。' : selected.name + '连接功能正在准备中。'}</p>
              {selected.id === 'netease' ? <NeteaseQrLogin onSuccess={profile => onConnected('netease', { accountId: String(profile.userId), nickname: profile.nickname, avatarUrl: profile.avatarUrl })} /> : <div className="darkroom-unavailable"><PlatformMark id={selected.id} /><p>敬请期待</p><button type="button" onClick={close}>返回选择设备</button></div>}
            </motion.div>
          </motion.section>}
        </AnimatePresence>
      </main>
    </LayoutGroup>
  </div>
}