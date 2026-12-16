import { useEffect } from 'react'
import { usePlayerStore } from './usePlayerStore'
import { useThemeStore } from './useThemeStore'
import { buildCoverTheme } from './coverTheme'
import { activeLyricIndex, parseSongLyrics } from './lyrics'
import type { LyricLine } from './lyrics'
import { readLyricTime } from './playbackLyricClock'

export default function DesktopLyricSync() {
  useEffect(() => {
    const bridge = window.desktopLyrics
    if (!bridge) return
    let stop: (() => void) | undefined
    let disposed = false
    let delayMs = 0
    let refresh: (() => void) | undefined
    const connect: Parameters<typeof bridge.subscribe>[0] = ({ open, preferences }) => {
      if (disposed) return
      const changed = delayMs !== preferences.delayMs
      delayMs = preferences.delayMs
      if (open && !stop) {
        const sync = synchronize(bridge, () => delayMs)
        stop = sync.stop
        refresh = sync.refresh
      } else if (open && changed) refresh?.()
      if (!open && stop) { stop(); stop = undefined }
    }
    const unsubscribe = bridge.subscribe(connect)
    void bridge.status().then(connect).catch(console.error)
    return () => { disposed = true; unsubscribe(); stop?.() }
  }, [])
  return null
}

function synchronize(bridge: Window['desktopLyrics'], delayMs: () => number) {
  let alive = true
  let request = 0
  let songKey = ''
  let lines: LyricLine[] = []
  let message = ''
  let lastContent = ''
  let theme = useThemeStore.getState()
  let colors = buildCoverTheme(theme.palette, theme.mode)

  function update(force = false, position?: number) {
    if (!alive) return
    const { currentSong, currentTime, isPlaying, isLoading, playQueue } = usePlayerStore.getState()
    const time = position ?? (currentSong ? readLyricTime(currentSong.id, currentTime) : currentTime)
    const index = activeLyricIndex(lines, time - delayMs() / 1000)
    const line = lines[index]
    const key = songKey + ':' + index + ':' + message
    const hasSong = !!currentSong
    const canToggle = hasSong && !isLoading
    const canSkip = playQueue.length > 0
    const content = [key, colors.accent, colors.glow, theme.mode, currentSong?.cover, isPlaying, hasSong, canToggle, canSkip].join(',')
    if (!force && content === lastContent) return
    lastContent = content
    bridge.publish({
      key, current: line?.text || message || currentSong?.name || '等待播放',
      cover: currentSong?.cover || '',
      next: lines[index+1]?.text || '', translation: line?.translation || '',
      playing: isPlaying, hasSong, canToggle, canSkip, accent: colors.accent, glow: colors.glow, theme: theme.mode
    })
  }

  function syncSong(force = false) {
    const song = usePlayerStore.getState().currentSong
    const ref = song?.playbackRef ?? song?.ref
    const lyricSource = song?.availableSources?.netease?.track
    const lyricId = song && (lyricSource?.id ?? (ref?.platform === 'netease' ? ref.trackId : !ref ? song.id : undefined))
    const key = song ? (song.ref?.platform || 'netease') + ':' + song.id + ':' + lyricId : ''
    if (key === songKey) { update(force); return }
    songKey = key
    const id = ++request
    lines = []
    message = ''
    update(true)
    if (!lyricId) return
    void window.musicAuth.getLyrics(lyricId).then(result => {
      if (!alive || id !== request) return
      if (!result.ok) { message = '暂无可用歌词'; update(true); return }
      lines = parseSongLyrics(result.data).map(({ time, text, translation }) => ({ time, text, translation }))
      if (!lines.length) message = result.data.instrumental ? '纯音乐，请欣赏' : '暂无可用歌词'
      update(true)
    }).catch(() => {
      if (alive && id === request) { message = '暂无可用歌词'; update(true) }
    })
  }

  const stopPlayer = usePlayerStore.subscribe((state, previous) => {
    if (state.currentSong === previous.currentSong && state.seekRequest !== previous.seekRequest) {
      update(true, state.seekTarget)
      return
    }
    if (state.currentSong !== previous.currentSong || state.currentTime !== previous.currentTime ||
        state.isPlaying !== previous.isPlaying || state.isLoading !== previous.isLoading ||
        state.playQueue !== previous.playQueue) {
      syncSong()
    }
  })
  const stopTheme = useThemeStore.subscribe(state => {
    theme = state
    colors = buildCoverTheme(state.palette, state.mode)
    update()
  })
  const stopPlayback = bridge.onPlayback(action => {
    const player = usePlayerStore.getState()
    switch (action) {
      case 'previous': void player.playPrev(); break
      case 'next': void player.playNext(); break
      case 'toggle': if (player.currentSong && !player.isLoading) player.togglePlay(); break
    }
  })
  syncSong(true)
  return { refresh: () => update(), stop: () => { alive = false; stopPlayer(); stopTheme(); stopPlayback() } }
}
