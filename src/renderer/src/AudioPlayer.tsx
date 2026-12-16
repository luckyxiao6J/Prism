import { bindLyricAudio, releaseLyricAudio } from './playbackLyricClock'
import { sampleCoverPalette } from './useImmersivePalette'
import { usePlaybackSettings } from './usePlaybackSettings'
import { listenedSeconds } from './listenedTime'
import { useEffect, useRef } from 'react'
import { usePlayerStore } from './usePlayerStore'
import { useListeningHistoryStore } from './useListeningHistoryStore'

function releaseAudio(audio: HTMLAudioElement) {
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
}

export default function AudioPlayer() {
  const song = usePlayerStore(state => state.currentSong)
  const isPlaying = usePlayerStore(state => state.isPlaying)
  const playMode = usePlayerStore(state => state.playMode)
  const volume = usePlayerStore(state => state.volume)
  const isMuted = usePlayerStore(state => state.isMuted)
  const seekRequest = usePlayerStore(state => state.seekRequest)
  const handoff = useRef<{ song:NonNullable<typeof song>; audio:HTMLAudioElement; outgoing:HTMLAudioElement; finish:()=>void } | null>(null)
  const stopFade = useRef<(() => void) | null>(null)
  useEffect(() => () => { stopFade.current?.() }, [])
  const localHistory = useRef({key:'',recorded:false})
  const control = useRef<{
    play: () => void; pause: () => void; loop: (enabled: boolean) => void
    volume: (value: number, muted: boolean) => void
    seek: (value: number) => void
  } | null>(null)

  useEffect(() => {
    if (!song?.url) return
    const resumeAt = song.resumeAt || 0
    const historyKey = `${song.ref?.platform||'netease'}:${song.ref?.trackId||song.id}`
    if (!resumeAt || localHistory.current.key !== historyKey) localHistory.current = {key:historyKey,recorded:false}
    const songId = song.id
    const sequence = usePlayerStore.getState().playbackSequence
    let audio: HTMLAudioElement
    let candidate: HTMLAudioElement | undefined
    let requested = false
    let startingMix = false
    let preparation: Awaited<ReturnType<ReturnType<typeof usePlayerStore.getState>['prepareSmartNext']>>
    let epoch = 0
    let disposed = false
    let version = 0
    let attempt = 0
    let failed = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let starting = false
    let lastProgressAt = -Infinity
    let lastDiagnosticSecond = -1
    const state = usePlayerStore.getState
    const active = () => !disposed && state().currentSong === song
    const cancelCandidate = () => {
      epoch++
      if (candidate) releaseAudio(candidate)
      candidate = undefined
      preparation = undefined
      startingMix = false
    }
    const smartEnabled = () => usePlaybackSettings.getState().smartTransition && active()
    const stopSettings = usePlaybackSettings.subscribe(settings => {
      if (!settings.smartTransition) { cancelCandidate(); stopFade.current?.() }
    })
    const checkTransition = () => {
      if (!smartEnabled() || !state().isPlaying || audio.seeking || song.trial || audio.loop ||
          !Number.isFinite(audio.duration) || audio.duration < 24) return
      const remaining = audio.duration - audio.currentTime
      if (!requested && remaining <= 20 && remaining > 1) {
        requested = true
        const ticket = epoch
        void state().prepareSmartNext().then(next => {
          if (!next || ticket !== epoch || !smartEnabled() || !next.valid()) return
          preparation = next
          const media = candidate = new Audio()
          media.preload = 'auto'
          media.volume = 0
          media.muted = state().isMuted
          media.src = next.song.url.replace(/^http:/i, 'https:')
          media.load()
          if (next.song.cover) void sampleCoverPalette(next.song.cover).catch(() => {})
        })
      }
      const next = preparation, incoming = candidate
      const target = Math.min(5, Math.max(2, audio.duration * .025))
      if (!next || !incoming || startingMix || incoming.readyState < 3 || remaining > target || remaining < .45 ||
          !next.valid() || !Number.isFinite(incoming.duration) || incoming.duration < 12) return
      startingMix = true
      const outgoing = audio
      void incoming.play().then(() => {
        if (incoming !== candidate) return
        if (!smartEnabled() || !next.valid() || outgoing.ended) { cancelCandidate(); return }
        const span = Math.min(target, outgoing.duration - outgoing.currentTime)
        if (span < .25) { cancelCandidate(); return }
        const started = outgoing.currentTime
        candidate = undefined
        preparation = undefined
        let clock: ReturnType<typeof setInterval>
        const finish = () => {
          clearInterval(clock)
          if (stopFade.current === finish) stopFade.current = null
          if (handoff.current?.audio === incoming) handoff.current = null
          releaseAudio(outgoing)
          incoming.volume = state().volume
          incoming.muted = state().isMuted
        }
        handoff.current = { song:next.song, audio:incoming, outgoing, finish }
        stopFade.current = finish
        clock = setInterval(() => {
          if (incoming.paused || outgoing.ended || !state().isPlaying || state().currentSong !== next.song) { finish(); return }
          // Drive the mix from media time so it stays aligned under renderer throttling.
          const amount = Math.max(0, Math.min(1, (outgoing.currentTime - started) / span))
          outgoing.volume = state().volume * Math.cos(amount * Math.PI / 2)
          incoming.volume = state().volume * Math.sin(amount * Math.PI / 2)
          outgoing.muted = incoming.muted = state().isMuted
          if (amount === 1) finish()
        }, 24)
        if (!next.commit(incoming.currentTime, incoming.duration)) { finish(); releaseAudio(incoming) }
      }).catch(() => { if (incoming === candidate) cancelCandidate() })
    }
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
      if (song.recommendation || (song.ref && song.ref.platform !== 'netease')) { fail(); return }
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
      const promoted = handoff.current?.song === song ? handoff.current.audio : undefined
      audio = promoted ?? new Audio()
      if (promoted) handoff.current = null
      bindLyricAudio(audio, songId)
      if (!promoted) audio.volume = state().volume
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
        checkTransition()
        const heard = listenedSeconds(audio.played)
        if (!localHistory.current.recorded && heard >= 10 && !audio.seeking) {
          localHistory.current.recorded = true
          useListeningHistoryStore.getState().record(song!)
        }
        const eligible = audio.currentTime >= 30 && heard >= 30 && !audio.seeking && !state().hasScrobbled
        const second = Math.floor(audio.currentTime)
        if (second !== lastDiagnosticSecond) {
          lastDiagnosticSecond = second
          console.log('[Scrobble] timeupdate', { songId, source: song?.ref?.platform || 'netease',
            currentTime: audio.currentTime, stateTime: state().currentTime, heard,
            hasScrobbled: state().hasScrobbled, eligible, sequence })
        }
        if (eligible) void state().scrobble(heard, songId, sequence)
      }
      audio.onended = () => {
        if (active() && sourceVersion === version) {
          // Report a genuine completed play before queue advancement changes the sequence.
          void state().scrobble(listenedSeconds(audio.played), songId, sequence)
          cancelCandidate()
          void state().handleEnded()
        }
      }
      audio.onerror = () => {
        if (!active() || sourceVersion !== version) return
        console.warn('[AudioPlayer] media error', {
          songId, attempt, host: new URL(audio.src).hostname,
          code: audio.error?.code, message: audio.error?.message
        })
        void fallback()
      }
      if (!promoted) {
        audio.src = url.replace(/^http:/i, 'https:')
        audio.load()
        if (state().isPlaying) play()
      } else progress(true)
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
        else if (audio.paused !== false) play()
      },
      pause: () => { cancelCandidate(); requested = false; stopFade.current?.(); clearTimeout(timer); audio.pause(); progress(true) },
      loop: enabled => { if (enabled) { cancelCandidate(); requested = false } audio.loop = enabled },
      volume: (value, muted) => { if (!stopFade.current) audio.volume = value; audio.muted = muted },
      seek: (value) => {
        cancelCandidate(); requested = false; stopFade.current?.()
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
      const transferring = handoff.current?.outgoing === audio
      if (!transferring) stopFade.current?.()
      cancelCandidate()
      stopSettings()
      releaseLyricAudio(audio)
      clearTimeout(timer)
      control.current = null
      audio.onplaying = audio.ontimeupdate = audio.onloadedmetadata = audio.onended = audio.onerror = null
      if (!transferring) releaseAudio(audio)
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
