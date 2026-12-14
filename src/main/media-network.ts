import type { Session } from 'electron'

// Apply media headers in Chromium too; API-request headers do not carry over
// when an HTMLAudioElement downloads the returned CDN URL.
export function configureMediaNetwork(session: Session): void {
  const urls = ['*://*.music.126.net/*', '*://*.music.163.com/*', '*://music.163.com/song/media/*']
  session.webRequest.onBeforeRequest({ urls }, (details, callback) => {
    const url = new URL(details.url)
    if (url.protocol === 'http:') {
      url.protocol = 'https:'
      callback({ redirectURL: url.href })
    } else callback({})
  })
  session.webRequest.onBeforeSendHeaders({ urls }, (details, callback) => {
    const headers = { ...details.requestHeaders }
    for (const key of Object.keys(headers)) {
      if (['referer', 'user-agent'].includes(key.toLowerCase())) delete headers[key]
    }
    headers.Referer = 'https://music.163.com/'
    headers['User-Agent'] = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
    callback({ requestHeaders: headers })
  })
  session.webRequest.onErrorOccurred({ urls }, details => {
    console.warn('[Media] network error', {
      host: new URL(details.url).hostname, type: details.resourceType, error: details.error
    })
  })
  // Public CDN artwork may omit CORS headers. Anonymous image sampling needs
  // readable pixels; apply this only to images on the allowlisted artwork CDN,
  // never to account/API responses or audio streams.
  session.webRequest.onHeadersReceived({ urls:['https://*.music.126.net/*'] },(details,callback)=>{
    if(details.resourceType!=='image'){callback({});return}
    const headers={...details.responseHeaders}
    for(const key of Object.keys(headers))if(key.toLowerCase()==='access-control-allow-origin')delete headers[key]
    headers['Access-Control-Allow-Origin']=['*']
    callback({responseHeaders:headers})
  })
}
