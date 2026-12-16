import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import SidebarAccount, { Avatar } from './SidebarAccount'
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
import { Compass, Home, ListMusic, ArrowLeft, Search, Plus, Folder, PanelLeftClose, PanelLeftOpen, Settings2, UserRound } from 'lucide-react'

import type { UserProfile, PlaylistSummary } from '../../shared/auth'
import type { AccountDataState } from './useAccountData'
import AudioPlayer from './AudioPlayer'
import PlaylistTracks from './PlaylistTracks'
import PlayerBar from './PlayerBar'
import { useQueueLayoutStore } from './useQueueLayoutStore'
import NowPlaying from './NowPlaying'
import LibraryShowcase from './LibraryShowcase'
import prismLogo from './assets/prism.svg'
import ThemeAtmosphere from './ThemeAtmosphere'
import AppearanceSettings from './AppearanceSettings'
import { useThemeContextStore } from './useThemeContextStore'
import { useNeteaseThemeContext } from './useNeteaseThemeContext'
import SearchPage from './SearchPage'
import SidebarSearch from './SidebarSearch'
import { useSearchHistoryStore } from './useSearchHistoryStore'
import { useLayoutStore } from './useLayoutStore'
import DailyRecommendations from './DailyRecommendations'
import ExplorePage from './ExplorePage'
import { useReducedMotionPreference } from './useReducedMotionPreference'

const navigation = [
  { id: 'search', label: '搜索', icon: Search, title: '搜索音乐' },
  { id: 'home', label: '主页', icon: Home, title: '每日推荐' },
  { id: 'discover', label: '发现', icon: Compass, title: '发现' },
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
  const activeAccount=useConnectionStore(state=>state.accounts[state.activePlatform])
  const [railTooltip,setRailTooltip]=useState<{label:string;top:number}|null>(null)
  const pendingSearchFocus=useRef(false)
  useEffect(()=>{
    if(!collapsed&&pendingSearchFocus.current){pendingSearchFocus.current=false;requestAnimationFrame(()=>document.querySelector<HTMLInputElement>('.sidebar input[type=search]')?.focus())}
    setRailTooltip(null)
  },[collapsed])
  const { message: platformNotice, notify } = useTransientMessage()
  const localPlaylists = useLocalPlaylistStore(state => state.playlists)
  const [selectedLocalId, setSelectedLocalId] = useState<string | null>(null)
  const selectedLocalPlaylist = localPlaylists.find(playlist => playlist.id === selectedLocalId)
  const openLocalPlaylist = (id: string) => { if (!selectedPlaylist && !selectedLocalId) previousView.current = active; setSelectedPlaylist(null); setSelectedLocalId(id); setActive('playlists') }
  const [creatingPlaylist, setCreatingPlaylist] = useState(false)
  const [appearanceOpen,setAppearanceOpen]=useState(false)
  const [active, setActive] = useState<string>('home')
  const [searchDraft,setSearchDraft]=useState(''),[searchQuery,setSearchQuery]=useState(''),[searchRequest,setSearchRequest]=useState(0),[searchBusy,setSearchBusy]=useState(false)
  const submitSearch=(value:string)=>{const text=value.trim();if(!text||searchBusy)return;useSearchHistoryStore.getState().addSearch(text);setSearchDraft(text);setSearchQuery(text);setSearchRequest(v=>v+1);setSelectedPlaylist(null);setSelectedLocalId(null);setActive('search')}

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
  const localThemeCover=selectedLocalPlaylist?.songs[0]?.cover
  useEffect(()=>{
    useThemeContextStore.getState().setLocalBrowsingCover(selectedLocalId?localThemeCover||'':undefined)
    return()=>useThemeContextStore.getState().setLocalBrowsingCover(undefined)
  },[selectedLocalId,localThemeCover])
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
      <ThemeAtmosphere obscured={showNowPlaying}/>
      <AudioPlayer />
      <TitleBar />

      <div className="workspace library-layout relative z-10">
        <motion.div className="sidebar-slot" initial={false} animate={{ width: collapsed ? 104 : 280 }} transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 150, damping: 20, restDelta: .1 }}>
        <aside id="library-sidebar" aria-label={collapsed?'迷你导航栏':'音乐侧边栏'} className={'glass sidebar flex h-screen flex-col '+floatingGlassPanelClassName}>
          {collapsed?<motion.div key="mini-rail" className="sidebar-mini" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.16}}>
            <div className="sidebar-mini-brand"><img src={prismLogo} width={32} height={32} alt="Prism"/><button ref={sidebarReopen} type="button" className="sidebar-toggle" aria-label="展开侧边栏" title="展开侧边栏" aria-controls="library-sidebar" aria-expanded={false} onClick={toggleSidebarFromButton}><PanelLeftOpen size={18} strokeWidth={1.5}/></button></div>
            <nav className="sidebar-mini-nav" aria-label="主导航">{navigation.map(({id,label,icon:Icon})=><button type="button" className={'mini-nav-button '+(active===id?'is-selected':'')} key={id} aria-label={label} title={label} aria-current={active===id?'page':undefined} onPointerEnter={event=>setRailTooltip({label,top:event.currentTarget.getBoundingClientRect().top+22})} onPointerLeave={()=>setRailTooltip(null)} onFocus={event=>setRailTooltip({label,top:event.currentTarget.getBoundingClientRect().top+22})} onBlur={()=>setRailTooltip(null)} onClick={()=>{
              if(id==='search'){pendingSearchFocus.current=true;toggleSidebar();return}
              setActive(id);setSelectedPlaylist(null);setSelectedLocalId(null)
            }}><Icon size={20} strokeWidth={1.5}/></button>)}</nav>
            <button type="button" className="mini-nav-button mini-settings" aria-label="设置与外观" title="设置与外观" onClick={()=>setAppearanceOpen(true)}><Settings2 size={20} strokeWidth={1.5}/></button>
            <button type="button" className="sidebar-mini-account" aria-label={activeAccount?'展开当前账号':'展开账号卡包'} title="展开账号卡包" onClick={toggleSidebarFromButton}>{activeAccount?<Avatar key={activePlatform+activeAccount.accountId} source={activePlatform} nickname={activeAccount.profile.nickname} url={activeAccount.profile.avatarUrl}/>:<UserRound size={20} strokeWidth={1.5}/>}</button>
          </motion.div>:<motion.div key="expanded-sidebar" className="sidebar-expanded-content" initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduced?0:.16}}>
          <div className="sidebar-library-scroll">
          <div className="sidebar-brand mb-12 flex items-center gap-3 px-3">
            <img className="prism-brand-icon" src={prismLogo} alt="" width={40} height={40} />
            <div><p className="text-lg font-semibold tracking-[0.16em]">澄音</p><p className="mt-0.5 text-[10px] tracking-widest text-white/35">PRISM</p></div>
            <button ref={sidebarToggle} type="button" className="sidebar-toggle" aria-label="收起侧边栏" title="收起侧边栏" aria-controls="library-sidebar" aria-expanded={!collapsed} onClick={toggleSidebarFromButton}><PanelLeftClose size={18} strokeWidth={1.6}/></button>
          </div>
          <p className="mb-3 px-3 text-[10px] tracking-[0.2em] text-white/30">音乐资料库</p>
          <SidebarSearch value={searchDraft} onChange={setSearchDraft} onSubmit={submitSearch} disabled={searchBusy}/>
          <nav aria-label="主导航" className="space-y-2">
            {navigation.filter(item=>item.id!=='search'||!!searchQuery).map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => { setActive(id); setSelectedLocalId(null); setSelectedPlaylist(null) }} aria-current={active === id ? 'page' : undefined}
                className={`nav-item flex w-full items-center gap-3 rounded-xl px-4 py-3 text-[13px] transition-opacity ${active === id ? 'nav-active text-white' : 'text-white/50'}`}>
                <Icon size={18} strokeWidth={1.6} /><span>{id==='search'?'搜索结果':label}</span>
              </button>
            ))}
          </nav>
          <button type="button" className="appearance-entry" onClick={()=>setAppearanceOpen(true)} aria-label="设置与外观"><Settings2 size={17} strokeWidth={1.5}/><span>设置</span><small>外观</small></button>
          <section className="user-playlists" aria-label="我的歌单">
            <div className="playlist-section-title"><span>我的歌单</span><button type="button" className="new-playlist-button" aria-label="新建歌单" title="新建歌单" onClick={()=>setCreatingPlaylist(true)}><Plus size={15}/></button>{activePlatform === 'netease' && profile&&<button type="button" disabled={account.playlistsLoading||account.vipLoading} onClick={account.refresh}>刷新</button>}</div>
            <CloudPlaylists selectedId={activePlatform === 'netease' ? selectedPlaylist?.id.toString() : undefined} onOpen={openCloudPlaylist} onConnect={onConnect} onRetry={account.refresh}/>
            {localPlaylists.length>0&&<div className="local-playlists" aria-label="本地歌单"><p className="playlist-group-label">本地</p>{localPlaylists.map(item=><button type="button" className="sidebar-playlist local-playlist-entry" key={item.id} title={item.name} aria-current={selectedLocalId===item.id?'page':undefined} onClick={()=>openLocalPlaylist(item.id)}><Folder size={14} strokeWidth={1.5}/><span>{item.name}</span><small>{item.songs.length}</small></button>)}</div>}
          </section>

          </div>
          <SidebarAccount onLogout={onLogout} onConnect={onConnect}/>
          </motion.div>}
        </aside>
        </motion.div>

        <div className="library-content">


        <motion.main layout="size" layoutDependency={queueDocked+':'+collapsed} transition={reduced?{duration:0}:{type:'spring',stiffness:150,damping:20}} className={'library-main flex min-w-0 flex-1 flex-col px-12 pb-10 pt-10 '+(active === 'discover' ? 'is-explore' : '')}>
          <div className="library-toolbar"><div className="library-location">{(selectedPlaylist || selectedLocalPlaylist || active !== 'home') && <button type="button" className={'library-back '+glassPanelClassName} aria-label="返回音乐资料库" onClick={() => { setSelectedPlaylist(null); setSelectedLocalId(null); setActive(selectedPlaylist || selectedLocalPlaylist ? previousView.current : 'home') }}><ArrowLeft size={18} /></button>}<h1 id="library-page-title" className="text-4xl font-semibold tracking-tight">{selectedLocalPlaylist ? selectedLocalPlaylist.name : selectedPlaylist ? (selectedPlaylist.isLiked ? "我喜欢的音乐" : selectedPlaylist.name) : active==='search'?'“'+searchQuery+'”':current.title}</h1></div><div className="library-toolbar-actions">{collapsed&&<SidebarSearch compact value={searchDraft} onChange={setSearchDraft} onSubmit={submitSearch} disabled={searchBusy}/>}<span ref={setRecommendationActions} className="recommendation-actions"/><button type="button" className={'reconnect-button '+glassPanelClassName} onClick={onConnect}>连接音乐平台</button></div></div>
          <div className="my-7 h-px bg-gradient-to-r from-white/10 to-transparent" />
          {active === 'search' ? <SearchPage query={searchQuery} requestId={searchRequest} onBusyChange={setSearchBusy} cloudPlaylists={profile?account.playlists:null} cloudLoading={!!profile&&account.playlistsLoading} cloudError={profile?account.playlistsError:undefined} onCloudRefresh={account.refresh} onOpenPlaylist={openPlaylist} /> : selectedLocalPlaylist ? <LocalPlaylistDetails playlist={selectedLocalPlaylist} /> : selectedPlaylist ? <PlaylistTracks key={selectedPlaylist.id} playlist={selectedPlaylist} /> : active === 'home' ? <DailyRecommendations key={profile?.userId ?? 'guest'} onConnect={onConnect} actionsHost={recommendationActions}/> : active === 'discover' ? <ExplorePage/> : activePlatform !== 'netease' ? <PlatformLibraryCollection onOpen={openCloudPlaylist}/> : <LibraryShowcase profile={profile} account={account} view={active} onConnect={onConnect} onOpen={openPlaylist}/>}
        </motion.main>
        <PlayerBar onOpen={() => setShowNowPlaying(true)} />
        </div>
        <AnimatePresence initial={false} mode="popLayout">{queueDocked && <QueueSidebar key="queue-sidebar" />}</AnimatePresence>
      </div>
      {collapsed&&railTooltip&&<div className="mini-rail-tooltip" role="tooltip" style={{top:railTooltip.top}}>{railTooltip.label}</div>}

      {platformNotice && <div className={'feature-toast '+floatingGlassPanelClassName} role="status">{platformNotice}</div>}
      {creatingPlaylist && <CreatePlaylistDialog onClose={() => setCreatingPlaylist(false)} refreshCloud={account.refresh} onCreated={result => { setCreatingPlaylist(false); if (result.kind === 'local') openLocalPlaylist(result.playlist.id); else openPlaylist(result.playlist) }} />}
      {appearanceOpen&&<AppearanceSettings onClose={()=>setAppearanceOpen(false)}/>}
      {showNowPlaying && <NowPlaying playlistMenu={{ cloudPlaylists:account.playlists, cloudLoading:account.playlistsLoading, cloudError:account.playlistsError }} onClose={() => setShowNowPlaying(false)} />}
    </div></LayoutGroup>
  )
}
