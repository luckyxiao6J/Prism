import type { AuthBridge, PlaybackQuality, PlaylistTrack, TrackPlaybackUrl } from '../../shared/auth'
import type { PlatformAccount } from '../../shared/platform-auth'
import type { MusicSource } from '../../shared/search'
import type { TrackRef } from '../../shared/track-ref'

const providers = ['netease', 'qq', 'kugou'] as const
type Accounts = Partial<Record<MusicSource, PlatformAccount>>
const storageKey = 'prism.recommendations.unavailable'

export function recommendationAccountKey(accounts: Accounts) {
  return JSON.stringify(providers.map(platform => accounts[platform]?.accountId ?? null))
}
export function loadUnavailableRecommendations(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]')
    return Array.isArray(saved) ? saved.filter((key): key is string => typeof key === 'string').slice(-300) : []
  } catch { return [] }
}
export function saveUnavailableRecommendations(keys: readonly string[]) {
  const values = keys.slice(-300)
  try { localStorage.setItem(storageKey, JSON.stringify(values)) } catch { /* private storage or quota */ }
  return values
}

type Resolved = { ref: TrackRef; data: TrackPlaybackUrl }
export async function resolveRecommendation(track: PlaylistTrack,
  account: { activePlatform: MusicSource; accounts: Accounts; authStatus: Partial<Record<MusicSource, boolean>> },
  quality: PlaybackQuality, bridge: Pick<AuthBridge,'getSongUrl'|'externalUrl'>, current: () => boolean): Promise<Resolved | undefined> {
  const order = new Set([account.activePlatform, ...providers] as MusicSource[])
  const sources: TrackRef[] = []
  for (const platform of order) {
    if (!account.authStatus[platform]) continue
    const source = track.availableSources?.[platform]
    if (source?.demo) continue
    const original = (track.ref?.platform ?? 'netease') === platform ? track : undefined
    const candidate = source?.track ?? original
    if (!candidate) continue
    if (candidate.ref?.platform === platform) sources.push(candidate.ref)
    else if (platform === 'netease' && !candidate.ref && candidate.id > 0) {
      sources.push({ platform:'netease', trackId:candidate.id })
    }
  }

  const attempts = sources.map(ref => ({ ref, quality, preview:false }))
  if (quality !== 'standard') {
    for (const ref of sources) attempts.push({ ref, quality:'standard', preview:false })
  }
  for (const ref of sources) if (ref.platform === 'qq') attempts.push({ ref, quality:'standard', preview:true })
  let trial: Resolved | undefined
  let downgraded: Resolved | undefined
  for (const attempt of attempts) {
    if (!current()) return
    if (attempt.preview && downgraded) return downgraded
    if (attempt.preview && trial) break
    const { ref, quality: level } = attempt
    try {
      const response = await (ref.platform === 'netease' ? bridge.getSongUrl(ref.trackId, level) : bridge.externalUrl(ref, level, attempt.preview))
      if (!current()) return
      const data = response.ok ? response.data : undefined
      let url = data?.url || null
      if (url) {
        const parsed = new URL(url)
        // Signed URLs may carry per-account tokens.
        url = parsed.origin + parsed.pathname
      }
      console.info('[推荐播放]', { song:track.name, source:ref.platform, quality:level, preview:attempt.preview, url, trial:!!data?.trial, code:data?.code ?? (response.ok ? 'ok' : 'request-error') })
      if (!data?.url) continue
      if (data.trial) { trial ??= { ref, data }; continue }
      if (level !== 'standard' && data.quality && data.quality !== level) { downgraded ??= { ref, data }; continue }
      return { ref, data }
    } catch {
      console.info('[推荐播放]', { song:track.name, source:ref.platform, quality:level, url:null, trial:false, code:'request-error' })
    }
  }
  return downgraded ?? trial
}
