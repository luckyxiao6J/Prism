import { memo, useEffect, useState } from 'react'
import { LoaderCircle, Music2, Play } from 'lucide-react'
import type { PlaylistSummary, PlaylistTrack } from '../../shared/auth'
import { usePlayerStore } from './usePlayerStore'

function formatDuration(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

function TrackArtwork({ cover }: { cover: string }) {
  const [failed, setFailed] = useState(false)
  return <span className="music-track-artwork">
    {cover && !failed ? <img src={cover} width={40} height={40} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <Music2 size={18} aria-hidden="true" />}
  </span>
}

function PlaylistTracks({ playlist }: { playlist: PlaylistSummary }) {
  const [songs, setSongs] = useState<PlaylistTrack[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const currentSong = usePlayerStore(state => state.currentSong)
  const isLoading = usePlayerStore(state => state.isLoading)
  const playFromQueue = usePlayerStore(state => state.playFromQueue)

  useEffect(() => {
    let cancelled = false
    setSongs([])
    setLoading(true)
    setError('')

    void window.musicAuth.getPlaylistTracks(playlist.id).then(result => {
      if (cancelled) return
      if (!result.ok) throw new Error(result.error)
      setSongs(result.data)
    }).catch(cause => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : '读取歌单失败，请稍后重试。')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })

    return () => { cancelled = true }
  }, [playlist.id])

  return <section className="playlist-tracks" aria-label={`${playlist.name}歌曲列表`}>
    <div className="track-list-summary"><span>{loading ? '正在读取歌曲…' : `共 ${songs.length} 首`}</span></div>
    {loading ? <div className="track-list-placeholder" role="status"><LoaderCircle size={20} className="qr-loading" />正在读取完整歌单</div> :
      error ? <p className="account-data-error" role="alert">{error}</p> :
      songs.length === 0 ? <p className="track-list-placeholder">这个歌单还没有歌曲。</p> :
      <div className="music-track-list" role="table" aria-label="歌曲列表" aria-rowcount={songs.length + 1}>
        <div className="music-track-header" role="row">
          <span className="music-track-number" role="columnheader">#</span>
          <span className="music-track-title" role="columnheader">歌曲 / 歌手</span>
          <span className="music-track-album" role="columnheader">专辑</span>
          <span className="music-track-duration" role="columnheader">时长</span>
        </div>
        <div role="rowgroup">{songs.map((song, index) => {
          const current = currentSong?.id === song.id
          return <div key={song.id + '-' + index} className="music-track-row" role="row" aria-current={current ? 'true' : undefined}>
            <span className="music-track-number" role="cell">{index + 1}</span>
            <div className="music-track-title" role="cell">
              <button type="button" className="track-play-button music-track-play" aria-label={(current ? '当前歌曲，' : '') + '播放 ' + song.name + '，' + song.artists}
                onClick={() => { void playFromQueue(songs, index) }} disabled={isLoading && current}>
                <span className="music-track-artwork-control"><TrackArtwork key={song.cover} cover={song.cover} /><span className="music-track-artwork-overlay" aria-hidden="true">{isLoading && current ? <LoaderCircle size={14} className="qr-loading" /> : <Play size={13} fill="currentColor" />}</span></span>
                <span className="music-track-copy"><strong title={song.name}>{song.name}</strong><small title={song.artists}>{song.artists}</small></span>
              </button>
            </div>
            <span className="music-track-album" role="cell" title={song.album}>{song.album}</span>
            <span className="music-track-duration" role="cell">{formatDuration(song.duration)}</span>
          </div>
        })}</div>
      </div>}
  </section>
}

export default memo(PlaylistTracks)
