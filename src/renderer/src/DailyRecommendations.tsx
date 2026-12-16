import { createPortal } from 'react-dom'
import { useEffect, useMemo, useState } from 'react'
import { Music2, Play, RefreshCw } from 'lucide-react'
import { loadRecommendationPool, platformNames } from '../../shared/recommendations'
import type { RecommendationPool, RecommendedSong } from '../../shared/recommendations'
import { fetchPlatformRecommendations } from './recommendationProviders'
import { useConnectionStore } from './useConnectionStore'
import { recommendationAccountKey } from './recommendationPlayback'
import { trackKey } from '../../shared/track-ref'
import { usePlayerStore } from './usePlayerStore'
import { useTransientMessage } from './useTransientMessage'
import { floatingGlassPanelClassName } from './glassPanel'
import PlatformBadge from './PlatformBadge'
import PrismGlow from './PrismGlow'

function Cover({ cover }: { cover: string }) {
  const [failed, setFailed] = useState(false)
  return <div className="showcase-artwork">{cover && !failed ? <img src={cover} alt="" loading="lazy" draggable={false} referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <Music2 size={36} strokeWidth={1}/>}</div>
}
export default function DailyRecommendations({ onConnect, actionsHost }: { onConnect: () => void; actionsHost?: HTMLElement | null }) {
  const platforms = useConnectionStore(state => state.connectedPlatforms)
  const accounts = useConnectionStore(state => state.accounts)
  const unavailable = usePlayerStore(state => state.unavailableRecommendations)
  const accountKey = recommendationAccountKey(accounts)
  const revision = useConnectionStore(state => state.revision)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<(RecommendationPool & { key: string }) | null>(null)
  const requestKey = revision + ':' + attempt
  const { message, notify } = useTransientMessage()
  const songs = result?.key === requestKey ? result.songs : []
  const issues = result?.key === requestKey ? result.issues : []
  const loading = platforms.length > 0 && result?.key !== requestKey
  useEffect(() => {
    console.log('[推荐] 已登录平台', [...platforms], requestKey)
    if (!platforms.length) { setResult(null); return }
    let cancelled = false
    void loadRecommendationPool(platforms, fetchPlatformRecommendations).then(pool => {
      if (!cancelled) setResult({ ...pool, key: requestKey })
    }).catch(error => {
      console.log('[推荐] 混排失败',error instanceof Error?error.message:'未知错误')
      if (!cancelled) setResult({ songs: [], issues: platforms.map(platform => ({ platform, message: '推荐加载失败，请稍后重试。' })), key: requestKey })
    })
    return () => { cancelled = true }
  }, [platforms, requestKey])
  const queue = useMemo(() => songs.flatMap(song => {
    const source = song.availableSources[song.recommendationPlatform]
    return source && !source.demo ? [{ ...source.track, recommendation:true, availableSources: song.availableSources }] : []
  }), [songs])
  const play = (song: RecommendedSong) => {
    const source = song.availableSources[song.recommendationPlatform]
    if (!source || source.demo) { notify(platformNames[song.recommendationPlatform] + '音源不可用'); return }
    void usePlayerStore.getState().playFromQueue(queue, queue.findIndex(track => trackKey(track) === trackKey(source.track)))
  }
  if (!platforms.length) return <section className="home-connect-empty" aria-labelledby="connect-recommendations-title"><PrismGlow/><h2 id="connect-recommendations-title">连接你的音乐平台，解锁专属推荐</h2><button type="button" className="showcase-primary" onClick={onConnect}>去连接</button></section>
  return <section className="daily-recommendations library-showcase" aria-labelledby="library-page-title" aria-busy={loading}>
    {actionsHost && createPortal(<button type="button" className="daily-refresh" aria-label="刷新每日推荐" title="刷新每日推荐" disabled={loading} onClick={() => setAttempt(value => value + 1)}><RefreshCw size={17} strokeWidth={1.5}/></button>, actionsHost)}
    {issues.length > 0 && <div className="recommendation-warning" role="alert"><p>{issues.map(issue => platformNames[issue.platform] + '：' + issue.message).join('；')}</p><button type="button" className="showcase-secondary" onClick={() => setAttempt(value => value + 1)}>重新加载</button></div>}
    {loading ? <div className="daily-loading" role="status">正在为你读取今日推荐…</div> : !songs.length ? <div className="showcase-empty"><p>今天暂时没有推荐歌曲，稍后再来看看。</p>{!issues.length && <button type="button" className="showcase-secondary" onClick={() => setAttempt(value => value + 1)}>重新加载</button>}</div> : <><div id="daily-song-grid" className="showcase-grid daily-grid">{songs.map(song => {
      const platform = song.recommendationPlatform
      const source = song.availableSources[platform]
      const demo = source?.demo
      const blocked = source && unavailable.includes(accountKey + '|' + trackKey(source.track))
      return <button type="button" className="showcase-card daily-song" key={song.key} data-platform={platform} data-demo={demo || undefined} aria-label={(demo ? '预览 ' : '播放 ') + song.name + ' · ' + song.artists + (demo ? '（演示）' : '')} onClick={() => play(song)}><div className="showcase-card-image"><Cover key={song.coverUrl} cover={song.coverUrl}/><span className="daily-play" aria-hidden="true"><Play size={19} fill="currentColor"/></span></div><span className="showcase-card-title" title={song.name}>{song.name}</span><span className="daily-track-meta"><PlatformBadge source={platform}/><span className="daily-artist" title={song.artists}>{song.artists}</span>{demo && <small>演示</small>}{blocked && <small>当前账号不可播</small>}</span></button>
    })}</div><p className="daily-end">—— 今天的推荐到底啦 ——</p></>}
    {message && <div className={'feature-toast ' + floatingGlassPanelClassName} role="status">{message}</div>}
  </section>
}
