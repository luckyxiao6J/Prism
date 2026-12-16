import {ExternalAccounts,externalPlatform} from './external-accounts'
import { DiscoveryService } from './discovery-service'
import { createNeteaseApi } from './netease-api'
import { app, ipcMain, safeStorage, shell, net } from 'electron'
import {createTtmlLoader} from './ttml-source'
import type { IpcMainInvokeEvent } from 'electron'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import axios from 'axios'
import { AuthService, LoginError } from './auth-service'
import { loadNeteaseAvatar } from './netease-avatar'
import type { MusicApi } from './auth-service'
import { AccountService, AccountError } from './account-service'
import type { AccountApi } from './account-service'
import { MusicService, MusicRequestError } from './music-service'
import { ScrobbleService } from './scrobble-service'
import type { ScrobbleApi } from './scrobble-service'
import type { PlaylistMusicApi } from './music-service'
import type { Result } from '../shared/auth'
import type { MusicSource } from '../shared/search'
import { PlatformCredentialVault, CredentialStoreError } from './platform-credential-vault'

export async function registerAuth(): Promise<void> {
  // Keep development data and the API's temporary token off the C drive.
  const dataDirectory = app.isPackaged ? app.getPath('userData') : join(app.getAppPath(), 'data')
  const temporaryDirectory = join(dataDirectory, 'temp')
  await mkdir(temporaryDirectory, { recursive: true })
  process.env.TEMP = temporaryDirectory
  process.env.TMP = temporaryDirectory
  const api = createNeteaseApi(app.getAppPath()) as MusicApi & AccountApi & PlaylistMusicApi & ScrobbleApi
  const vault = new PlatformCredentialVault(dataDirectory, safeStorage)
  const external=new ExternalAccounts(app.getAppPath(),vault)
  const store = vault.forPlatform('netease')
  const discovery=new DiscoveryService({api:api as ReturnType<typeof createNeteaseApi>,cookie:()=>store.read(),external:(...args)=>external.discoveryCatalog(...args)})
  const service = new AuthService(api, store, url => loadNeteaseAvatar(url, (source, options) => axios.get<ArrayBuffer>(source, options)))

  const scrobble = new ScrobbleService(api, store)
  const account = new AccountService(api, store)
  const music = new MusicService(api, store, async (source) => {
    if (!source) return ''
    try {
      const coverUrl = new URL(source)
      if (!['.music.126.net', '.music.163.com'].some(domain => coverUrl.hostname.endsWith(domain))) return ''
      coverUrl.protocol = 'https:'
      coverUrl.searchParams.set('param', '300y300')
      const response = await axios.get<ArrayBuffer>(coverUrl.href, {
        responseType: 'arraybuffer',
        timeout: 10000,
        maxContentLength: 2 * 1024 * 1024,
        maxRedirects: 4,
        beforeRedirect: (options) => {
          const redirectHost = options.hostname ?? ''
          if (options.protocol !== 'https:' ||
            !['.music.126.net', '.music.163.com'].some(domain => redirectHost.endsWith(domain))) {
            throw new Error('Refused non-Netease album-cover redirect')
          }
          options.headers.Referer = 'https://music.163.com/'
        },
        headers: { Referer: 'https://music.163.com/' }
      })
      const mime = String(response.headers['content-type'] ?? '').split(';')[0]
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(mime)) return ''
      console.log('[Music] album cover proxied', { host: coverUrl.hostname, mime, bytes: response.data.byteLength })
      return `data:${mime};base64,${Buffer.from(response.data).toString('base64')}`
    } catch (error) {
      console.warn('[Music] album cover unavailable; continuing without cover', {
        message: error instanceof Error ? error.message.slice(0, 160) : 'unknown error'
      })
      const fallbackUrl = new URL(source)
      fallbackUrl.protocol = 'https:'
      fallbackUrl.searchParams.set('param', '300y300')
      return fallbackUrl.href
    }
  },createTtmlLoader((url,signal)=>net.fetch(url,{signal,credentials:'omit',redirect:'error'})))

  function trusted(event: IpcMainInvokeEvent): boolean {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false
    const expected = !app.isPackaged && process.env.ELECTRON_RENDERER_URL
      ? process.env.ELECTRON_RENDERER_URL
      : pathToFileURL(join(__dirname, '../renderer/index.html')).href
    return event.senderFrame.url.split('#')[0] === expected.replace(/\/$/, '') ||
      event.senderFrame.url.split('#')[0] === expected.replace(/\/$/, '') + '/'
  }
  function handle<T>(channel: string, action: (event: IpcMainInvokeEvent, argument: unknown, option?: unknown) => Promise<T> | T) {
    ipcMain.handle(channel, async (event, argument, option): Promise<Result<T>> => {
      if (!trusted(event)) return { ok: false, error: '不受信任的页面请求。' }
      try { return { ok: true, data: await action(event, argument, option) } }
      catch (error) {
        // Never propagate library errors: they can include request headers/cookies.
        return { ok: false, error: (error instanceof LoginError || error instanceof AccountError || error instanceof MusicRequestError || error instanceof CredentialStoreError) ? error.message : '平台连接失败，请检查网络后重试。' }
      }
    })
  }
  function ticketId(value: unknown): string {
    if (typeof value !== 'string' || !/^[a-f0-9-]{36}$/.test(value)) throw new LoginError('无效的二维码会话。')
    return value
  }
  handle('music:discovery',(_,refresh)=>discovery.overview(refresh===true))
  handle('music:discovery-chart',(_,input)=>discovery.chart(input))
  handle('auth:external-qr',(event,p)=>external.create(event.sender.id,externalPlatform(p)))
  handle('auth:external-check',(event,id)=>external.check(event.sender.id,ticketId(id)))
  handle('auth:external-restore',(_,p)=>external.restore(externalPlatform(p)))
  handle('auth:qr-create', event => service.create(event.sender.id))
  handle('auth:qr-check', (event, id) => service.check(event.sender.id, ticketId(id)))
  handle('auth:qr-cancel', (event, id) => { service.cancel(event.sender.id, ticketId(id));external.cancel(event.sender.id,ticketId(id)); return null })
  handle('auth:restore', () => service.restore())
  handle('account:create-playlist', (_event, input) => account.createPlaylist(input))
  handle('account:add-playlist-song', (_event, input) => account.addSongToPlaylist(input))
  handle('account:playlists', () => account.playlists())
  handle('account:vip', () => account.vip())
  handle('music:playlist-theme-cover', (_event, id) => {
    if (!Number.isSafeInteger(id) || (id as number) <= 0) throw new MusicRequestError('歌单 ID 无效。')
    return music.playlistThemeCover(id as number)
  })
  handle('music:external-url',(_event,ref,option)=>{
    const playback = option as { quality?: unknown; preview?: unknown } | undefined
    return external.playback(ref as import('../shared/track-ref').TrackRef, playback?.quality, playback?.preview === true)
  })
  handle('music:external-daily', (_event,p)=>external.daily(externalPlatform(p)))
  handle('music:daily-recommendations', (_event, limit) => music.dailyRecommendations(limit === undefined ? 20 : limit as number))
  handle('music:playlist-tracks', (_event, id) => {
    if (!Number.isSafeInteger(id) || (id as number) <= 0) throw new MusicRequestError('歌单 ID 无效。')
    return music.tracks(id as number)
  })
  handle('account:add-playlist-songs', (_event, input) => account.addSongsToPlaylist(input))
  handle('music:search-catalog', (_event, input) => {
    const value = input as {query?:unknown;type?:unknown}|null
    if(!value || typeof value.query!=='string' || ![100,1000].includes(Number(value.type)) || typeof value.type!=='number')throw new MusicRequestError('搜索分类参数无效。')
    return music.searchCatalog(value.query,value.type as 100|1000)
  })
  handle('music:open-artist',async(_event,id)=>{
    if(!Number.isSafeInteger(id)||Number(id)<=0)throw new MusicRequestError('歌手 ID 无效。')
    await shell.openExternal('https://music.163.com/#/artist?id='+id)
    return null
  })
  handle('music:search', (_event, query) => music.search(query as string))
  handle('music:open-source', async (_event, input) => {
    const value = input as { platform?: unknown; query?: unknown } | null
    if (!value || !['spotify', 'apple'].includes(String(value.platform)) || typeof value.query !== 'string' || !value.query.trim() || value.query.length > 240) throw new MusicRequestError('官方音乐链接参数无效。')
    const query = encodeURIComponent(value.query.trim())
    const url = value.platform === 'spotify' ? 'https://open.spotify.com/search/' + query : 'https://music.apple.com/us/search?term=' + query
    await shell.openExternal(url)
    return null
  })
  handle('music:song-url', (_event, id, quality) => {
    if (!Number.isSafeInteger(id) || (id as number) <= 0) throw new MusicRequestError('歌曲 ID 无效。')
    if (quality !== undefined && !['standard', 'exhigh', 'lossless'].includes(String(quality))) throw new MusicRequestError('不支持的音质。')
      return music.playbackUrl(id as number, quality as import('../shared/auth').PlaybackQuality | undefined)
  })
  handle('music:lyrics', (_event, id) => {
    if (!Number.isSafeInteger(id) || (id as number) <= 0) throw new MusicRequestError('歌曲 ID 无效。')
    return music.lyrics(id as number)
  })
  handle('music:scrobble', (_event, input) => scrobble.report(input))
  handle('auth:logout', async (_event, platform) => {
    const selected = platform === undefined ? 'netease' : platform as MusicSource
    const selectedStore = vault.forPlatform(selected)
    if (selected === 'netease') await service.logout()
    else if(selected==='qq'||selected==='kugou')await external.logout(selected)
    else await selectedStore.clear()
    return null
  })
  app.on('web-contents-created', (_event, contents) => {
    contents.once('destroyed', () => (service.cancel(contents.id),external.cancel(contents.id)))
    contents.on('did-start-navigation', (_event, _url, _inPlace, isMainFrame) => {
      if (isMainFrame) (service.cancel(contents.id),external.cancel(contents.id))
    })
  })
}
