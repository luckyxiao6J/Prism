import { useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { motion } from 'motion/react'
import { UserRound, X, Plus } from 'lucide-react'
import type { MusicSource } from '../../shared/search'
import type { PlatformAccount } from '../../shared/platform-auth'
import { platformNames } from '../../shared/recommendations'
import { useConnectionStore } from './useConnectionStore'
import MembershipBadge from './MembershipBadge'
import { useReducedMotionPreference } from './useReducedMotionPreference'
import { getWalletLayout, walletFanTransition, walletSpring } from './walletLayout'

const tints: Record<MusicSource, string> = { netease: '152 56 73', qq: '45 126 98', kugou: '53 102 163', spotify: '73 119 80', apple: '132 80 106' }
export function Avatar({ source, nickname, url }: { source: MusicSource; nickname: string; url: string }) {
  const [failed, setFailed] = useState(false)
  return url && !failed ? <img src={url} alt="" className="account-avatar" draggable={false} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <span className="wallet-avatar-fallback" title={nickname + '的头像暂不可用'}><UserRound size={16} strokeWidth={1.5} aria-hidden="true"/></span>
}
function WalletCard({ platform, account, index, count, expanded, cardHeight, step, highlighted, dimmed, selected, busy, reduced, onHighlight, onUnhighlight, onSelect, onLogout, register }: {
  platform: MusicSource; account: PlatformAccount; index: number; count: number; expanded: boolean; cardHeight: number; step: number; highlighted: boolean; dimmed: boolean; selected: boolean; busy: boolean; reduced: boolean;
  onHighlight: () => void; onUnhighlight: () => void; onSelect: (keyboard: boolean) => void; onLogout: (keyboard: boolean) => void; register: (element: HTMLButtonElement | null) => void
}) {
  const front = index === 0, interactive = front || expanded
  const transition = reduced ? { duration: 0 } : walletSpring
  return <motion.div layout={reduced ? false : 'position'} layoutDependency={index} className="wallet-card-row" aria-hidden={!interactive}
    initial={false} animate={{ height: front ? cardHeight : expanded ? step : 0, opacity: interactive ? 1 : 0 }}
    transition={reduced ? { duration: 0 } : { ...walletFanTransition, layout:walletSpring }}
    style={{ zIndex: count - index, pointerEvents: interactive ? 'auto' : 'none' }}>
    <div className="wallet-card-slot" data-platform={platform} data-front={front} data-highlighted={highlighted} data-active={selected}
    style={{ '--wallet-tint': tints[platform] } as CSSProperties}
    onPointerEnter={onHighlight} onPointerLeave={onUnhighlight} onFocusCapture={onHighlight}>
    <motion.div className="wallet-card-body" animate={{ y: highlighted && !reduced ? -4 : 0, scale: reduced ? 1 : highlighted ? 1.02 : dimmed ? .99 : 1, opacity:dimmed ? .82 : 1 }} transition={transition}>
      <div className="wallet-card-surface">
      <motion.span className="wallet-card-highlight" aria-hidden="true" animate={{ opacity: highlighted ? 1 : selected ? .25 : 0 }} transition={transition}/>
      <Avatar key={platform + ':' + account.accountId + ':' + account.profile.avatarUrl} source={platform} nickname={account.profile.nickname} url={account.profile.avatarUrl}/>
      <div className="account-info"><p title={account.profile.nickname}>{account.profile.nickname}</p><div className="wallet-platform-row"><span className="wallet-platform-name">{platformNames[platform]}</span><MembershipBadge platform={platform} membership={account.vip || undefined}/></div></div>
      </div>
    <button ref={register} type="button" className="wallet-card-select" data-wallet-select={platform} aria-label={'切换至' + platformNames[platform] + '账号：' + account.profile.nickname} aria-pressed={selected} aria-expanded={front ? expanded : undefined} disabled={!interactive} tabIndex={interactive ? 0 : -1} onClick={event => onSelect(event.detail === 0)}/>
    <button type="button" className="wallet-signout" data-wallet-logout={platform} aria-label={'退出' + platformNames[platform]} title={'退出' + platformNames[platform]} disabled={!interactive || busy} tabIndex={interactive ? 0 : -1} onClick={event => { event.stopPropagation(); onLogout(event.detail === 0) }}><X size={12} strokeWidth={1.6}/></button>
    </motion.div>
    </div>
  </motion.div>
}
export default function SidebarAccount({ onLogout, onConnect }: { onLogout: (platform: MusicSource) => Promise<void>; onConnect: () => void }) {
  const active = useConnectionStore(state => state.activePlatform)
  const platforms = useConnectionStore(state => state.connectedPlatforms)
  const accounts = useConnectionStore(state => state.accounts)
  const selectPlatform = useConnectionStore(state => state.setActivePlatform)
  const reduced = useReducedMotionPreference()
  const [pointerInside, setPointerInside] = useState(false), [keyboardOpen, setKeyboardOpen] = useState(false), [touchOpen, setTouchOpen] = useState(false), [closed, setClosed] = useState(false)
  const [highlight, setHighlight] = useState<MusicSource | null>(null), [busy, setBusy] = useState<MusicSource | null>(null)
  const [bounds, setBounds] = useState({ height: 300, cardHeight: 72 })
  const root = useRef<HTMLDivElement>(null), buttons = useRef(new Map<MusicSource, HTMLButtonElement>()), suppressFocus = useRef(false)
  const pendingCardFocus = useRef<MusicSource | null>(null)
  // Focus after React enables the back cards, rather than racing the commit.
  useLayoutEffect(() => {
    const platform = pendingCardFocus.current
    const button = platform && buttons.current.get(platform)
    if (button && !button.disabled) { pendingCardFocus.current = null; button.focus({ preventScroll: true }) }
  })
  const hintId = useId()
  const ordered = [...platforms.filter(platform => !!accounts[platform])].sort((a, b) => a === active ? -1 : b === active ? 1 : 0)
  const expanded = ordered.length > 1 && !closed && (pointerInside || keyboardOpen || touchOpen)
  const layout = getWalletLayout(ordered.length, expanded, bounds.cardHeight, bounds.height)
  useLayoutEffect(() => {
    const element = root.current, sidebar = element?.closest<HTMLElement>('.sidebar')
    if (!element || !sidebar) return
    const measure = () => {
      const style = getComputedStyle(sidebar), available = sidebar.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      const cardHeight = parseFloat(getComputedStyle(element).getPropertyValue('--wallet-card-height')) || 72
      // The upper sidebar keeps its own scrolling area; cards never overlay navigation or playlists.
      const height = Math.max(cardHeight + 24, Math.min(420, available - Math.min(300, Math.max(176, available * .48)) - 12))
      setBounds(old => Math.abs(old.height - height) < .1 && old.cardHeight === cardHeight ? old : { height, cardHeight })
    }
    measure(); const observer = new ResizeObserver(measure); observer.observe(sidebar); window.addEventListener('resize', measure)
    return () => { observer.disconnect(); window.removeEventListener('resize', measure) }
  }, [])
  const focusActive = () => {
    suppressFocus.current = true
    requestAnimationFrame(() => { buttons.current.get(useConnectionStore.getState().activePlatform)?.focus({ preventScroll: true }); requestAnimationFrame(() => { suppressFocus.current = false }) })
  }
  const choose = (platform: MusicSource, keyboard: boolean) => {
    if (!expanded && ordered.length > 1 && platform === ordered[0] && !keyboard) { setClosed(false); setTouchOpen(true); return }
    selectPlatform(platform); setClosed(true); setKeyboardOpen(false); setTouchOpen(false); setHighlight(null); focusActive()
  }
  const logout = async (platform: MusicSource, keyboard: boolean) => {
    if (busy) return
    setBusy(platform)
    try { await onLogout(platform) } finally { setBusy(null); if (keyboard) focusActive() }
  }
  const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setClosed(true); setKeyboardOpen(false); setTouchOpen(false); setHighlight(null); focusActive(); return }
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key) || ordered.length < 2) return
    event.preventDefault(); setClosed(false); setKeyboardOpen(true)
    const visualOrder = [...ordered].reverse()
    const index = visualOrder.findIndex(platform => buttons.current.get(platform) === document.activeElement)
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? visualOrder.length - 1 : (Math.max(0, index) + (event.key === 'ArrowDown' ? 1 : -1) + visualOrder.length) % visualOrder.length
    const target = visualOrder[next], button = buttons.current.get(target)
    if (expanded && button && !button.disabled) button.focus({ preventScroll: true })
    else pendingCardFocus.current = target
  }
  return <div ref={root} className="sidebar-account-block account-wallet" role="group" aria-label="已登录账号卡包" aria-describedby={hintId} data-expanded={expanded} data-count={ordered.length}
    onPointerEnter={event => { if (event.pointerType !== 'touch') { setPointerInside(true); setClosed(false) } }} onPointerLeave={() => { setPointerInside(false); setHighlight(null) }}
    onFocusCapture={event => { if (!suppressFocus.current && event.target instanceof HTMLElement && event.target.matches(':focus-visible')) { setClosed(false); setKeyboardOpen(true) } }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) { setKeyboardOpen(false); setTouchOpen(false); setHighlight(null) } }} onKeyDown={keyDown}>
    <p id={hintId} className="sr-only">悬停查看叠放账号卡包。方向键浏览卡片，回车切换账号，Escape 收起。</p>
    {ordered.length>0 && <button type="button" className="wallet-add-provider" onClick={onConnect} aria-label="连接音乐平台" title="连接音乐平台"><Plus size={16} strokeWidth={1.45}/></button>}
    {ordered.length ? <motion.div className="wallet-stage" initial={false}
      animate={{ height: layout.height, paddingTop: expanded ? 6 : 6 + layout.edges * 9 }}
      transition={reduced ? { duration: 0 } : walletFanTransition}>
      <div className="wallet-stack-edges" aria-hidden="true">{Array.from({ length: layout.edges }, (_, index) => <span key={index} style={{ top: 6 + index * 9, left: 15 - index * 3, right: 15 - index * 3 }}/>)}</div>
      {ordered.map((platform, index) => <WalletCard key={platform} platform={platform} account={accounts[platform]!} index={index} count={ordered.length} expanded={expanded} cardHeight={bounds.cardHeight} step={layout.step} highlighted={highlight === platform} dimmed={expanded && !!highlight && highlight !== platform} selected={platform === active} busy={busy !== null} reduced={reduced}
        onHighlight={() => setHighlight(platform)} onUnhighlight={() => setHighlight(value => value === platform ? null : value)} onSelect={keyboard => choose(platform, keyboard)} onLogout={keyboard => { void logout(platform, keyboard) }} register={element => { if (element) buttons.current.set(platform, element); else buttons.current.delete(platform) }}/>).reverse() }
    </motion.div> : <button type="button" className="sidebar-connect-account" onClick={onConnect}>连接音乐平台</button>}
  </div>
}
