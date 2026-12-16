import type { MergedSong, MusicSource, SongSource } from './search'
import { mergeSongs } from './search'

export const RECOMMENDATION_TOTAL = 20
export const platformNames: Record<MusicSource, string> = { netease: '网易云音乐', qq: 'QQ音乐', kugou: '酷狗音乐', spotify: 'Spotify', apple: 'Apple Music' }
export interface RecommendedSong extends MergedSong { source: MusicSource; coverUrl:string; recommendationPlatform: MusicSource }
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
  const quotas = new Map(allocateRecommendations(platforms).map(item => [item.platform,item.limit]))
  const seen = new Set<string>()
  const output: RecommendedSong[] = []
  while (output.length < RECOMMENDATION_TOTAL) {
    // A merged identity can belong to several providers; emit it only once.
    for (const bucket of buckets) bucket.songs = bucket.songs.filter(song => !seen.has(song.key))
    const remaining = buckets.filter(bucket => bucket.songs.length)
    if (!remaining.length) break
    const previous = output.at(-1)?.recommendationPlatform
    const withinQuota = remaining.filter(b => (quotas.get(b.platform) || 0) > 0)
    const eligible = withinQuota.length ? withinQuota : remaining
    const bucket = eligible.find(b => b.platform !== previous) || eligible[0]
    // Rotate providers each round, even when a refill contains more than its share.
    buckets.splice(buckets.indexOf(bucket),1)
    buckets.push(bucket)
    quotas.set(bucket.platform,(quotas.get(bucket.platform) || 0)-1)
    const song = bucket.songs.pop()!
    seen.add(song.key)
    const track=song.availableSources[bucket.platform]!.track
    output.push({ ...song,...track,availableSources:song.availableSources,coverUrl:track.cover,source:bucket.platform,recommendationPlatform:bucket.platform })
  }
  return output
}

export async function loadRecommendationPool(platforms: readonly MusicSource[], fetcher: RecommendationFetcher, random: () => number = Math.random): Promise<RecommendationPool> {
  const allocations = allocateRecommendations(platforms)
  function report(platform:MusicSource,result:PromiseSettledResult<SongSource[]>,phase:string){
    console.log('[推荐]',phase,platform,result.status==='fulfilled'?'成功':'失败',result.status==='fulfilled'?result.value.length:0,
      result.status==='rejected'?(result.reason instanceof Error?result.reason.message:'请求失败'):'')
  }
  const settled = await Promise.allSettled(allocations.map(({ platform, limit }) => fetcher(platform, limit)))
  const sources = new Map<MusicSource, SongSource[]>()
  const issues: RecommendationIssue[] = []
  settled.forEach((result, index) => {
    const { platform, limit } = allocations[index]
    report(platform,result,'首次请求')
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
      const platform=successful[index].platform
      report(platform,result,'补位')
      if(result.status==='fulfilled'&&result.value.length>(sources.get(platform)?.length||0))sources.set(platform,result.value.slice(0,RECOMMENDATION_TOTAL))
      if(result.status==='rejected')issues.push({platform,message:result.reason instanceof Error?result.reason.message:'补位失败'})
    })
    songs = mix()
  }
  return { songs, issues }
}
