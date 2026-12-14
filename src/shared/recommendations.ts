import type { MergedSong, MusicSource, SongSource } from './search'
import { mergeSongs } from './search'

export const RECOMMENDATION_TOTAL = 20
export const platformNames: Record<MusicSource, string> = { netease: '网易云音乐', qq: 'QQ音乐', kugou: '酷狗音乐', spotify: 'Spotify', apple: 'Apple Music' }
export interface RecommendedSong extends MergedSong { recommendationPlatform: MusicSource }
export interface RecommendationAllocation { platform: MusicSource; limit: number }
export type RecommendationFetcher = (platform: MusicSource, limit: number) => Promise<SongSource[]>
export interface RecommendationIssue { platform: MusicSource; message: string }
export interface RecommendationPool { songs: RecommendedSong[]; issues: RecommendationIssue[] }

export function allocateRecommendations(platforms: readonly MusicSource[]): RecommendationAllocation[] {
  const unique = [...new Set(platforms)]
  if (!unique.length) return []
  const base = Math.floor(RECOMMENDATION_TOTAL / unique.length)
  const remainder = RECOMMENDATION_TOTAL % unique.length
  return unique.map((platform, index) => ({ platform, limit: base + (index < remainder ? 1 : 0) }))
}

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const output = [...values]
  for (let i = output.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[output[i], output[j]] = [output[j], output[i]]
  }
  return output
}

export function mixRecommendations(sources: readonly SongSource[], platforms: readonly MusicSource[], random: () => number = Math.random): RecommendedSong[] {
  const merged = mergeSongs([...sources])
  const buckets = [...new Set(platforms)].map(platform => ({ platform, songs: shuffled(merged.filter(song => !!song.availableSources[platform]), random) }))
  const seen = new Set<string>()
  const output: RecommendedSong[] = []
  while (output.length < RECOMMENDATION_TOTAL) {
    // A merged identity can belong to several providers; emit it only once.
    for (const bucket of buckets) bucket.songs = bucket.songs.filter(song => !seen.has(song.key))
    const remaining = buckets.filter(bucket => bucket.songs.length)
    if (!remaining.length) break
    const previous = output.at(-1)?.recommendationPlatform
    const alternatives = remaining.filter(bucket => bucket.platform !== previous)
    const candidates = alternatives.length ? alternatives : remaining
    // Prefer the largest remaining bucket so balanced quotas never leave a tail of one source.
    candidates.sort((a, b) => b.songs.length - a.songs.length)
    const bucket = candidates[0]
    const song = bucket.songs.pop()!
    seen.add(song.key)
    output.push({ ...song, recommendationPlatform: bucket.platform })
  }
  return output
}

export async function loadRecommendationPool(platforms: readonly MusicSource[], fetcher: RecommendationFetcher, random: () => number = Math.random): Promise<RecommendationPool> {
  const allocations = allocateRecommendations(platforms)
  const settled = await Promise.allSettled(allocations.map(({ platform, limit }) => fetcher(platform, limit)))
  const sources = new Map<MusicSource, SongSource[]>()
  const issues: RecommendationIssue[] = []
  settled.forEach((result, index) => {
    const { platform, limit } = allocations[index]
    if (result.status === 'fulfilled') sources.set(platform, result.value.slice(0, limit))
    else issues.push({ platform, message: result.reason instanceof Error ? result.reason.message : '推荐暂时不可用' })
  })
  const mix = () => mixRecommendations([...sources.values()].flat(), allocations.map(item => item.platform), random)
  let songs = mix()
  if (songs.length && songs.length < RECOMMENDATION_TOTAL) {
    // Top up shortages and cross-platform duplicates using successful providers only.
    // An unavailable real provider is never replaced with fabricated songs for that provider.
    const successful = allocations.filter(item => sources.get(item.platform)?.length)
    const expanded = await Promise.allSettled(successful.map(item => fetcher(item.platform, RECOMMENDATION_TOTAL)))
    expanded.forEach((result, index) => {
      if (result.status === 'fulfilled') sources.set(successful[index].platform, result.value.slice(0, RECOMMENDATION_TOTAL))
    })
    songs = mix()
  }
  return { songs, issues }
}
