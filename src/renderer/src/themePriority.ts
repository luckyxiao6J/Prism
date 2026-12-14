import type { MusicSource } from '../../shared/search'
import type { PlatformThemeContext } from './useThemeContextStore'
export function resolveThemeCover(song: { cover: string } | null, activePlatform: MusicSource, contexts: Partial<Record<MusicSource, PlatformThemeContext>>) {
  if (song) return { cover: song.cover, reason: 'playing' as const }
  const context = contexts[activePlatform]
  if (context?.browsing) return { cover: context.browsing.cover, reason: 'browsing' as const }
  return { cover: context?.likedCover || '', reason: 'liked' as const }
}
