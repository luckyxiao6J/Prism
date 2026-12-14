import type { MusicSource } from './search'
export interface PlatformPlaylist {
  id: string
  platform: MusicSource
  name: string
  trackCount: number
  isLiked: boolean
  cover?: string
  description?: string
}
export interface PlatformLibrary {
  accountId: string
  sessionVersion: number
  status: 'loading' | 'ready' | 'error' | 'unavailable'
  playlists: PlatformPlaylist[]
  error: string
}
export interface PlatformLibraryUpdate {
  status: PlatformLibrary['status']
  playlists?: Omit<PlatformPlaylist, 'platform'>[]
  error?: string
}
