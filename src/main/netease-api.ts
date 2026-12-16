import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createNcblEndpoint } from './netease-ncbl.ts'

// Match the upstream main.js adapters, but load only the endpoints we actually use.
// Importing its entry also imports the Express server and hundreds of unrelated routes.
export const neteaseEndpoints = ['login_qr_key','login_qr_create','login_qr_check','login_status','playlist_detail','playlist_tracks','playlist_create','user_playlist','vip_info','like','recommend_songs','cloudsearch','song_detail','song_url_v1','lyric','lyric_new','scrobble_v1','toplist','top_song'] as const
type ApiReply = { body: Record<string, any> }
type Endpoint = (data?: Record<string, unknown>) => Promise<ApiReply>
export function createNeteaseApi(packageRoot: string, load = createRequire(join(packageRoot, 'package.json'))): Record<typeof neteaseEndpoints[number], Endpoint> {
 const directory = dirname(load.resolve('NeteaseCloudMusicApi/package.json'))
 const temporary = tmpdir()
 mkdirSync(temporary, { recursive: true })
 const token = join(temporary, 'anonymous_token')
 if (!existsSync(token)) writeFileSync(token, '', { encoding:'utf8', flag:'wx' })
 let utilities: { cookieToJson: (value: string) => Record<string, unknown> } | undefined
 let request: ((...args: unknown[]) => Promise<unknown>) | undefined
 const api = {} as Record<typeof neteaseEndpoints[number], Endpoint>
 for (const name of neteaseEndpoints) {
  if (name === 'scrobble_v1') { api[name] = createNcblEndpoint(packageRoot); continue }
  let handler: ((data: Record<string, unknown>, request: (...args: unknown[]) => Promise<unknown>) => Promise<ApiReply>) | undefined
  api[name] = (data = {}) => {
   handler ||= load(join(directory, 'module', name + '.js'))
   utilities ||= load(join(directory, 'util', 'index.js'))
   const cookie = typeof data.cookie === 'string' ? utilities!.cookieToJson(data.cookie) : data.cookie || {}
   return handler!({ ...data, cookie }, async (...args) => {
    request ||= load(join(directory, 'util', 'request.js'))
    return request!(...args)
   })
  }
 }
 return api
}
