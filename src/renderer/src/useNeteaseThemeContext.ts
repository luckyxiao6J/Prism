import { useEffect } from 'react'
import type { UserProfile } from '../../shared/auth'
import type { AccountDataState } from './useAccountData'
import { useThemeContextStore } from './useThemeContextStore'
export function useNeteaseThemeContext(profile: UserProfile | null, account: AccountDataState) {
  const userId = profile?.userId
  const liked = account.playlists && account.playlists.uid === userId ? account.playlists.liked : null
  const likedId = liked?.id, likedCover = liked?.cover || ''
  useEffect(() => {
    const store = useThemeContextStore.getState()
    if (!userId) { store.setPlatformContext('netease', null); return }
    const old = store.contexts.netease
    store.setPlatformContext('netease', { accountId: String(userId), likedPlaylistId: likedId, likedCover,
      browsing: old?.accountId === String(userId) ? old.browsing : undefined })
    if (!likedId) return
    let cancelled = false
    // Read just the first track, rather than download the whole liked library for a tint.
    void window.musicAuth.getPlaylistThemeCover(likedId).then(result => {
      if (cancelled || !result.ok || !result.data) return
      const current = useThemeContextStore.getState().contexts.netease
      if (current?.accountId !== String(userId) || current.likedPlaylistId !== likedId) return
      useThemeContextStore.getState().setPlatformContext('netease', { ...current, likedCover: result.data })
    }).catch(() => { /* Playlist artwork remains a safe fallback. */ })
    return () => { cancelled = true }
  }, [userId, likedId, likedCover])
}
