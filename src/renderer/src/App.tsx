import { AnimatePresence, useReducedMotion } from 'motion/react'
import SplashScreen from './SplashScreen'
import TitleBar from './TitleBar'
import { useEffect, useMemo, useState } from 'react'
import Library from './Library'
import { useConnectionStore } from './useConnectionStore'
import { useAccountData } from './useAccountData'
import Welcome from './Welcome'
import { useThemeContextStore } from './useThemeContextStore'
import type { UserProfile } from '../../shared/auth'
import type { MusicSource } from '../../shared/search'
import type { PlatformIdentity } from '../../shared/platform-auth'
import DesktopLyricSync from './DesktopLyricSync'
import CoverThemeProvider from './CoverThemeProvider'

export default function App() {
  const reducedMotion = !!useReducedMotion()
  const [splash, setSplash] = useState(true)
  useEffect(() => { const timer = setTimeout(() => setSplash(false), reducedMotion ? 300 : 1300); return () => clearTimeout(timer) }, [reducedMotion])
  const [showWelcome, setShowWelcome] = useState(true)
  const netease = useConnectionStore(state => state.accounts.netease)
  // Netease-specific data hooks read only that platform's public profile.
  const profile = useMemo<UserProfile | null>(() => {
    if (!netease || !Number.isSafeInteger(Number(netease.accountId)) || Number(netease.accountId) <= 0) return null
    return { userId: Number(netease.accountId), nickname: netease.profile.nickname, avatarUrl: netease.profile.avatarUrl }
  }, [netease?.accountId, netease?.profile.nickname, netease?.profile.avatarUrl, netease?.sessionVersion])
  const account = useAccountData(profile)
  const [restoring, setRestoring] = useState(true)
  const [message, setMessage] = useState('')
  const [messagePlatform, setMessagePlatform] = useState<MusicSource>('netease')

  useEffect(() => {
    let cancelled = false
    async function restore() {
      try {
        if (!window.musicAuth) throw new Error('登录桥接未加载，请重新启动桌面程序。')
        const result = await window.musicAuth.restore()
        if (cancelled) return
        if (!result.ok) { setMessage(result.error); return }
        if (result.data) {
          useConnectionStore.getState().connectPlatform('netease', String(result.data.userId), result.data)
          setShowWelcome(false)
        }
      } catch { if (!cancelled) setMessage('无法恢复登录状态，请重启桌面程序或重新扫码。') }
      finally { if (!cancelled) setRestoring(false) }
    }
    void restore()
    for(const platform of ['qq','kugou'] as const) {
      void window.musicAuth?.restoreExternal?.(platform).then(result=>{
        if(cancelled||!result.ok||!result.data||useConnectionStore.getState().accounts[platform])return
        useConnectionStore.getState().connectPlatform(platform,result.data.accountId,result.data)
        setShowWelcome(false)
      }).catch(()=>setMessage('平台登录恢复失败，请重新扫码。'))
    }
    return () => { cancelled = true }
  }, [])

  function connected(platform: MusicSource, identity: PlatformIdentity) {
    const store = useConnectionStore.getState()
    const previous=store.revision
    store.connectPlatform(platform, identity.accountId, identity)
    if(useConnectionStore.getState().revision===previous)useConnectionStore.setState({revision:previous+1})
    store.setActivePlatform(platform)
    setMessage(''); setShowWelcome(false)
  }
  async function logout(platform: MusicSource = useConnectionStore.getState().activePlatform) {
    try {
      const result = await window.musicAuth.logout(platform)
      if (!result.ok) { setMessagePlatform(platform); setMessage(result.error); return }
      useConnectionStore.getState().disconnectPlatform(platform)
      useThemeContextStore.getState().setPlatformContext(platform, null)
      setMessage('')
      setShowWelcome(useConnectionStore.getState().connectedPlatforms.length === 0)
    } catch { setMessagePlatform(platform); setMessage('退出该平台失败，请稍后重试。') }
  }

  return <>
    <CoverThemeProvider/>
    <DesktopLyricSync/>
    {restoring ? <div className="session-loading"><TitleBar /><span>澄音</span><p>正在恢复你的音乐世界…</p></div> : showWelcome ? <Welcome onExplore={() => setShowWelcome(false)} onConnected={connected} /> :
      <Library profile={profile} onLogout={logout} account={account} onConnect={() => setShowWelcome(true)} />}
    <AnimatePresence>{splash && <SplashScreen key="prism-splash" reduced={reducedMotion}/>}</AnimatePresence>
    {message && <div className="auth-notice" role="alert"><span>{message}</span><button onClick={() => setMessage('')} aria-label="关闭提示">×</button><button onClick={() => { void logout(messagePlatform) }}>清除此平台登录</button></div>}
  </>
}
