import SearchCatalogLists from './SearchCatalogLists'
import { addSongsToPlaylist } from './addSongsToPlaylist'
import type { SearchCatalogResult, SearchPlaylist, SearchArtist } from '../../shared/catalog'
import type { PlaylistSummary } from '../../shared/auth'
import { glassPanelClassName, floatingGlassPanelClassName } from './glassPanel'
import { AnimatePresence, motion } from 'motion/react'
import AddToPlaylistMenu from './AddToPlaylistMenu'
import type { PlaylistDestination, PlaylistMenuContext } from './AddToPlaylistMenu'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import PlatformBadge from './PlatformBadge'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal, Plus, Search, X, Music2, ArrowUpRight } from 'lucide-react'
import { buildSearchResults, sourceOrder } from '../../shared/search'
import type { MergedSong, MusicSource } from '../../shared/search'
import { usePlayerStore } from './usePlayerStore'
import { useSearchHistoryStore } from './useSearchHistoryStore'
const names: Record<MusicSource, string> = { netease: '网易云音乐', qq: 'QQ 音乐', kugou: '酷狗音乐', spotify: 'Spotify', apple: 'Apple Music' }
const glassInput = glassPanelClassName + ' rounded-xl'
const glassMenu = floatingGlassPanelClassName + ' rounded-2xl'
function SourceMenu({ song, anchor, onClose, onChoose }: { song: MergedSong; anchor: HTMLElement; onClose: () => void; onChoose: (source: MusicSource) => void }) {
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<CSSProperties>({ visibility: 'hidden' })
  useLayoutEffect(() => {
    const rect = anchor.getBoundingClientRect(), height = panel.current!.offsetHeight
    setPosition({ top: rect.bottom + height + 12 < innerHeight ? rect.bottom + 8 : Math.max(8, rect.top - height - 8), left: Math.max(8, Math.min(rect.right - 248, innerWidth - 256)) })
    panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    const outside = (event: PointerEvent) => { if (!panel.current?.contains(event.target as Node) && !anchor.contains(event.target as Node)) onClose() }
    const dismiss = () => onClose()
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', dismiss); window.addEventListener('scroll', dismiss, true)
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', dismiss); window.removeEventListener('scroll', dismiss, true); if (anchor.isConnected) anchor.focus({ preventScroll: true }) }
  }, [anchor, onClose])
  return createPortal(<div ref={panel} className={'source-menu ' + glassMenu} style={position} role="menu" aria-label="切换音源" onKeyDown={event => {
    if (event.key === 'Escape' || event.key === 'Tab') { if (event.key === 'Escape') event.preventDefault(); onClose(); return }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault(); const buttons = [...panel.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]; const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    buttons[event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length]?.focus()
  }}><p>选择音源</p>{sourceOrder.map(source => <button key={source} role="menuitem" type="button" disabled={!song.availableSources[source]} onClick={() => onChoose(source)}><PlatformBadge source={source} /><span>{source === 'spotify' || source === 'apple' ? '在 ' + names[source] + ' 中打开' : '播放' + names[source] + '音源'}</span>{song.availableSources[source]?.demo && <small>演示</small>}{(source === 'spotify' || source === 'apple') && <ArrowUpRight size={12}/>}</button>)}</div>, document.body)
}
function SearchRow({ song, onChoose, onAdd, destinations, selecting, selected, disabled, onSelect }: { song: MergedSong; onChoose: (song: MergedSong, source: MusicSource) => void; onAdd:(song:MergedSong,target:PlaylistDestination)=>Promise<void>; destinations:PlaylistMenuContext;selecting:boolean;selected:boolean;disabled:boolean;onSelect:()=>void }) {
  const [menu, setMenu] = useState<'source'|'playlist'|null>(null), anchor = useRef<HTMLButtonElement>(null), addAnchor=useRef<HTMLButtonElement>(null)
  const close = useRef(() => setMenu(null)).current
  const sources = sourceOrder.filter(source => song.availableSources[source])
  return <div className="search-song-row" data-selected={selected||undefined}>{selecting&&<input className="search-song-checkbox" type="checkbox" aria-label={'选择歌曲：'+song.name} checked={selected} disabled={disabled} onChange={onSelect}/>}<button className="search-song-main" disabled={disabled} onClick={() => selecting?onSelect():onChoose(song, sources[0])} aria-label={(selecting?'选择 ':'播放 ') + song.name}>{song.cover ? <img src={song.cover} alt="" width={40} height={40} loading="lazy" onError={event => { event.currentTarget.style.visibility = 'hidden' }}/>: <span className="search-art-placeholder"><Music2 size={18}/></span>}<span><strong>{song.name}</strong><small>{song.artists}</small></span></button><span className="search-album" title={song.album || '暂无专辑信息'}>{song.album || '—'}</span><span className="search-source-badges" aria-label={sources.map(source => names[source] + (song.availableSources[source]?.demo ? '（演示）' : '')).join('、')}>{sources.map(source => <span key={source} className="search-source-slot" style={{gridColumn:sourceOrder.indexOf(source)+1}}><PlatformBadge source={source} decorative title={names[source] + (song.availableSources[source]?.demo ? ' · 演示' : '')} /></span>)}</span><span className="search-duration">{Math.floor(song.duration / 60)}:{String(Math.floor(song.duration % 60)).padStart(2, '0')}</span><button ref={addAnchor} type="button" className="search-add" aria-label={'添加到歌单：'+song.name} title="添加到歌单" aria-haspopup="menu" aria-expanded={menu==='playlist'} onClick={()=>setMenu(value=>value==='playlist'?null:'playlist')}><Plus size={17} strokeWidth={1.5}/></button><button ref={anchor} className="search-more" aria-label={'切换音源：' + song.name} aria-haspopup="menu" aria-expanded={menu==='source'} onClick={() => setMenu(value => value==='source'?null:'source')}><MoreHorizontal size={19}/></button>{menu==='source' && anchor.current && <SourceMenu song={song} anchor={anchor.current} onClose={close} onChoose={source => { setMenu(null); onChoose(song, source) }}/>}<AnimatePresence>{menu==='playlist'&&addAnchor.current&&<AddToPlaylistMenu key="add" anchor={addAnchor.current} onClose={close} onAdd={target=>onAdd(song,target)} {...destinations}/>}</AnimatePresence></div>
}
const tabs = [{id:'songs',label:'单曲'},{id:'playlists',label:'歌单'},{id:'artists',label:'歌手'}] as const
type SearchTab = typeof tabs[number]['id']
export default function SearchPage({onCloudRefresh,onOpenPlaylist,...destinations}:PlaylistMenuContext & {onCloudRefresh?:()=>void;onOpenPlaylist?:(playlist:PlaylistSummary)=>void}) {
  const [query,setQuery]=useState(''),[tab,setTab]=useState<SearchTab>('songs'),[rows,setRows]=useState<MergedSong[]>([]),[catalog,setCatalog]=useState<SearchCatalogResult|null>(null)
  const [loading,setLoading]=useState(false),[error,setError]=useState(''),[retry,setRetry]=useState(0),[toast,setToast]=useState(''),[focused,setFocused]=useState(false)
  const [selecting,setSelecting]=useState(false),[selected,setSelected]=useState<Set<string>>(new Set()),[bulkMenu,setBulkMenu]=useState(false),[batchBusy,setBatchBusy]=useState(false)
  const batchLock=useRef(false),bulkAnchor=useRef<HTMLButtonElement>(null),closeBulk=useRef(()=>setBulkMenu(false)).current
  const history=useSearchHistoryStore(state=>state.searchHistory),addSearch=useSearchHistoryStore(state=>state.addSearch),clearHistory=useSearchHistoryStore(state=>state.clearHistory)
  const immediate=useRef(false),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null),alive=useRef(true)
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;if(toastTimer.current)clearTimeout(toastTimer.current)}},[])
  const notify=(text:string)=>{if(!alive.current)return;if(toastTimer.current)clearTimeout(toastTimer.current);setToast(text);toastTimer.current=setTimeout(()=>setToast(''),5000)}
  const clearSelection=()=>{setSelected(new Set());setSelecting(false);setBulkMenu(false)}
  const submit=(value:string)=>{if(!value.trim()||batchLock.current)return;addSearch(value);immediate.current=true;setQuery(value);setRetry(v=>v+1)}
  useEffect(()=>{
    let cancelled=false
    setRows([]);setCatalog(null);setError('');setLoading(!!query.trim());clearSelection()
    const delay=immediate.current?0:300;immediate.current=false
    const timer=setTimeout(async()=>{
      if(!query.trim())return
      try{
        if(tab==='songs'){const result=await window.musicAuth.searchSongs(query.trim());if(cancelled)return;if(!result.ok)throw new Error(result.error);setRows(buildSearchResults(result.data,query.trim()))}
        else{const type=tab==='playlists'?1000:100,result=await window.musicAuth.searchCatalog(query.trim(),type);if(cancelled)return;if(!result.ok)throw new Error(result.error);if(result.data.type!==type)throw new Error('搜索结果分类不一致，请重试。');setCatalog(result.data)}
      }catch(reason){if(!cancelled)setError(reason instanceof Error?reason.message:'搜索失败，请重试。')}
      finally{if(!cancelled)setLoading(false)}
    },delay)
    return()=>{cancelled=true;clearTimeout(timer)}
  },[query,tab,retry])
  const selectedSongs=rows.filter(song=>selected.has(song.key))
  const toggle=(key:string)=>{if(batchLock.current)return;setSelected(old=>{const next=new Set(old);next.has(key)?next.delete(key):next.add(key);return next})}
  const bulkAdd=async(target:PlaylistDestination)=>{
    if(batchLock.current)return
    const snapshot=selectedSongs
    if(!snapshot.length)return
    batchLock.current=true;setBatchBusy(true)
    try{
      const result=await addSongsToPlaylist(snapshot,target)
      if(!alive.current)return
      setSelected(new Set(result.failed.map(item=>item.key)))
      const parts=['已添加 '+result.added+' 首'];if(result.duplicates)parts.push('已存在 '+result.duplicates+' 首');if(result.failed.length)parts.push('失败 '+result.failed.length+' 首')
      notify(parts.join('，')+(result.failed.length?'。'+result.failed[0].error:'。'))
      if(target.source==='netease'&&(result.added||result.duplicates))onCloudRefresh?.()
    }catch(reason){notify(reason instanceof Error?reason.message:'批量添加失败，请重试。');throw reason}
    finally{batchLock.current=false;if(alive.current){setBatchBusy(false);setBulkMenu(false)}}
  }
  const addToPlaylist=async(song:MergedSong,target:PlaylistDestination)=>{
    try {
      if(target.source==='local') {
        const {key:_,...track}=song
        const added=useLocalPlaylistStore.getState().addSongToPlaylist(target.id,track)
        notify(added?'已添加到「'+target.name+'」':'这首歌已在「'+target.name+'」中')
      } else {
        const source=song.availableSources.netease
        if(!source||source.demo||source.track.id<=0)throw new Error('演示音源暂不能添加到网易云歌单，可先保存到本地。')
        const result=await window.musicAuth.addSongToPlaylist({playlistId:target.id,songId:source.track.id})
        if(!result.ok)throw new Error(result.error)
        notify('已添加到「'+target.name+'」')
        if(alive.current)onCloudRefresh?.()
      }
    }catch(error){notify(error instanceof Error?error.message:'添加失败，请稍后重试。');throw error}
  }
  const choose = async (song: MergedSong, source: MusicSource) => {
    addSearch(query)
    const selected = song.availableSources[source]; if (!selected) return
    if (source === 'spotify' || source === 'apple') {
      notify(names[source] + ' 因版权加密，暂不支持内置播放，即将为您跳转至官方网页版或 App。')
      try { const result = await window.musicAuth.openMusicSource(source, song.name + ' ' + song.artists); if (!result.ok) notify(result.error) } catch { notify('打开官方音乐页面失败，请稍后重试。') }
      return
    }
    if (selected.demo) { notify(names[source] + ' 音源尚未接入，当前为演示数据。'); return }
    const queue = rows.flatMap(row => row.availableSources.netease ? [{ ...row.availableSources.netease.track, availableSources: row.availableSources }] : [])
    await usePlayerStore.getState().playFromQueue(queue, queue.findIndex(track => track.id === selected.track.id))
    const failure = usePlayerStore.getState().playbackError; if (failure) notify(failure)
  }
  const openPlaylist=(item:SearchPlaylist)=>{addSearch(query);onOpenPlaylist?.({id:item.id,name:item.name,trackCount:item.trackCount,isLiked:false,cover:item.cover})}
  const openArtist=async(item:SearchArtist)=>{addSearch(query);try{const result=await window.musicAuth.openNeteaseArtist(item.id);if(!result.ok)notify(result.error)}catch{notify('打开歌手页面失败，请稍后重试。')}}
  const total=tab==='songs'?rows.length:catalog?.type===1000?catalog.playlists.length:catalog?.type===100?catalog.artists.length:0
  return <section className="search-page" aria-label="多平台音乐搜索" onFocusCapture={()=>setFocused(true)} onBlurCapture={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setFocused(false)}}>
    <div className={'search-input-shell '+glassInput}><Search size={16} strokeWidth={1.6}/><label className="sr-only" htmlFor="music-search">搜索歌曲、歌单或歌手</label><input autoFocus id="music-search" type="search" autoComplete="off" maxLength={120} placeholder="搜索歌曲、歌手、歌单" disabled={batchBusy} value={query} onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing){event.preventDefault();submit(query)}}} onChange={event=>setQuery(event.target.value)}/>{query&&<button type="button" aria-label="清空搜索" disabled={batchBusy} onClick={()=>setQuery('')}><X size={16}/></button>}</div>
    <div className="search-tabs" role="tablist" aria-label="搜索分类" onKeyDown={event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)||batchBusy)return;event.preventDefault();const index=tabs.findIndex(item=>item.id===tab),next=event.key==='Home'?0:event.key==='End'?2:(index+(event.key==='ArrowLeft'?-1:1)+3)%3;setTab(tabs[next].id);event.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next]?.focus()}}>{tabs.map(item=><button key={item.id} id={'search-tab-'+item.id} type="button" role="tab" aria-selected={tab===item.id} aria-controls="search-results-panel" tabIndex={tab===item.id?0:-1} disabled={batchBusy} onClick={()=>setTab(item.id)}>{item.label}</button>)}</div>
    {focused&&!query.trim()&&history.length>0&&<div className="search-history"><div className="search-history-heading"><span>最近搜索</span><button type="button" onClick={clearHistory}>清除历史</button></div><div className="search-history-chips">{history.map(item=><button type="button" key={item} className={glassPanelClassName} onClick={()=>submit(item)}>{item}</button>)}</div></div>}
    <p className="search-explanation">{tab==='songs'?'网易云实时搜索 · QQ / 酷狗 / Spotify / Apple Music 为合并演示数据':tab==='playlists'?'网易云歌单搜索':'网易云歌手搜索'}</p>
    <AnimatePresence>{selectedSongs.length>0&&<motion.div className={'search-bulk-toolbar '+floatingGlassPanelClassName} initial={{opacity:0,y:-6}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-4}} transition={{duration:.16}} role="group" aria-label="批量操作"><span role="status">{batchBusy?'正在添加…':'已选 '+selectedSongs.length+' 首'}</span><button ref={bulkAnchor} type="button" disabled={batchBusy} aria-haspopup="menu" aria-expanded={bulkMenu} onClick={()=>setBulkMenu(v=>!v)}>全部添加到歌单</button><button type="button" disabled={batchBusy} onClick={clearSelection}>取消选择</button></motion.div>}</AnimatePresence>
    <AnimatePresence>{bulkMenu&&selectedSongs.length>0&&bulkAnchor.current&&<AddToPlaylistMenu key="bulk-add" anchor={bulkAnchor.current} onClose={closeBulk} onAdd={bulkAdd} {...destinations}/>}</AnimatePresence>
    <div id="search-results-panel" className="search-results" role="tabpanel" aria-labelledby={'search-tab-'+tab} aria-busy={loading}>
      {loading?<p role="status" className="search-empty">正在搜索…</p>:error?<div role="alert" className="search-empty">{error}<button onClick={()=>setRetry(v=>v+1)}>重新搜索</button></div>:!query.trim()?<p className="search-empty">输入关键词，连接你的音乐世界。</p>:<><p role="status" className="search-result-count">{total} 个{tab==='songs'?'合并结果':tab==='playlists'?'歌单':'歌手'}</p>
      {tab==='songs'?<><div className="search-selection-controls"><label><input type="checkbox" aria-label="多选" checked={selecting} disabled={batchBusy||!rows.length} onChange={event=>{setSelecting(event.target.checked);setSelected(new Set());setBulkMenu(false)}}/>多选</label></div><div className="search-song-list" data-selecting={selecting}>
      <div className="search-list-header">{selecting&&<input type="checkbox" aria-label="全选当前单曲" checked={rows.length>0&&selectedSongs.length===rows.length} ref={node=>{if(node)node.indeterminate=selectedSongs.length>0&&selectedSongs.length<rows.length}} disabled={batchBusy||!rows.length} onChange={event=>setSelected(event.target.checked?new Set(rows.map(song=>song.key)):new Set())}/>}<span>歌曲 / 歌手</span><span className="search-album">专辑</span><span>音源</span><span className="search-duration">时长</span><span className="search-actions-label">添加</span><span className="search-actions-label">更多</span></div>
      {rows.map(song=><SearchRow key={song.key} song={song} onChoose={choose} onAdd={addToPlaylist} destinations={destinations} selecting={selecting} selected={selected.has(song.key)} disabled={batchBusy} onSelect={()=>toggle(song.key)}/>)}</div></>:catalog&&total>0?<SearchCatalogLists result={catalog} onPlaylist={openPlaylist} onArtist={item=>void openArtist(item)}/>:<p className="search-empty">暂无相关结果，试试其他关键词。</p>}</>}
    </div>{toast&&createPortal(<div className={'music-toast rounded-full '+floatingGlassPanelClassName} role="status" aria-live="polite">{toast}</div>,document.body)}
  </section>
}
