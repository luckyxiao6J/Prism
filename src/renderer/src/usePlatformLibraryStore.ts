import { create } from 'zustand'
import type { MusicSource } from '../../shared/search'
import type { PlatformLibrary, PlatformLibraryUpdate } from '../../shared/platform-library'
import { useConnectionStore } from './useConnectionStore'
interface PlatformLibraryState {
  libraries: Partial<Record<MusicSource, PlatformLibrary>>
  updateLibrary: (platform: MusicSource, accountId: string, sessionVersion: number, update: PlatformLibraryUpdate) => void
}
export const usePlatformLibraryStore = create<PlatformLibraryState>(set => ({
  libraries: {},
  updateLibrary: (platform, accountId, sessionVersion, update) => set(state => {
    const auth = useConnectionStore.getState(), account = auth.accounts[platform]
    if (!auth.authStatus[platform] || !account || account.accountId !== accountId || account.sessionVersion !== sessionVersion) return state
    const previous = state.libraries[platform]
    const sameSession = previous?.accountId === accountId && previous.sessionVersion === sessionVersion
    return { libraries: { ...state.libraries, [platform]: {
      accountId, sessionVersion, status: update.status, error: update.error || '',
      playlists: update.playlists ? update.playlists.map(item => ({ id: String(item.id), platform, name: item.name, trackCount: item.trackCount, isLiked: item.isLiked, cover: item.cover, description: item.description })) : sameSession ? previous.playlists : []
    } } }
  })
}))
// Purge only the retired session, never another platform's cached library.
useConnectionStore.subscribe(auth => {
  usePlatformLibraryStore.setState(state => {
    let changed = false
    const libraries = { ...state.libraries }
    for (const platform of Object.keys(libraries) as MusicSource[]) {
      const account = auth.accounts[platform], library = libraries[platform]!
      if (!auth.authStatus[platform] || !account || account.accountId !== library.accountId || account.sessionVersion !== library.sessionVersion) { delete libraries[platform]; changed = true }
    }
    return changed ? { libraries } : state
  })
})
