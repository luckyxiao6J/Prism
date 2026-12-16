import type { SearchCatalogResult, SearchCatalogType } from '../shared/catalog'
import type { AuthStore } from './auth-service'
import type { PlaylistTrack, TrackPlaybackUrl, SongLyrics, PlaybackQuality } from '../shared/auth'

type ApiResponse = { body: Record<string, any> }

export interface PlaylistMusicApi {
  recommend_songs(params: Record<string, unknown>): Promise<ApiResponse>
  cloudsearch(params: Record<string, unknown>): Promise<ApiResponse>
  playlist_detail(params: Record<string, unknown>): Promise<ApiResponse>
  song_detail(params: Record<string, unknown>): Promise<ApiResponse>
  song_url_v1(params: Record<string, unknown>): Promise<ApiResponse>
  lyric_new?(params: Record<string, unknown>): Promise<ApiResponse>
  lyric(params: Record<string, unknown>): Promise<ApiResponse>
}

export class MusicRequestError extends Error {}
export type CoverLoader = (url: string) => Promise<string>

function safeMusicUrl(value: unknown): string {
  if (typeof value !== 'string') return ''
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return ''
    if (!['.music.126.net', '.music.163.com'].some(domain => url.hostname.endsWith(domain))) return ''
    url.protocol = 'https:'
    return url.href
  } catch {
    return ''
  }
}

export class MusicService {
  private lyricCache = new Map<number, { expires: number; value: SongLyrics; size: number }>()
  private lyricPending = new Map<number, Promise<SongLyrics>>()
  private lyricCookie: string | undefined
  private lyricBytes = 0

  constructor(
    private api: PlaylistMusicApi,
    private store: Pick<AuthStore, 'read'>,
    private loadCover: CoverLoader = async url => safeMusicUrl(url),
    private loadTimedLyrics:(id:number)=>Promise<string|null>=async()=>null
  ) {}

  private async request<T extends ApiResponse>(endpoint: string, action: () => Promise<T>): Promise<T['body']> {
    const startedAt = Date.now()
    console.log('[Music]', endpoint, 'request started')
    try {
      const response = await action()
      const responseCookies = (response as unknown as { cookie?: unknown }).cookie
      console.log('[Music]', endpoint, 'response received', {
        elapsedMs: Date.now() - startedAt,
        apiCode: response.body.code ?? null,
        message: typeof response.body.message === 'string' ? response.body.message.slice(0, 240) : null,
        responseCookieCount: Array.isArray(responseCookies)
          ? responseCookies.length
          : null
      })
      if (response.body.code !== 200) {
        const code = response.body.code ?? '未知'
        console.error('[Music]', endpoint, 'API rejected request', { code })
        throw new MusicRequestError(`${endpoint} 返回错误码 ${code}。`)
      }
      return response.body
    } catch (error) {
      if (error instanceof MusicRequestError) throw error
      const failure = error as { code?: unknown; message?: unknown; response?: { status?: unknown; data?: { code?: unknown; message?: unknown } } }
      console.error('[Music]', endpoint, 'transport failed', {
        elapsedMs: Date.now() - startedAt,
        errorCode: typeof failure.code === 'string' ? failure.code : null,
        httpStatus: failure.response?.status ?? null,
        apiCode: failure.response?.data?.code ?? null,
        message: typeof failure.response?.data?.message === 'string'
          ? failure.response.data.message.slice(0, 240)
          : typeof failure.message === 'string' ? failure.message.slice(0, 240) : null
      })
      throw new MusicRequestError(`${endpoint} 请求失败，请检查网络或重新登录。`)
    }
  }

  private async credentials() {
    const cookie = await this.store.read()
    if (!cookie) throw new MusicRequestError('请先登录网易云音乐。')
    return { cookie, timestamp: Date.now(), timeout: 20000, headers: { Referer: 'https://music.163.com/' } }
  }

  async dailyRecommendations(limit = 20): Promise<PlaylistTrack[]> {
    if (!Number.isInteger(limit) || limit < 1 || limit > 20) throw new MusicRequestError('推荐数量必须为 1–20 首。')
    const options = await this.credentials()
    const body = await this.request('/recommend/songs', () => this.api.recommend_songs({ ...options, limit }))
    const songs = body.data?.dailySongs
    if (!Array.isArray(songs)) throw new MusicRequestError('每日推荐数据格式异常，请稍后重试。')
    const seen = new Set<number>()
    return songs.filter((song: any) => {
      if (!Number.isSafeInteger(song?.id) || song.id <= 0 || seen.has(song.id)) return false
      seen.add(song.id)
      return true
    }).slice(0, limit).map((song: any) => ({
      id: song.id,
      name: typeof song.name === 'string' ? song.name : '未知歌曲',
      artists: (Array.isArray(song.ar) ? song.ar : Array.isArray(song.artists) ? song.artists : [])
        .map((artist: any) => typeof artist?.name === 'string' ? artist.name : '').filter(Boolean).join(' / ') || '未知歌手',
      album: typeof song.al?.name === 'string' ? song.al.name : typeof song.album?.name === 'string' ? song.album.name : '未知专辑',
      cover: safeMusicUrl(song.al?.picUrl) || safeMusicUrl(song.album?.picUrl),
      duration: Math.max(0, Number(song.dt ?? song.duration) || 0) / 1000
    }))
  }

  async search(query: string): Promise<PlaylistTrack[]> {
    if (typeof query !== 'string' || !query.trim() || query.length > 120) throw new MusicRequestError('请输入 1–120 字的关键词。')
    const cookie = await this.store.read()
    const body = await this.request('/cloudsearch', () => this.api.cloudsearch({ keywords: query.trim(), type: 1, limit: 30, offset: 0, cookie: cookie || '', timeout: 15000, headers: { Referer: 'https://music.163.com/' } }))
    if (!body.result || !Array.isArray(body.result.songs)) {
      if (body.result?.songCount === 0) return []
      throw new MusicRequestError('搜索结果格式异常，请重试。')
    }
    return body.result.songs.filter((song: any) => Number.isSafeInteger(song.id) && song.id > 0).map((song: any) => ({
      id: song.id, name: typeof song.name === 'string' ? song.name : '未知歌曲',
      artists: (song.ar || song.artists || []).map((artist: any) => artist.name).filter(Boolean).join(' / ') || '未知歌手',
      album: song.al?.name || song.album?.name || '未知专辑', cover: safeMusicUrl(song.al?.picUrl) || safeMusicUrl(song.album?.picUrl), duration: Math.max(0, Number(song.dt ?? song.duration) || 0) / 1000
    }))
  }

  async searchCatalog(query: string, type: SearchCatalogType): Promise<SearchCatalogResult> {
    if(typeof query!=='string'||!query.trim()||query.length>120||![100,1000].includes(type))throw new MusicRequestError('搜索关键词或分类无效。')
    const cookie=await this.store.read()
    const body=await this.request('/cloudsearch',()=>this.api.cloudsearch({keywords:query.trim(),type,limit:30,offset:0,cookie:cookie||'',timeout:15000,headers:{Referer:'https://music.163.com/'}}))
    const result=body.result
    const key=type===1000?'playlists':'artists',countKey=type===1000?'playlistCount':'artistCount'
    if(!Array.isArray(result?.[key])&&result?.[countKey]!==0)throw new MusicRequestError('搜索结果格式异常，请重试。')
    const items=(result?.[key]||[]).filter((item:any)=>Number.isSafeInteger(item?.id)&&item.id>0)
    const count=(n:unknown)=>Number.isFinite(Number(n))?Math.max(0,Math.floor(Number(n))):0
    if(type===1000)return {type,playlists:items.map((item:any)=>({id:item.id,name:typeof item.name==='string'?item.name:'未命名歌单',cover:safeMusicUrl(item.coverImgUrl)||safeMusicUrl(item.picUrl),creator:typeof item.creator?.nickname==='string'?item.creator.nickname:'未知用户',trackCount:count(item.trackCount),playCount:count(item.playCount)}))}
    return {type,artists:items.map((item:any)=>({id:item.id,name:typeof item.name==='string'?item.name:'未知歌手',cover:safeMusicUrl(item.picUrl)||safeMusicUrl(item.img1v1Url),albumCount:count(item.albumSize),musicCount:count(item.musicSize)}))}
  }

  async playlistThemeCover(playlistId: number): Promise<string> {
    const options = await this.credentials()
    const body = await this.request('/playlist/detail', () => this.api.playlist_detail({ ...options, id: playlistId, n: 1 }))
    const first = body.playlist?.tracks?.[0]
    const cover = safeMusicUrl(first?.al?.picUrl) || safeMusicUrl(first?.album?.picUrl)
    if (cover) return cover
    const id = Number(body.playlist?.trackIds?.[0]?.id)
    if (!Number.isSafeInteger(id) || id <= 0) return safeMusicUrl(body.playlist?.coverImgUrl)
    const detail = await this.request('/song/detail', () => this.api.song_detail({ ...options, ids: String(id) }))
    const song = detail.songs?.[0]
    return safeMusicUrl(song?.al?.picUrl) || safeMusicUrl(song?.album?.picUrl) || safeMusicUrl(body.playlist?.coverImgUrl)
  }

  async tracks(playlistId: number): Promise<PlaylistTrack[]> {
    const options = await this.credentials()
    const detail = await this.request('/playlist/detail', () =>
      this.api.playlist_detail({ ...options, id: playlistId }))
    const ids = detail.playlist?.trackIds
    if (!Array.isArray(ids)) throw new MusicRequestError('歌单详情未返回歌曲 ID 列表。')
    if (ids.length > 20000) throw new MusicRequestError('歌单歌曲数量超出当前加载上限。')

    const songs = new Map<number, PlaylistTrack>()
    for (let offset = 0; offset < ids.length; offset += 200) {
      const batch = ids.slice(offset, offset + 200)
        .map((item: { id?: unknown }) => Number(item.id))
        .filter((id: number) => Number.isSafeInteger(id) && id > 0)
      if (!batch.length) continue
      const body = await this.request('/song/detail', () =>
        this.api.song_detail({ ...options, ids: batch.join(',') }))
      if (!Array.isArray(body.songs)) throw new MusicRequestError('歌曲详情返回格式不正确。')
      for (const song of body.songs) {
        if (!Number.isSafeInteger(song.id)) continue
        songs.set(song.id, {
          id: song.id,
          name: typeof song.name === 'string' ? song.name : '未知歌曲',
          artists: Array.isArray(song.ar) ? song.ar.map((artist: { name?: string }) => artist.name).filter(Boolean).join(' / ') || '未知歌手' : '未知歌手',
          album: typeof song.al?.name === 'string' ? song.al.name : typeof song.album?.name === 'string' ? song.album.name : '未知专辑',
          // Return metadata immediately; downloading hundreds of covers here
          // blocks the entire playlist. The player loads only the selected cover.
          cover: (() => {
            const source = safeMusicUrl(song.al?.picUrl) || safeMusicUrl(song.album?.picUrl)
            if (!source) return ''
            const url = new URL(source)
            url.searchParams.set('param', '300y300')
            return url.href
          })(),
          duration: Math.max(0, Number(song.dt) || 0) / 1000
        })
      }
    }

    return ids.map((item: { id?: unknown }) => songs.get(Number(item.id))).filter(Boolean) as PlaylistTrack[]
  }

  async lyrics(songId: number): Promise<SongLyrics> {
    const options = await this.credentials()
    if (this.lyricCookie !== options.cookie) {
      this.lyricCookie = options.cookie
      this.lyricCache.clear()
      this.lyricPending.clear()
      this.lyricBytes = 0
    }
    const cached = this.lyricCache.get(songId)
    if (cached && cached.expires > Date.now()) return cached.value
    const pending = this.lyricPending.get(songId)
    if (pending) return pending
    const context = options.cookie
    const task = this.fetchLyrics(songId, options).then(value => {
      if (this.lyricCookie === context && (value.lrc || value.yrc || value.ttml || value.instrumental)) {
        const size = JSON.stringify(value).length * 2
        const previous = this.lyricCache.get(songId)
        this.lyricBytes -= previous?.size || 0
        this.lyricCache.delete(songId)
        this.lyricCache.set(songId, { value, size, expires: Date.now() + 30 * 60 * 1000 })
        this.lyricBytes += size
        while (this.lyricCache.size > 32 || this.lyricBytes > 2 * 1024 * 1024) {
          const key = this.lyricCache.keys().next().value!
          this.lyricBytes -= this.lyricCache.get(key)!.size
          this.lyricCache.delete(key)
        }
      }
      return value
    }).finally(() => {
      if (this.lyricPending.get(songId) === task) this.lyricPending.delete(songId)
    })
    this.lyricPending.set(songId, task)
    return task
  }

  private async fetchLyrics(songId: number, options: Awaited<ReturnType<MusicService['credentials']>>): Promise<SongLyrics> {
    const timed=this.loadTimedLyrics(songId).catch(()=>null)
    let body: Record<string, any>
    if (this.api.lyric_new) {
      try { body = await this.request('/lyric/new', () => this.api.lyric_new!({ ...options, id: songId })) }
      catch { body = await this.request('/lyric', () => this.api.lyric({ ...options, id: songId })) }
    } else body = await this.request('/lyric', () => this.api.lyric({ ...options, id: songId }))
    const lrc = typeof body.lrc?.lyric === 'string' ? body.lrc.lyric : ''
    console.log('[Music] lyrics result', { songId, characters: lrc.length, instrumental: body.nolyric === true })
    const tlyric = typeof body.tlyric?.lyric === 'string' ? body.tlyric.lyric : ''
    const yrc = typeof body.yrc?.lyric === 'string' ? body.yrc.lyric : ''
    const ytlrc = typeof body.ytlrc?.lyric === 'string' ? body.ytlrc.lyric : ''
    const ttml=await timed
    return { lrc, tlyric, instrumental: body.nolyric === true, ...(yrc ? { yrc } : {}), ...(ytlrc ? { ytlrc } : {}),...(ttml?{ttml}:{}) }
  }

  async playbackUrl(songId: number, quality: PlaybackQuality = 'standard'): Promise<TrackPlaybackUrl> {
    if (!['standard', 'exhigh', 'lossless'].includes(quality)) throw new MusicRequestError('不支持的音质。')
    const savedCookie = await this.store.read()
    if (!savedCookie) throw new MusicRequestError('请先登录网易云音乐。')

    // Start the rich lyrics in parallel with audio URL resolution.
    // Its failure is independent of playback and remains retryable from the lyric page.
    void this.lyrics(songId).catch(() => {})
    // The API package encodes each cookie value with encodeURIComponent when
    // serializing its Cookie header. Pass the raw value here to avoid double encoding.
    const musicU = savedCookie.split(';').map(part => part.trim()).find(part => part.startsWith('MUSIC_U='))?.slice('MUSIC_U='.length)
    if (!musicU) throw new MusicRequestError('本地登录凭证中缺少 MUSIC_U，请重新扫码登录。')

    const headers = {
      Referer: 'https://music.163.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36'
    }
    const options = {
      cookie: { MUSIC_U: musicU, os: 'pc' },
      os: 'pc',
      ua: headers['User-Agent'],
      headers,
      timestamp: Date.now(),
      timeout: 20000
    }
    console.log('[Music] /song/url/v1 request', {
      songId,
      hasMusicU: true,
      musicUEncodedByApi: true,
      os: 'pc',
      referer: headers.Referer,
      userAgent: headers['User-Agent']
    })
    const body = await this.request('/song/url/v1', () =>
      this.api.song_url_v1({ ...options, id: songId, level: quality }))
    const result = Array.isArray(body.data) ? body.data.find((item: { id?: unknown }) => Number(item.id) === songId) : null
    if (!result) throw new MusicRequestError('播放接口未返回这首歌曲。')
    if (!result.url) return { url: null, code: result.code ?? body.code, trial: Boolean(result.freeTrialInfo), message: '这首歌暂时无法播放，可能受版权、地区或会员权限限制。' }
    const url = safeMusicUrl(result.url)
    if (!url) throw new MusicRequestError('播放接口返回了不受支持的音频地址。')
    console.log('[Music] song URL result', {
      songId,
      available: true,
      trial: Boolean(result.freeTrialInfo),
      host: new URL(url).hostname
    })
    const actualQuality: PlaybackQuality = ['standard', 'exhigh', 'lossless'].includes(result.level) ? result.level : quality
    return { url, quality: actualQuality, code: result.code ?? body.code, trial: Boolean(result.freeTrialInfo), message: result.freeTrialInfo ? '当前账号仅可播放试听片段。' : actualQuality !== quality ? '所选音质不可用，已使用当前可用音质。' : '' }
  }
}
