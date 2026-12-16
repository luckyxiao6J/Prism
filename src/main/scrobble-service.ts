import type { AuthStore } from './auth-service'
import { diagnosticJson } from './diagnostic-json.ts'

export interface ScrobbleApi {
  song_detail(params: Record<string, unknown>): Promise<{ body: { songs?: Array<{ id?: number; dt?: number; name?: string; ar?: Array<{ name: string }> }> } }>
  scrobble_v1(params: Record<string, unknown>): Promise<{ status?: number; body: { code?: number; accepted?: boolean; [key: string]: unknown } }>
}
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
function safeJson(value: unknown): string {
  return diagnosticJson(value)
}
export class ScrobbleService {
  private api: ScrobbleApi
  private store: Pick<AuthStore, 'read'>
  private log: (...args: unknown[]) => void
  constructor(api: ScrobbleApi, store: Pick<AuthStore, 'read'>, log: (...args: unknown[]) => void = console.log) {
    this.api = api; this.store = store; this.log = log
  }
  async report(input: unknown): Promise<{ code: number }> {
    const { id, time } = (input && typeof input === 'object' ? input : {}) as { id?: unknown; time?: unknown }
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id <= 0 || typeof time !== 'number' || !Number.isFinite(time) || time < 30 || time > 86400) throw new Error('Invalid scrobble arguments')
    this.log('[Scrobble] main IPC received', { id, time, endpoint: 'NCBL /api/clientlog/encrypt/upload' })
    const cookie = await this.store.read()
    if (!cookie?.trim()) throw new Error('Scrobble requires login')
    try {
      const details = await this.api.song_detail({ ids: String(id), cookie, timeout: 15000 })
      const song = details.body.songs?.[0]
      if (!song || !song.dt || song.dt <= 0) throw new Error('Missing song duration')
      // No playlist context is stored by the current player. Use the actual track,
      // never an album ID falsely labelled as a playlist.
      const result = await this.api.scrobble_v1({ id, time: Math.floor(time), total: song.dt / 1000,
        name: song.name, artist: song.ar?.map(item => item.name).join(' / '), sourceid: id, source: 'song', cookie,
        ua: userAgent, headers: { Referer: 'https://music.163.com/', Origin: 'https://music.163.com', 'User-Agent': userAgent }, timeout: 15000 })
      this.log('[Netease] NCBL response', safeJson(result))
      if (result.body.code !== 200 || result.body.accepted !== true) throw new Error('NCBL upload rejected')
      this.log('[Scrobble] upload accepted, official records still require verification', { id })
      return { code: 200 }
    } catch (error) {
      // The library rejects non-200 replies; print only their business body, never request config.
      const body = (error as { body?: unknown } | null)?.body
      if (body) this.log('[Netease] NCBL response', safeJson(body))
      else this.log('[Netease] NCBL request failed', { name: error instanceof Error ? error.name : 'unknown', code: (error as { code?: string })?.code })
      throw new Error('Scrobble failed')
    }
  }
}
