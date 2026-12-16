import type { AxiosRequestConfig } from 'axios'
type FetchAvatar = (url: string, options: AxiosRequestConfig) => Promise<{ data: ArrayBuffer; headers: Record<string, unknown> }>
const allowedHost = (host: string) => ['music.126.net', 'music.163.com'].some(domain => host === domain || host.endsWith('.' + domain))
export async function loadNeteaseAvatar(source: string, fetch: FetchAvatar): Promise<string> {
  let url: URL
  try { url = new URL(source) } catch { return '' }
  if (!['http:', 'https:'].includes(url.protocol) || !allowedHost(url.hostname) || url.username || url.password) return ''
  url.protocol = 'https:'
  url.searchParams.set('param', '96y96')
  try {
    const response = await fetch(url.href, {
      responseType: 'arraybuffer', timeout: 10000, maxContentLength: 2 * 1024 * 1024,
      maxRedirects: 3, headers: { Referer: 'https://music.163.com/' },
      beforeRedirect: options => {
        if (options.protocol !== 'https:' || !allowedHost(options.hostname || '')) throw new Error('Unexpected avatar redirect')
        options.headers.Referer = 'https://music.163.com/'
      }
    })
    const type = String(response.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase()
    const mime = type === 'image/jpg' ? 'image/jpeg' : type
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) return ''
    if (!response.data.byteLength) return url.href
    return 'data:' + mime + ';base64,' + Buffer.from(response.data).toString('base64')
  } catch {
    // Retain the public CDN URL so a transient proxy failure does not erase the
    // profile photo. The renderer can try it without any cookie or auth token.
    return url.href
  }
}
