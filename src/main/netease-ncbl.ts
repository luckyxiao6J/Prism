import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import axios from 'axios'

// Reuse Enhanced's complete NCBL framing, encryption and PC event builders.
// Keep transport here so the original login cookie and both upload receipts are retained.
export function createNcblEndpoint(root: string) {
  const load = createRequire(join(root, 'package.json'))
  return async (query: Record<string, any> = {}) => {
    const directory = dirname(load.resolve('@neteasecloudmusicapienhanced/api/package.json'))
    const ncbl = load(join(directory, 'util/ncbl.js'))
    const { APP_CONF } = load(join(directory, 'util/config.json'))
    const cookie = { ...ncbl.parseCookie(query.cookie), os: 'pc' }
    const context = ncbl.extractContext(cookie)
    if (!context.auth.token) throw new Error('NCBL requires MUSIC_U')
    const fullCookie = { ...cookie, ...ncbl.parseCookie(ncbl.buildCookieStr(context)), os: 'pc' }
    const song = { id: query.id, name: query.name || '', artist: query.artist || '',
      time: query.total, bitrate: 128, level: 'standard', vip: false }
    const source = { id: String(query.sourceid || query.id), type: 'track', name: query.source || 'song' }
    const details: Record<string, unknown> = {}
    for (const [label, data] of [
      ['plv', ncbl.buildPlv(context, song, source)],
      ['pld', ncbl.buildPld(context, song, source, Math.min(query.time, query.total))]
    ] as const) {
      const payload = ncbl.encryptNCBL(ncbl.buildMetaJson(context), ncbl.buildRecords([
        { time: Math.floor(Date.now() / 1000), action: '_' + label, data }
      ]))
      const { boundary, fileName, multipartBody } = ncbl.buildMultipart(payload)
      const url = APP_CONF.clDomian3 + '/api/clientlog/encrypt/upload?multiupload=true'
      const response = await axios.post(url, multipartBody, {
        headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}`,
          Cookie: Object.entries(fullCookie).map(([key, value]) => `${key}=${value}`).join('; '),
          Referer: 'https://music.163.com/', Origin: 'https://music.163.com',
          'User-Agent': `Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/${context.app.version}` },
        timeout: 15000, maxBodyLength: 10 * 1024 * 1024, validateStatus: () => true
      })
      details[label] = { url, httpStatus: response.status, fileName, body: response.data }
      if (response.status !== 200 || response.data?.code !== 200 || !response.data?.data?.successfiles?.includes(fileName)) {
        return { status: response.status, body: { code: 502, msg: 'NCBL upload not acknowledged', details } }
      }
    }
    return { status: 200, body: { code: 200, accepted: true, verified: false, details } }
  }
}
