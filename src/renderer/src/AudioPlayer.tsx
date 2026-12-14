import { useEffect, useRef } from 'react'
import { usePlayerStore } from './usePlayerStore'

export default function AudioPlayer() {
  const song = usePlayerStore(state => state.currentSong)
  const isPlaying = usePlayerStore(state => state.isPlaying)
  const playMode = usePlayerStore(state => state.playMode)
  const volume = usePlayerStore(state => state.volume)
  const isMuted = usePlayerStore(state => state.isMuted)
  const seekRequest = usePlayerStore(state => state.seekRequest)
  const control = useRef<{
    play: () => void; pause: () => void; loop: (enabled: boolean) => void
    volume: (value: number, muted: boolean) => void
    seek: (value: number) => void
  } | null>(null)

  useEffect(() => {
    if (!song?.url) return
    const resumeAt = song.resumeAt || 0
    const songId = song.id
    const sequence = usePlayerStore.getState().playbackSequence
    let audio = new Audio()
    let disposed = false
    let version = 0
    let attempt = 0
    let failed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let starting = false
    let lastProgressAt = -Infinity
    const state = usePlayerStore.getState
    const active = () => !disposed && state().currentSong === song
    const fail = () => {
      if (!active()) return
      audio.pause()
      state().setProgress(0, 0)
      state().setPlaying(false)
      failed = true
      state().setPlaybackError('原播放地址和备用地址均无法播放，请换一首歌或稍后重试。')
    }
    const fallback = async () => {
      if (!active()) return
      const ticket = ++version
      clearTimeout(timer)
      audio.onplaying = audio.ontimeupdate = audio.onloadedmetadata = audio.onended = audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      attempt += 1
      if (attempt > 2) { fail(); return }
      state().setPlaybackError(attempt === 1 ? '正在重新获取播放地址…' : '正在尝试网易云备用播放地址…')
      if (attempt === 1) {
        const result = await window.musicAuth.getSongUrl(song.id, state().quality).catch(() => null)
        if (!active() || ticket !== version) return
        if (result?.ok && result.data.url) { load(result.data.url); return }
        void fallback()
      } else load(`https://music.163.com/song/media/outer/url?id=${song.id}.mp3`)
    }
    const play = () => {
      if (!active() || starting) return
      starting = true
      const sourceVersion = version
      clearTimeout(timer)
      timer = setTimeout(() => { if (active() && sourceVersion === version) void fallback() }, 15000)
      void audio.play().catch((error: unknown) => {
        if (!active() || sourceVersion !== version) return
        if (error instanceof Error && error.name === 'AbortError') return
        if (error instanceof Error && error.name === 'NotAllowedError') {
          clearTimeout(timer)
          state().setPlaying(false)
          state().setPlaybackError('请点击底部播放按钮开始播放。')
          return
        }
        console.warn('[AudioPlayer] play rejected', { songId: song.id, attempt, name: error instanceof Error ? error.name : 'unknown' })
        void fallback()
      }).finally(() => { if (sourceVersion === version) starting = false })
    }
    function load(url: string) {
      version += 1
      starting = false
      // A new element prevents queued errors from the old source from failing
      // the replacement source. Promise rejections are guarded by version too.
      audio = new Audio()
      audio.volume = state().volume
      audio.muted = state().isMuted
      audio.loop = state().playMode === 'single'
      const sourceVersion = version
      audio.onplaying = () => {
        if (active() && sourceVersion === version) {
          clearTimeout(timer)
          state().setPlaybackError('')
          progress(true)
        }
      }
      audio.onloadedmetadata = () => {
        if (!active() || sourceVersion !== version) return
        if (resumeAt && Number.isFinite(audio.duration)) audio.currentTime = Math.min(resumeAt, Math.max(0, audio.duration - .1))
        progress(true)
      }
      audio.ontimeupdate = () => {
        if (!active() || sourceVersion !== version) return
        progress()
        void state().scrobble(audio.currentTime, songId, sequence)
      }
      audio.onended = () => {
        if (active() && sourceVersion === version) void state().handleEnded()
      }
      audio.onerror = () => {
        if (!active() || sourceVersion !== version) return
        console.warn('[AudioPlayer] media error', {
          songId, attempt, host: new URL(audio.src).hostname,
          code: audio.error?.code, message: audio.error?.message
        })
        void fallback()
      }
      audio.src = url.replace(/^http:/i, 'https:')
      audio.load()
      if (state().isPlaying) play()
    }
    const progress = (force = false) => {
      const now = performance.now()
      if (!active() || (!force && now - lastProgressAt < 250)) return
      lastProgressAt = now
      state().setProgress(audio.currentTime, Number.isFinite(audio.duration) ? audio.duration : 0)
    }
    control.current = {
      play: () => {
        if (failed) { failed = false; attempt = 0; void fallback() }
        else play()
      },
      pause: () => { clearTimeout(timer); audio.pause() },
      loop: enabled => { audio.loop = enabled },
      volume: (value, muted) => { audio.volume = value; audio.muted = muted },
      seek: (value) => {
        if (Number.isFinite(audio.duration)) {
          const ended = audio.ended
          audio.currentTime = Math.min(value, audio.duration)
          if (ended && state().isPlaying) play()
        }
      }
    }
    load(song.url)
    return () => {
      disposed = true
      clearTimeout(timer)
      control.current = null
      audio.onplaying = audio.ontimeupdate = audio.onloadedmetadata = audio.onended = audio.onerror = null
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
  }, [song])

  useEffect(() => {
    if (isPlaying) control.current?.play()
    else control.current?.pause()
  }, [isPlaying, song])

  useEffect(() => { control.current?.loop(playMode === 'single') }, [playMode, song])
  useEffect(() => { control.current?.volume(volume, isMuted) }, [volume, isMuted])
  useEffect(() => {
    if (seekRequest) control.current?.seek(usePlayerStore.getState().seekTarget)
  }, [seekRequest])

  return null
}
