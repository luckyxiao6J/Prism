import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import SidebarAccount from './SidebarAccount'
import { useConnectionStore } from './useConnectionStore'
import type { MusicSource } from '../../shared/search'
import CloudPlaylists, { PlatformLibraryCollection } from './CloudPlaylists'
import type { PlatformPlaylist } from '../../shared/platform-library'
import { platformNames } from '../../shared/recommendations'
import { useTransientMessage } from './useTransientMessage'
import LocalPlaylistDetails from './LocalPlaylistDetails'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import CreatePlaylistDialog from './CreatePlaylistDialog'
import { motion, AnimatePresence, LayoutGroup } from 'motion/react'
import QueueSidebar from './QueueSidebar'
import TitleBar from './TitleBar'
import { useEffect, useRef, useState } from 'react'
import { Compass, Home, ListMusic, ArrowLeft, Search, Plus, Folder, PanelLeftClose, PanelLeftOpen } from 'lucide-react'

import type { UserProfile, PlaylistSummary } from '../../shared/auth'
import type { AccountDataState } from './useAccountData'
import AudioPlayer from './AudioPlayer'
import PlaylistTracks from './PlaylistTracks'
import PlayerBar from './PlayerBar'
import { useQueueLayoutStore } from './useQueueLayoutStore'
import NowPlaying from './NowPlaying'
import LibraryShowcase from './LibraryShowcase'
import prismLogo from './assets/prism.svg'
import { PaletteGlow } from './AlbumGlow'
import { useDynamicThemeColor } from './useDynamicThemeColor'
import { useThemeContextStore } from './useThemeContextStore'
import { useNeteaseThemeContext } from './useNeteaseThemeContext'
import SearchPage from './SearchPage'
import { useLayoutStore } from './useLayoutStore'
import DailyRecommendations from './DailyRecommendations'
import ExplorePage from './ExplorePage'
import { useReducedMotionPreference } from './useReducedMotionPreference'

const navigation = [
  { id: 'search', label: '搜索', icon: Search, title: '搜索音乐' },
  { id: 'home', label: '主页', icon: Home, title: '每日推荐' },
  { id: 'discover', label: '发现', icon: Compass, title: 'Explore' },
  { id: 'playlists', label: '我的歌单', icon: ListMusic, title: '我的歌单' }
] as const

export default function Library({ profile, onLogout, account, onConnect }: { profile: UserProfile | null; onLogout: (platform: MusicSource) => Promise<void>; onConnect: () => void; account: AccountDataState & { refresh: () => void } }) {
  useEffect(() => () => useQueueLayoutStore.getState().setDocked(false), [])
  const [recommendationActions, setRecommendationActions] = useState<HTMLSpanElement | null>(null)
  const collapsed = useLayoutStore(state => state.isSidebarCollapsed)
  const toggleSidebar = useLayoutStore(state => state.toggleSidebar)
  const reduced = useReducedMotionPreference()
  const sidebarToggle = useRef<HTMLButtonElement>(null)
  const sidebarReopen = useRef<HTMLButtonElement>(null)
  const pendingSidebarFocus = useRef(false)
  const toggleSidebarFromButton = () => { pendingSidebarFocus.current = true; toggleSidebar() }
  useEffect(() => {
    if (!pendingSidebarFocus.current) return
    pendingSidebarFocus.current = false
    ;(collapsed ? sidebarReopen.current : sidebarToggle.current)?.focus()
  }, [collapsed])
  const queueDocked = useQueueLayoutStore(state => state.docked)
  const activePlatform = useConnectionStore(state => state.activePlatform)
  const { message: platformNotice, notify } = useTransientMessage()
  const localPlaylists = useLocalPlaylistStore(state => state.playlists)
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null)
  const selectedLocalPlaylist = localPlaylists.find(playlist => playlist.id === selectedLocalId)
  const openLocalPlaylist = (id: string) => { if (!selectedPlaylist && !selectedLocalId) previousView.current = active; setSelectedPlaylist(null); setSelectedLocalId(id); setActive('playlists') }
  const [creatingPlaylist, setCreatingPlaylist] = useState(false)
  const [active, setActive] = useState<string>('home')
  const [showNowPlaying, setShowNowPlaying] = useState(false)
  const current = navigation.find((item) => item.id === active)!
  const previousView = useRef('home')
  const openPlaylist = (playlist: PlaylistSummary) => { useConnectionStore.getState().setActivePlatform('netease'); if (!selectedPlaylist && !selectedLocalId) previousView.current = active; setSelectedLocalId(null); setSelectedPlaylist(playlist); setActive('playlists') }
  const [selectedPlaylist, setSelectedPlaylist] = useState<PlaylistSummary | null>(null)

  const openCloudPlaylist = (playlist: PlatformPlaylist) => {
    if (playlist.platform !== 'netease') { notify(platformNames[playlist.platform] + '歌单读取正在接入'); return }
    const id = Number(playlist.id)
    if (!Number.isSafeInteger(id) || id <= 0) return
    openPlaylist({ ...playlist, id })
  }
  useEffect(() => {
    if (activePlatform !== 'netease' && selectedPlaylist) { setSelectedPlaylist(null); setActive('playlists') }
  }, [activePlatform, selectedPlaylist])
  useNeteaseThemeContext(profile, account)
  const theme = useDynamicThemeColor()
  useEffect(() => {
    useThemeContextStore.getState().setBrowsingContext('netease', selectedPlaylist ? { id: String(selectedPlaylist.id), cover: selectedPlaylist.cover || '' } : undefined)
    let cancelled = false
    if (selectedPlaylist) void window.musicAuth.getPlaylistThemeCover(selectedPlaylist.id).then(result => {
      if (!cancelled && result.ok && result.data) useThemeContextStore.getState().setBrowsingContext('netease', { id: String(selectedPlaylist.id), cover: result.data })
    }).catch(() => { /* Keep the playlist artwork until first-track metadata is available. */ })
    return () => { cancelled = true; useThemeContextStore.getState().setBrowsingContext('netease', undefined) }
  }, [selectedPlaylist])

  return (
    <LayoutGroup id="main-player"><div className={`app-shell relative isolate h-screen overflow-hidden text-zinc-100 ${showNowPlaying?'is-player-open':''} ${queueDocked?'queue-docked':''} ${collapsed?'sidebar-collapsed':''}`}>
      <div className="context-atmosphere" aria-hidden="true" data-platform={theme.activePlatform} data-reason={theme.reason} data-cover={theme.cover}><PaletteGlow palette={theme.palette} status={theme.status} /></div>
      <AudioPlayer />
      <TitleBar />

      <div className="workspace library-layout relative z-10">
        <motion.div className="sidebar-slot" initial={false} animate={{ width: collapsed ? 0 : 280 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 20, restDelta: .1 }}>
        <aside id="library-sidebar" inert={collapsed} aria-hidden={collapsed} className={'glass sidebar flex h-screen flex-col '+floatingGlassPanelClassName}>
          <div className="sidebar-library-scroll">
          <div className="sidebar-brand mb-12 flex items-center gap-3 px-3">
            <img className="prism-brand-icon" src={prismLogo} alt="" width={40} height={40} />
            <div><p className="text-lg font-semibold tracking-[0.16em]">澄音</p><p className="mt-0.5 text-[10px] tracking-widest text-white/35">PRISM</p></div>
            <button ref={sidebarToggle} type="button" className="sidebar-toggle" aria-label="收起侧边栏" title="收起侧边栏" aria-controls="library-sidebar" aria-expanded={!collapsed} onClick={toggleSidebarFromButton}><PanelLeftClose size={18} strokeWidth={1.6}/></button>
          </div>
          <p className="mb-3 px-3 text-[10px] tracking-[0.2em] text-white/30">音乐资料库</p>
          <nav aria-label="主导航" className="space-y-2">
            {navigation.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => { setActive(id); setSelectedLocalId(null); setSelectedPlaylist(null) }} aria-current={active === id ? 'page' : undefined}
                className={`nav-item flex w-full items-center gap-3 rounded-xl px-4 py-3 text-[13px] transition-opacity ${active === id ? 'nav-active text-white' : 'text-white/50'}`}>
                <Icon size={18} strokeWidth={1.6} /><span>{label}</span>
              </button>
            ))}
          </nav>
          <section className="user-playlists" aria-label="我的歌单">
            <div className="playlist-section-title"><span>我的歌单</span><button type="button" className="new-playlist-button" aria-label="新建歌单" title="新建歌单" onClick={()=>setCreatingPlaylist(true)}><Plus size={15}/></button>{activePlatform === 'netease' && profile&&<button type="button" disabled={account.playlistsLoading||account.vipLoading} onClick={account.refresh}>刷新</button>}</div>
            <CloudPlaylists selectedId={activePlatform === 'netease' ? selectedPlaylist?.id.toString() : undefined} onOpen={openCloudPlaylist} onConnect={onConnect} onRetry={account.refresh}/>
            {localPlaylists.length>0&&<div className="local-playlists" aria-label="本地歌单"><p className="playlist-group-label">本地</p>{localPlaylists.map(item=><button type="button" className="sidebar-playlist local-playlist-entry" key={item.id} title={item.name} aria-current={selectedLocalId===item.id?'page':undefined} onClick={()=>openLocalPlaylist(item.id)}><Folder size={14} strokeWidth={1.5}/><span>{item.name}</span><small>{item.songs.length}</small></button>)}</div>}
          </section>

          </div>
          <SidebarAccount onLogout={onLogout} onConnect={onConnect}/>
        </aside>
        </motion.div>

        <div className="library-content">


        <motion.main layout="size" layoutDependency={queueDocked+':'+collapsed} transition={reduced?{duration:0}:{type:'spring',stiffness:150,damping:20}} className={'library-main flex min-w-0 flex-1 flex-col px-12 pb-10 pt-10 '+(active === 'discover' ? 'is-explore' : '')}>
          <div className="library-toolbar"><div className="library-location"><button ref={sidebarReopen} type="button" className="sidebar-toggle sidebar-reopen" hidden={!collapsed} aria-label="展开侧边栏" title="展开侧边栏" aria-controls="library-sidebar" aria-expanded={!collapsed} onClick={toggleSidebarFromButton}><PanelLeftOpen size={20} strokeWidth={1.6}/></button>{(selectedPlaylist || selectedLocalPlaylist || active !== 'home') && <button type="button" className={'library-back '+glassPanelClassName} aria-label="返回音乐资料库" onClick={() => { setSelectedPlaylist(null); setSelectedLocalId(null); setActive(selectedPlaylist || selectedLocalPlaylist ? previousView.current : 'home') }}><ArrowLeft size={18} /></button>}<h1 id="library-page-title" className="text-4xl font-semibold tracking-tight">{selectedLocalPlaylist ? selectedLocalPlaylist.name : selectedPlaylist ? (selectedPlaylist.isLiked ? "我喜欢的音乐" : selectedPlaylist.name) : current.title}</h1></div><div className="library-toolbar-actions"><span ref={setRecommendationActions} className="recommendation-actions"/><button type="button" className={'reconnect-button '+glassPanelClassName} onClick={onConnect}>连接音乐平台</button></div></div>
          <div className="my-7 h-px bg-gradient-to-r from-white/10 to-transparent" />
          {active === 'search' ? <SearchPage cloudPlaylists={profile?account.playlists:null} cloudLoading={!!profile&&account.playlistsLoading} cloudError={profile?account.playlistsError:undefined} onCloudRefresh={account.refresh} onOpenPlaylist={openPlaylist} /> : selectedLocalPlaylist ? <LocalPlaylistDetails playlist={selectedLocalPlaylist} /> : selectedPlaylist ? <PlaylistTracks key={selectedPlaylist.id} playlist={selectedPlaylist} /> : active === 'home' ? <DailyRecommendations key={profile?.userId ?? 'guest'} onConnect={onConnect} actionsHost={recommendationActions}/> : active === 'discover' ? <ExplorePage/> : activePlatform !== 'netease' ? <PlatformLibraryCollection onOpen={openCloudPlaylist}/> : <LibraryShowcase profile={profile} account={account} view={active} onConnect={onConnect} onOpen={openPlaylist}/>}
        </motion.main>
        <PlayerBar onOpen={() => setShowNowPlaying(true)} />
        </div>
        <AnimatePresence initial={false} mode="popLayout">{queueDocked && <QueueSidebar key="queue-sidebar" />}</AnimatePresence>
      </div>

      {platformNotice && <div className={'feature-toast '+floatingGlassPanelClassName} role="status">{platformNotice}</div>}
      {creatingPlaylist && <CreatePlaylistDialog onClose={() => setCreatingPlaylist(false)} refreshCloud={account.refresh} onCreated={result => { setCreatingPlaylist(false); if (result.kind === 'local') openLocalPlaylist(result.playlist.id); else openPlaylist(result.playlist) }} />}
      {showNowPlaying && <NowPlaying onClose={() => setShowNowPlaying(false)} />}
    </div></LayoutGroup>
  )
}
