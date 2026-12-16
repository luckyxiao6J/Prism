import { create } from 'zustand'
import { resolveRecommendation, loadUnavailableRecommendations, recommendationAccountKey, saveUnavailableRecommendations } from './recommendationPlayback.ts'
import { useConnectionStore } from './useConnectionStore.ts'
import { trackKey } from '../../shared/track-ref.ts'
import { listQueueFrom, shuffleQueueFromCurrent, type PlayMode } from './queueOrder.ts'
import type { PlaylistTrack, PlaybackQuality } from '../../shared/auth'

export interface PlayerSong {
  recommendation?: boolean
  trial?: boolean
  playbackRef?: PlaylistTrack['ref']
  ref?:PlaylistTrack['ref']
  availableSources?: PlaylistTrack['availableSources']
  resumeAt?: number
  id: number
  name: string
  artists: string
  cover: string
  url: string
}

interface PlayerState {
  quality: PlaybackQuality
  unavailableRecommendations: readonly string[]
  currentSource: 'netease'|'qq'|'kugou'
  setQuality: (quality: PlaybackQuality) => Promise<void>
  clearQueue: () => void
  originalQueue: PlaylistTrack[]
  playQueue: PlaylistTrack[]
  currentIndex: number
  playbackSequence: number
  transitionDirection: 1 | -1
  volume: number
  isMuted: boolean
  playMode: PlayMode
  isLoading: boolean
  seekRequest: number
  seekTarget: number
  currentSong: PlayerSong | null
  isPlaying: boolean
  currentTime: number
  duration: number
  hasScrobbled: boolean
  scrobble: (time: number, songId: number, sequence: number) => Promise<void>
  playbackError: string

  setCurrentSong: (song: PlayerSong) => void
  togglePlay: () => void
  setPlaying: (isPlaying: boolean) => void
  setPlaybackError: (message: string) => void
  setProgress: (currentTime: number, duration: number) => void
  seekTo: (currentTime: number) => void
  clearCurrentSong: () => void
  playFromQueue: (queue: PlaylistTrack[], index: number) => Promise<void>
  playNext: () => Promise<void>
  playPrev: () => Promise<void>
  playAtIndex: (index: number, direction?: 1 | -1) => Promise<void>
  handleEnded: () => Promise<void>
  prepareSmartNext: () => Promise<{ song:PlayerSong; valid:() => boolean; commit:(time:number,duration:number)=>boolean } | undefined>
  setVolume: (volume: number) => void
  toggleMute: () => void
  setPlayMode: (mode: PlayMode) => void
  setListMode: () => void
  setSingleMode: () => void
  setShuffleMode: () => void
  togglePlayMode: () => void
}

export const usePlayerStore = create<PlayerState>((set, get) => {
  let requestId = 0
  let lastShuffle: PlaylistTrack[] = []
  async function playAt(queue: PlaylistTrack[], index: number, direction: 1 | -1 = 1, originalQueue?: PlaylistTrack[]): Promise<void> {
    if (!queue.length || !Number.isInteger(index) || index < 0 || index >= queue.length) return
    const ticket = ++requestId
    let track = queue[index]
    set({ ...(originalQueue ? { originalQueue } : {}), playQueue: queue, currentIndex: index, playbackSequence: get().playbackSequence + 1,
      transitionDirection: direction, currentSource:track.ref?.platform||'netease',currentSong: { ...track, url: '' },
      hasScrobbled: false, currentTime: 0, duration: 0, isPlaying: false, isLoading: true, playbackError: '' })
    if (track.recommendation) {
      const account = useConnectionStore.getState()
      const accountKey = recommendationAccountKey(account.accounts)
      const quality = get().quality
      let skipped = false
      const unavailableMessage = '这首歌在当前账号需要 VIP，暂无可用音源'
      for (let offset = 0; offset < queue.length; offset++) {
        const nextIndex = (index + offset) % queue.length
        track = queue[nextIndex]
        const result = await resolveRecommendation(track, account, quality, window.musicAuth, () => ticket === requestId)
        if (ticket !== requestId) return
        const key = accountKey + '|' + trackKey(track)
        const marked = get().unavailableRecommendations
        if (result) {
          if (marked.includes(key)) set({ unavailableRecommendations: saveUnavailableRecommendations(marked.filter(value => value !== key)) })
          set({ currentIndex:nextIndex, currentSong:{ ...track, recommendation:true, playbackRef:result.ref, trial:result.data.trial, url:result.data.url! },
            currentSource:result.ref.platform, isPlaying:true, isLoading:false, playbackError:skipped ? unavailableMessage : result.data.message })
          return
        }
        if (!skipped) set({ playbackError:unavailableMessage })
        skipped = true
        if (!marked.includes(key)) set({ unavailableRecommendations: saveUnavailableRecommendations([...marked, key]) })
      }
      set({ isPlaying:false, isLoading:false, playbackError:unavailableMessage })
      return
    }
    try {
      const result = await (track.ref&&track.ref.platform!=='netease'?window.musicAuth.externalUrl(track.ref):window.musicAuth.getSongUrl(track.id,get().quality))
      if (ticket !== requestId) return
      if (!result.ok) throw new Error(result.error)
      if (!result.data.url) throw new Error(result.data.message || '这首歌暂时无法播放，请尝试下一首。')
      set({ currentSong: { ...track, trial:result.data.trial, url: result.data.url }, isPlaying: true,
        quality: result.data.quality || get().quality, isLoading: false, playbackError: result.data.message || '' })
    } catch (error) {
      if (ticket !== requestId) return
      set({ isPlaying: false, isLoading: false,
        playbackError: error instanceof Error ? error.message : '获取播放地址失败，请重试或切换下一首。' })
    }
  }
  return {
  quality: 'standard', currentSource: 'netease',
  unavailableRecommendations: loadUnavailableRecommendations(),
  clearQueue: () => { if (get().isLoading) { requestId++; set({ isLoading:false }) } lastShuffle = []; set({ originalQueue: [], playQueue: [], currentIndex: -1 }) },
  setQuality: async quality => {
    if (!['standard', 'exhigh', 'lossless'].includes(quality) || get().isLoading || quality === get().quality) return
    const song = get().currentSong
    if (!song) { set({ quality }); return }
    const ticket = ++requestId
    set({ isLoading: true, playbackError: '' })
    try {
      const ref = song.playbackRef ?? song.ref
      const result = await (ref&&ref.platform!=='netease'?window.musicAuth.externalUrl(ref):window.musicAuth.getSongUrl(ref?.trackId ?? song.id,quality))
      if (ticket !== requestId) return
      if (!result.ok) throw new Error(result.error)
      if (!result.data.url) throw new Error(result.data.message || '此音质暂不可用，继续播放原音质。')
      const state = get()
      set({ quality: result.data.quality || quality, currentSong: { ...song, url: result.data.url, trial:result.data.trial, resumeAt: state.currentTime }, playbackSequence: state.playbackSequence + 1, isLoading: false, playbackError: result.data.message || '' })
    } catch (error) { if (ticket === requestId) set({ isLoading: false, playbackError: error instanceof Error ? error.message : '切换音质失败，继续播放原音质。' }) }
  },
  originalQueue: [],
  playQueue: [],
  currentIndex: -1,
  playbackSequence: 0,
  transitionDirection: 1,
  volume: 0.8,
  isMuted: false,
  playMode: 'list',
  isLoading: false,
  seekRequest: 0,
  seekTarget: 0,
  currentSong: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  playbackError: '',
  hasScrobbled: false,
  scrobble: async (time, songId, sequence) => {
    const state = get()
    const playbackRef = state.currentSong?.playbackRef ?? state.currentSong?.ref
    if (state.currentSong?.trial || (playbackRef && playbackRef.platform !== 'netease')) return
    if (!Number.isFinite(time) || time < 30 || state.hasScrobbled || !state.currentSong?.url || state.currentSong.id !== songId || state.playbackSequence !== sequence) return
    // Lock synchronously before IPC; rejection must not create a request storm.
    set({ hasScrobbled: true })
    try {
      console.log('[Scrobble] IPC invoke', { songId, time: Math.floor(time), sequence })
      const result = await window.musicAuth.scrobble(playbackRef?.trackId ?? songId, Math.floor(time))
      console.log('[Scrobble] IPC result', result)
      if (!result.ok) console.warn('[Scrobble]', result.error)
    } catch { console.warn('[Scrobble] 主进程请求失败，本次播放不重复提交。') }
  },

  setCurrentSong: (song) => {
    lastShuffle = []
    requestId += 1
    const queue = [{ ...song, album: '', duration: 0 }]
    set({ currentSong: song, playbackSequence: get().playbackSequence + 1, transitionDirection: 1,
      hasScrobbled: false, currentTime: 0, duration: 0, isPlaying: true, isLoading: false, playbackError: '',
      originalQueue: queue.slice(), playQueue: queue, currentIndex: 0 })
  },

  togglePlay: () => {
    const state = get()
    if (state.isLoading || !state.currentSong) return
    if (!state.currentSong.url) { void playAt(state.playQueue, state.currentIndex); return }
    set({ isPlaying: !state.isPlaying })
  },

  setPlaying: (isPlaying) => set({ isPlaying }),
  setPlaybackError: (playbackError) => set({ playbackError }),

  setProgress: (currentTime, duration) => set({ currentTime, duration }),

  seekTo: (currentTime) =>
    set((state) => ({
      currentTime: Math.max(0, Math.min(currentTime, state.duration)),
      seekTarget: Math.max(0, Math.min(currentTime, state.duration)),
      seekRequest: state.seekRequest + 1,
    })),

  clearCurrentSong: () => {
    lastShuffle = []
    requestId += 1
    set({ currentSong: null, originalQueue: [], playQueue: [], currentIndex: -1, isLoading: false,
      isPlaying: false, hasScrobbled: false, currentTime: 0, duration: 0, playbackError: '' })
  },
  playFromQueue: (queue, index) => {
    if (!queue.length || !Number.isInteger(index) || index < 0 || index >= queue.length) return Promise.resolve()
    const originalQueue = queue.slice(), currentId = queue[index].id
    lastShuffle = []
    const actualQueue = get().playMode === 'shuffle'
      ? shuffleQueueFromCurrent(originalQueue, currentId, listQueueFrom(originalQueue, currentId)) : originalQueue.slice()
    if (get().playMode === 'shuffle') lastShuffle = actualQueue
    return playAt(actualQueue, get().playMode === 'shuffle' ? 0 : index, 1, originalQueue)
  },
  playAtIndex: (index, direction = 1) => playAt(get().playQueue, index, direction),
  playNext: () => {
    const { playQueue, currentIndex } = get()
    return playQueue.length ? playAt(playQueue, (currentIndex + 1) % playQueue.length) : Promise.resolve()
  },
  playPrev: () => {
    const { playQueue, currentIndex } = get()
    return playQueue.length ? playAt(playQueue, (currentIndex - 1 + playQueue.length) % playQueue.length, -1) : Promise.resolve()
  },
  prepareSmartNext: async () => {
    const { playQueue, currentIndex, currentSong, playbackSequence, quality } = get()
    if (!currentSong?.url || currentSong.trial || playQueue.length < 2 || currentIndex < 0) return
    const index = (currentIndex + 1) % playQueue.length
    const next = playQueue[index]
    if (trackKey(next) === trackKey(currentSong)) return
    const current = playQueue[currentIndex]
    if (current?.album && current.album === next.album && current.artists === next.artists) return
    const ticket = requestId
    const account = useConnectionStore.getState()
    const valid = () => {
      const state = get()
      return ticket === requestId && state.playbackSequence === playbackSequence && state.currentSong === currentSong &&
        state.playQueue === playQueue && state.currentIndex === currentIndex && state.isPlaying && !state.isLoading &&
        state.playMode !== 'single' && state.quality === quality && useConnectionStore.getState().revision === account.revision
    }
    let song: PlayerSong
    try {
      if (next.recommendation) {
        const resolved = await resolveRecommendation(next, account, quality, window.musicAuth, valid)
        if (!resolved?.data.url || resolved.data.trial) return
        song = { ...next, playbackRef:resolved.ref, url:resolved.data.url }
      } else {
        const ref = next.ref
        const response = await (ref && ref.platform !== 'netease'
          ? window.musicAuth.externalUrl(ref) : window.musicAuth.getSongUrl(ref?.trackId ?? next.id, quality))
        if (!response.ok || !response.data.url || response.data.trial) return
        song = { ...next, url:response.data.url }
      }
    } catch { return }
    if (!valid()) return
    return { song, valid, commit(time,duration) {
      if (!valid()) return false
      requestId++
      set({ currentSong:song, currentIndex:index, playbackSequence:playbackSequence+1, transitionDirection:1,
        currentSource:song.playbackRef?.platform ?? song.ref?.platform ?? 'netease',
        currentTime:time, duration, isPlaying:true, isLoading:false, hasScrobbled:false, playbackError:'' })
      return true
    } }
  },
  handleEnded: () => {
    const state = get()
    if (!state.playQueue.length) { set({ isPlaying: false }); return Promise.resolve() }
    if (state.playMode === 'single') {
      state.seekTo(0); state.setPlaying(true)
      return Promise.resolve()
    }
    return state.playNext()
  },
  setVolume: (value) => {
    if (!Number.isFinite(value)) return
    const volume = Math.max(0, Math.min(1, value))
    set({ volume, isMuted: volume === 0 })
  },
  toggleMute: () => set(state => state.volume === 0
    ? { volume: 0.8, isMuted: false }
    : { isMuted: !state.isMuted }),
  setPlayMode: mode => {
    if (!['list', 'single', 'shuffle'].includes(mode)) return
    const state = get()
    if (mode === 'single') { set({ playMode: mode }); return }
    const original = state.originalQueue.length ? state.originalQueue : state.playQueue
    const playQueue = mode === 'list'
      ? listQueueFrom(original, state.currentSong?.id)
      : shuffleQueueFromCurrent(original, state.currentSong?.id, lastShuffle.length ? lastShuffle : listQueueFrom(state.playQueue, state.currentSong?.id))
    if (mode === 'shuffle') lastShuffle = playQueue
    // One atomic update notifies both views; keep the current media object and clock intact.
    set({ playMode: mode, originalQueue: state.originalQueue.length ? state.originalQueue : original.slice(),
      playQueue, currentIndex: state.currentSong ? playQueue.findIndex(track => track.id === state.currentSong!.id) : -1 })
  },
  setListMode: () => get().setPlayMode('list'),
  setSingleMode: () => get().setPlayMode('single'),
  setShuffleMode: () => get().setPlayMode('shuffle'),
  togglePlayMode: () => {
    const next = { list: 'single', single: 'shuffle', shuffle: 'list' } as const
    get().setPlayMode(next[get().playMode])
  },
  }
})
