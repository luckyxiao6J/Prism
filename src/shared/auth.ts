import type { SearchCatalogResult, SearchCatalogType, BatchPlaylistResult } from './catalog'
import type { MusicSource, SongSource } from './search'
export interface UserProfile {
  userId: number
  nickname: string
  avatarUrl: string
}
export type Result<T> = { ok: true; data: T } | { ok: false; error: string }
export interface QrTicket { sessionId: string; image: string }
export type QrState =
  | { code: 800 | 801 | 802 }
  | { code: 803; profile: UserProfile }
export interface AuthBridge {
  getDiscovery(refresh?:boolean):Promise<Result<import('./discovery').DiscoveryOverview>>
  getDiscoveryChart(input:{platform:import('./discovery').DiscoveryPlatform;id:string;offset?:number}):Promise<Result<import('./discovery').DiscoveryChartPage>>
  externalQr(platform:'qq'|'kugou'):Promise<Result<QrTicket>>
  checkExternal(id:string):Promise<Result<{code:800|801|802}|{code:803;profile:import('./platform-auth').PlatformIdentity}>>
  restoreExternal(platform:'qq'|'kugou'):Promise<Result<import('./platform-auth').PlatformIdentity|null>>
  createQr(): Promise<Result<QrTicket>>
  checkQr(sessionId: string): Promise<Result<QrState>>
  cancelQr(sessionId: string): Promise<Result<null>>
  restore(): Promise<Result<UserProfile | null>>
  logout(platform?: MusicSource): Promise<Result<null>>
  createPlaylist(input: { name: string; isPrivate: boolean }): Promise<Result<PlaylistSummary>>
  addSongToPlaylist(input: { playlistId: number; songId: number }): Promise<Result<{ added: true }>>
  getPlaylists(): Promise<Result<PlaylistLibrary>>
  getVipInfo(): Promise<Result<VipInfo>>
  getPlaylistThemeCover(id: number): Promise<Result<string>>
  externalUrl(ref:import('./track-ref').TrackRef, quality?:PlaybackQuality, preview?:boolean):Promise<Result<TrackPlaybackUrl>>
  externalDaily(platform:'qq'|'kugou'):Promise<Result<PlaylistTrack[]>>
  getDailyRecommendations(limit?: number): Promise<Result<PlaylistTrack[]>>
  getPlaylistTracks(id: number): Promise<Result<PlaylistTrack[]>>
  searchCatalog(query: string, type: SearchCatalogType): Promise<Result<SearchCatalogResult>>
  openNeteaseArtist(id: number): Promise<Result<null>>
  addSongsToPlaylist(input: { playlistId: number; songIds: number[] }): Promise<Result<BatchPlaylistResult>>
  searchSongs(query: string): Promise<Result<PlaylistTrack[]>>
  openMusicSource(platform: 'spotify' | 'apple', query: string): Promise<Result<null>>
  getSongUrl(id: number, quality?: PlaybackQuality): Promise<Result<TrackPlaybackUrl>>
  getLyrics(id: number): Promise<Result<SongLyrics>>
  scrobble(id: number, time: number): Promise<Result<{ code: number }>>
}

export type JsonValue = string | number | boolean | null | JsonValue[] | JsonObject
export interface JsonObject { [key: string]: JsonValue }
export interface PlaylistSummary {
  id: number
  name: string
  trackCount: number
  isLiked: boolean
  cover?: string
  description?: string
}
export interface PlaylistLibrary {
  uid: number
  liked: PlaylistSummary | null
  created: PlaylistSummary[]
}
export interface MembershipInfo { kind: 'none' | 'vip' | 'svip'; expiresAt: number | null; fallbackVipExpiresAt?: number }
export interface VipInfo {
  membership: MembershipInfo
  uid: number
  raw: JsonObject
  fetchedAt: number
}

export type PlaybackQuality = 'standard' | 'exhigh' | 'lossless'
export interface PlaylistTrack {
  recommendation?: boolean
  ref?:import('./track-ref').TrackRef
  availableSources?: Partial<Record<MusicSource, SongSource>>
  id: number
  name: string
  artists: string
  album: string
  cover: string
  duration: number
}

export interface TrackPlaybackUrl {
  trial?: boolean
  code?: number | string
  quality?: PlaybackQuality
  url: string | null
  message: string
}

export interface SongLyrics {
  ttml?: string
  yrc?: string
  ytlrc?: string
  lrc: string
  tlyric: string
  instrumental: boolean
}
