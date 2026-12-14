import type { AuthStore } from './auth-service'

export interface ScrobbleApi {
  scrobble(params: Record<string, unknown>): Promise<{ body: { code?: number; [key: string]: unknown } }>
}
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
function safeJson(value: unknown): string {
  return JSON.stringify(value, (key, item) => /cookie|authorization|token|csrf|music_u|music_a|password/i.test(key) ? '[REDACTED]' : item)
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
    const cookie = await this.store.read()
    if (!cookie?.trim()) throw new Error('Scrobble requires login')
    try {
      const result = await this.api.scrobble({ id, time: Math.floor(time), sourceid: 0, cookie,
        ua: userAgent, headers: { Referer: 'https://music.163.com/', Origin: 'https://music.163.com', 'User-Agent': userAgent }, timeout: 15000 })
      this.log('[Netease] /scrobble response', safeJson(result.body))
      if (result.body.code !== 200) throw new Error('Scrobble rejected')
      return { code: 200 }
    } catch (error) {
      // The library rejects non-200 replies; print only their business body, never request config.
      const body = (error as { body?: unknown } | null)?.body
      if (body) this.log('[Netease] /scrobble response', safeJson(body))
      else this.log('[Netease] /scrobble request failed')
      throw new Error('Scrobble failed')
    }
  }
}
