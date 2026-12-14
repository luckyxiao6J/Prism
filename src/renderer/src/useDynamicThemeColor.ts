import { usePlayerStore } from './usePlayerStore'
import { useConnectionStore } from './useConnectionStore'
import { useThemeContextStore } from './useThemeContextStore'
import { useAlbumPalette } from './useAlbumPalette'
import { resolveThemeCover } from './themePriority'
export function useDynamicThemeColor(mode: 'home' | 'playing' = 'home') {
  // Subscribe to song identity only, never timeupdate/progress.
  const song = usePlayerStore(state => state.currentSong)
  const activePlatform = useConnectionStore(state => state.activePlatform)
  const contexts = useThemeContextStore(state => state.contexts)
  const { cover, reason } = mode === 'playing'
    ? { cover: song?.cover || '', reason: 'playing' as const }
    : resolveThemeCover(song, activePlatform, contexts)
  const { palette: sampled, status } = useAlbumPalette(cover)
  const palette = sampled
  return { color: palette[0], palette, cover, reason, activePlatform, status }
}
