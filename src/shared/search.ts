import type { PlaylistTrack } from './auth'
export const sourceOrder = ['netease', 'qq', 'kugou', 'spotify', 'apple'] as const
export type MusicSource = typeof sourceOrder[number]
export interface SongSource { platform: MusicSource; track: PlaylistTrack; demo: boolean }
export interface MergedSong extends PlaylistTrack { key: string; availableSources: Partial<Record<MusicSource, SongSource>> }
const normalized = (text: string) => text.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim()
export function mergeSongs(sources: SongSource[]): MergedSong[] {
  const groups = new Map<string, MergedSong[]>()
  for (const source of sources) {
    const track = source.track
    const identity = normalized(track.name) + '|' + normalized(track.artists)
    const candidates = groups.get(identity) || []
    let song = candidates.find(item => Math.abs(item.duration - track.duration) <= 3 && !item.availableSources[source.platform])
    if (!song) { song = { ...track, key: identity + '|' + track.id + '|' + source.platform, availableSources: {} }; candidates.push(song); groups.set(identity, candidates) }
    song.availableSources[source.platform] = source
  }
  return [...groups.values()].flat()
}
export function buildSearchResults(tracks: PlaylistTrack[], query: string): MergedSong[] {
  const sources: SongSource[] = tracks.map(track => ({ platform: 'netease', track, demo: false }))
  for (const [index, platform] of sourceOrder.slice(1).entries()) {
    // Deliberately reuse two real identities to exercise all five merge badges.
    for (const track of tracks.slice(0, 2)) sources.push({ platform, demo: true, track: { ...track, id: -(index * 1000 + track.id) } })
    sources.push({ platform, demo: true, track: { id: -index - 1, name: query + ' · 平台演示 ' + (index + 1), artists: 'Prism Demo', album: '多源搜索演示', cover: '', duration: 180 + index * 12 } })
  }
  return mergeSongs(sources)
}
