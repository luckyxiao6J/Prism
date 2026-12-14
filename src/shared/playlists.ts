import type { PlaylistTrack, PlaylistSummary } from './auth'
import type { MusicSource } from './search'
export type PlaylistSource = 'local' | MusicSource
export const playlistSources: PlaylistSource[] = ['local','netease','qq','kugou','spotify','apple']
export interface LocalPlaylist { id: string; name: string; songs: PlaylistTrack[]; source: 'local' }
export type PlaylistCreationResult = { kind: 'local'; playlist: LocalPlaylist } | { kind: 'netease'; playlist: PlaylistSummary } | { kind: 'pending'; message: string }
export type CreatedPlaylist = Exclude<PlaylistCreationResult, { kind: 'pending' }>
