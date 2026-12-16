import { create } from 'zustand'
import type { MusicSource } from '../../shared/search'
export interface PlatformThemeContext { accountId: string; likedPlaylistId?: number; likedCover: string; browsing?: { id: string; cover: string } }
interface ThemeContextState {
  localBrowsingCover?:string
  setLocalBrowsingCover:(cover:string|undefined)=>void
  contexts: Partial<Record<MusicSource, PlatformThemeContext>>
  setPlatformContext: (platform: MusicSource, context: PlatformThemeContext | null) => void
  setBrowsingContext: (platform: MusicSource, browsing: PlatformThemeContext['browsing']) => void
}
// Per-platform/account contexts deliberately stay in memory: logout never leaves stale art on disk.
export const useThemeContextStore = create<ThemeContextState>((set) => ({
  contexts: {},
  setLocalBrowsingCover:localBrowsingCover=>set({localBrowsingCover}),
  setPlatformContext: (platform, context) => set(state => {
    const contexts = { ...state.contexts }
    if (context) contexts[platform] = context; else delete contexts[platform]
    return { contexts }
  }),
  setBrowsingContext: (platform, browsing) => set(state => {
    const context = state.contexts[platform]
    if (!context) return state
    return { contexts: { ...state.contexts, [platform]: { ...context, browsing } } }
  })
}))
