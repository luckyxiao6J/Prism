import type { PlatformPlaylist } from '../../shared/platform-library'
import { platformNames } from '../../shared/recommendations'
import { useConnectionStore } from './useConnectionStore'
import { usePlatformLibraryStore } from './usePlatformLibraryStore'
import PlatformBadge from './PlatformBadge'

export function useActivePlatformLibrary() {
  const platform = useConnectionStore(state => state.activePlatform)
  const account = useConnectionStore(state => state.accounts[platform])
  const cached = usePlatformLibraryStore(state => state.libraries[platform])
  const library = account && cached?.accountId === account.accountId && cached.sessionVersion === account.sessionVersion ? cached : undefined
  return { platform, account, library }
}
export default function CloudPlaylists({ selectedId, onOpen, onConnect, onRetry }: { selectedId?: string; onOpen: (playlist: PlatformPlaylist) => void; onConnect: () => void; onRetry: () => void }) {
  const { platform, account, library } = useActivePlatformLibrary()
  return <div className="cloud-playlists" aria-label={platformNames[platform] + '云端歌单'} data-platform={platform}>
    <p className="playlist-group-label">云端</p>
    {!account ? <button type="button" className="account-data-hint" onClick={onConnect}>连接{platformNames[platform]}</button> : <>
      {library?.status === 'loading' && <p className="account-data-hint" role="status">正在读取歌单…</p>}
      {library?.status === 'error' && <div className="account-data-error" role="alert">{library.error}{platform === 'netease' && <button className="cloud-retry" type="button" onClick={onRetry}>重试</button>}</div>}
      {(!library || library.status === 'unavailable') && <p className="account-data-hint">{platform === 'netease' ? '正在准备歌单…' : platformNames[platform] + '歌单尚未接入'}</p>}
      {library?.status === 'ready' && !library.playlists.length && <p className="account-data-hint">暂无云端歌单</p>}
      {library?.playlists.map(item => <button type="button" className="sidebar-playlist" key={item.id} title={item.name} aria-current={selectedId === item.id ? 'page' : undefined} onClick={() => onOpen(item)}><PlatformBadge source={platform}/><span>{item.isLiked ? '我喜欢的音乐' : item.name}</span><small>{item.trackCount}</small></button>)}
    </>}
  </div>
}
export function PlatformLibraryCollection({ onOpen }: { onOpen: (playlist: PlatformPlaylist) => void }) {
  const { platform, account, library } = useActivePlatformLibrary()
  return <section className="platform-library-collection" aria-label={platformNames[platform] + '歌单'}>
    <div className="showcase-section-heading"><h2>{platformNames[platform]}的歌单</h2></div>
    {library?.playlists.length ? <div className="showcase-grid">{library.playlists.map(playlist => <button className="showcase-card" key={playlist.id} onClick={() => onOpen(playlist)}><span className="showcase-card-image showcase-artwork">{playlist.cover ? <img src={playlist.cover} alt="" loading="lazy"/> : <PlatformBadge source={platform}/>}</span><span className="showcase-card-title">{playlist.name}</span></button>)}</div> : <p className="account-data-hint">{!account ? '连接平台后查看你的歌单' : library?.status === 'ready' ? '暂无云端歌单' : platformNames[platform] + '歌单尚未接入'}</p>}
  </section>
}
