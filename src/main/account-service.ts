import type { BatchPlaylistResult } from '../shared/catalog'
import { normalizeMembership } from './membership.ts'
import { randomUUID } from 'node:crypto'
import type { AuthStore } from './auth-service'
import type { PlaylistSummary, PlaylistLibrary, VipInfo, JsonObject } from '../shared/auth'

type Reply = { body: Record<string, any> }
export interface AccountApi {
  playlist_detail(params: Record<string, unknown>): Promise<Reply>
  playlist_tracks(params: Record<string, unknown>): Promise<Reply>
  like(params: Record<string, unknown>): Promise<Reply>
  playlist_create(params: Record<string, unknown>): Promise<Reply>
  login_status(params: Record<string, unknown>): Promise<Reply>
  user_playlist(params: Record<string, unknown>): Promise<Reply>
  vip_info(params: Record<string, unknown>): Promise<Reply>
}
export class AccountError extends Error {}

// Log business JSON only, never an Axios error/config or a credential.
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact)
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key, /cookie|authorization|token|csrf|music_u|music_a|password/i.test(key) ? '[REDACTED]' : redact(item)
    ])
  )
  return value
}

export class AccountService {
  private addingBatches = new Set<number>()
  private addingSongs = new Set<string>()
  private creatingPlaylist = false
  private api: AccountApi
  private store: Pick<AuthStore, 'read'>
  private log: (...args: unknown[]) => void
  constructor(api: AccountApi, store: Pick<AuthStore, 'read'>, log: (...args: unknown[]) => void = console.log) {
    this.api = api; this.store = store; this.log = log
  }

  async addSongsToPlaylist(input: unknown): Promise<BatchPlaylistResult> {
    const value=input as {playlistId?:unknown;songIds?:unknown}|null
    if(!value||!Number.isSafeInteger(value.playlistId)||Number(value.playlistId)<=0||!Array.isArray(value.songIds)||!value.songIds.length||value.songIds.length>100||value.songIds.some(id=>!Number.isSafeInteger(id)||id<=0))throw new AccountError('请选择 1–100 首有效歌曲。')
    const playlistId=value.playlistId as number, ids=[...new Set(value.songIds as number[])]
    if(this.addingBatches.has(playlistId)||ids.some(id=>this.addingSongs.has(playlistId+':'+id)))throw new AccountError('该歌单正在添加歌曲，请稍候。')
    this.addingBatches.add(playlistId)
    try {
      const library=await this.playlists(),target=[library.liked,...library.created].find(item=>item?.id===playlistId)
      if(!target)throw new AccountError('只能添加到当前账号自己创建的歌单。')
      const requestId=randomUUID(),{cookie,uid}=await this.account(requestId)
      if(uid!==library.uid)throw new AccountError('账号已切换，请重新选择歌单。')
      const options={cookie,timestamp:Date.now(),timeout:15000,ua:'pc'}
      const readIds=async()=>{
        const body=await this.request('/playlist/detail',requestId,()=>this.api.playlist_detail({...options,id:playlistId,timestamp:Date.now()}))
        if(body.playlist?.id!==playlistId||!Array.isArray(body.playlist.trackIds))throw new AccountError('无法确认歌单中的歌曲，请刷新后重试。')
        return new Set<number>(body.playlist.trackIds.map((item:{id?:unknown})=>Number(item.id)).filter((id:number)=>Number.isSafeInteger(id)&&id>0))
      }
      const before=await readIds(),duplicates=ids.filter(id=>before.has(id)),pending=ids.filter(id=>!before.has(id))
      if(!pending.length)return{added:[],duplicates,failed:[]}
      const failures=new Map<number,string>()
      if(target.isLiked){
        let cursor=0
        const worker=async()=>{while(cursor<pending.length){const id=pending[cursor++];try{
          if(await this.store.read()!==cookie)throw new AccountError('登录账号已变更，请重新选择歌单。')
          const body=await this.request('/like',requestId,()=>this.api.like({...options,id,like:true,timestamp:Date.now()}))
          if(body.code!==200)throw new AccountError('收藏结果未确认。')
        }catch(error){failures.set(id,error instanceof Error?error.message:'添加失败。')}}}
        await Promise.all(Array.from({length:Math.min(3,pending.length)},worker))
      }else{
        try{
          if(await this.store.read()!==cookie)throw new AccountError('登录账号已变更，请重新选择歌单。')
          await this.request('/playlist/tracks',requestId,()=>this.api.playlist_tracks({...options,op:'add',pid:playlistId,tracks:pending.join(',')}))
        }catch(error){for(const id of pending)failures.set(id,error instanceof Error?error.message:'添加失败。')}
      }
      try{
        if(await this.store.read()!==cookie)throw new AccountError('登录账号已变更，无法确认添加结果。')
        const after=await readIds()
        return{added:pending.filter(id=>after.has(id)),duplicates,failed:pending.filter(id=>!after.has(id)).map(songId=>({songId,error:failures.get(songId)||'未确认添加成功，可能受版权限制，请刷新歌单检查。'}))}
      }catch{return{added:[],duplicates,failed:pending.map(songId=>({songId,error:'添加结果未确认，请刷新歌单检查后再重试。'}))}}
    }finally{this.addingBatches.delete(playlistId)}
  }

  async addSongToPlaylist(input: unknown): Promise<{ added: true }> {
    const value = input as { playlistId?: unknown; songId?: unknown } | null
    if (!value || !Number.isSafeInteger(value.playlistId) || Number(value.playlistId) <= 0 || !Number.isSafeInteger(value.songId) || Number(value.songId) <= 0) throw new AccountError('歌单或歌曲 ID 无效。')
    const playlistId = value.playlistId as number, songId = value.songId as number
    const key = playlistId + ':' + songId
    if (this.addingBatches.has(playlistId) || this.addingSongs.has(key)) throw new AccountError('正在添加这首歌，请稍候。')
    this.addingSongs.add(key)
    try {
      const library = await this.playlists()
      const target = [library.liked, ...library.created].find(item => item?.id === playlistId)
      if (!target) throw new AccountError('只能添加到当前账号自己创建的歌单。')
      const requestId = randomUUID()
      const { cookie, uid } = await this.account(requestId)
      if (uid !== library.uid) throw new AccountError('账号已切换，请重新选择歌单。')
      const options = { cookie, timestamp: Date.now(), timeout: 15000, ua: 'pc' }
      const body = target.isLiked
        ? await this.request('/like', requestId, () => this.api.like({ ...options, id: songId, like: true }))
        : await this.request('/playlist/tracks', requestId, () => this.api.playlist_tracks({ ...options, op: 'add', pid: playlistId, tracks: String(songId) }))
      if (body.code !== 200) throw new AccountError('添加结果未确认，请刷新歌单后检查。')
      return { added: true }
    } finally { this.addingSongs.delete(key) }
  }

  async createPlaylist(input: unknown): Promise<PlaylistSummary> {
    const value = input as { name?: unknown; isPrivate?: unknown } | null
    if (!value || typeof value.name !== 'string' || !value.name.trim() || [...value.name.trim()].length > 40 || typeof value.isPrivate !== 'boolean') throw new AccountError('请输入 1–40 字的歌单名称，并选择可见范围。')
    const name = value.name.trim()
    const isPrivate = value.isPrivate
    if (this.creatingPlaylist) throw new AccountError('正在创建歌单，请稍候。')
    this.creatingPlaylist = true
    try {
      const requestId = randomUUID()
      const { cookie } = await this.account(requestId)
      const body = await this.request('/playlist/create', requestId, () => this.api.playlist_create({ cookie, name, privacy: isPrivate ? '10' : '0', type: 'NORMAL', timestamp: Date.now(), timeout: 15000 }))
      if (body.code !== 200) throw new AccountError('创建结果未确认，请刷新歌单后检查。')
      const playlist = body.playlist
      if (!Number.isSafeInteger(playlist?.id) || playlist.id <= 0) throw new AccountError('创建结果未确认，请刷新歌单后检查，避免重复创建。')
      return { id: playlist.id, name: typeof playlist.name === 'string' ? playlist.name : name, trackCount: Number(playlist.trackCount) || 0, isLiked: false }
    } finally { this.creatingPlaylist = false }
  }

  private async account(requestId: string) {
    const cookie = await this.store.read()
    this.log('[Netease][' + requestId + '] saved credentials', {
      hasCookie: Boolean(cookie?.trim()),
      hasMusicU: /(?:^|;\s*)MUSIC_U=([^;]+)/.test(cookie ?? '')
    })
    if (!cookie?.trim()) throw new AccountError('尚未登录，请先扫码连接网易云。')
    const result = await this.request('/login/status', requestId, () =>
      this.api.login_status({ cookie, timestamp: Date.now(), timeout: 15000 }))
    const data = result.data ?? result
    const uid = data.profile?.userId
    if (data.code !== 200 || !Number.isSafeInteger(uid) || uid <= 0) {
      throw new AccountError('网易云登录状态已失效，请重新扫码。')
    }
    return { cookie, uid: uid as number }
  }

  private async request(endpoint: string, requestId: string, action: () => Promise<Reply>) {
    const started = Date.now()
    try {
      const response = await action()
      this.log('[Netease][' + requestId + '] ' + endpoint + ' response JSON (' + (Date.now() - started) + 'ms)\n' +
        JSON.stringify(redact(response.body), null, 2))
      if (response.body.code !== undefined && response.body.code !== 200) {
        if ([301, 302].includes(response.body.code)) throw new AccountError('网易云登录状态已失效，请重新扫码。')
        throw new AccountError(endpoint + ' 返回错误码 ' + response.body.code + '，请查看终端中的返回 JSON。')
      }
      return response.body
    } catch (error) {
      if (error instanceof AccountError) throw error
      const failure = error as { body?: Record<string, unknown>; response?: { status?: number; data?: unknown }; code?: string }
      this.log('[Netease][' + requestId + '] ' + endpoint + ' failed', JSON.stringify(redact({
        code: failure.body?.code ?? failure.code ?? null,
        httpStatus: failure.response?.status ?? null,
        response: failure.body ?? failure.response?.data ?? null
      }), null, 2))
      const rejectedCode = Number(failure.body?.code ?? (failure.response?.data as Record<string, unknown> | undefined)?.code)
      if ([301, 302].includes(rejectedCode)) throw new AccountError('网易云登录状态已失效，请重新扫码。')
      throw new AccountError(endpoint + ' 请求失败，请检查网络及终端返回 JSON。')
    }
  }

  async playlists(): Promise<PlaylistLibrary> {
    const requestId = randomUUID().slice(0, 8)
    const { cookie, uid } = await this.account(requestId)
    const items = new Map<number, PlaylistSummary>()
    const limit = 100
    for (let page = 0; page < 100; page += 1) {
      const offset = page * limit
      this.log('[Netease][' + requestId + '] /user/playlist request', { uid, offset, limit, hasCookie: true })
      // Explicit cookie on EVERY page, including private/liked playlists.
      const body = await this.request('/user/playlist', requestId, () =>
        this.api.user_playlist({ uid, cookie, limit, offset, timestamp: Date.now(), timeout: 15000 }))
      if (!Array.isArray(body.playlist)) throw new AccountError('歌单接口未返回 playlist 数组，请查看终端 JSON。')
      for (const item of body.playlist) {
        if (Number(item.creator?.userId ?? item.userId) !== uid) continue
        if (!Number.isSafeInteger(item.id) || typeof item.name !== 'string') continue
        items.set(item.id, {
          id: item.id, name: item.name, trackCount: Number(item.trackCount) || 0,
          isLiked: Number(item.specialType) === 5,
          description: typeof item.description==='string'?item.description:'',
          cover: (()=>{
            try {
              const url=new URL(item.coverImgUrl)
              if(!['http:','https:'].includes(url.protocol)||url.username||url.password||!url.hostname.endsWith('.music.126.net'))return ''
              url.protocol='https:';url.searchParams.set('param','600y600');return url.href
            } catch{return ''}
          })()
        })
      }
      if (body.more !== true) {
        const all = [...items.values()]
        const liked = all.find(item => item.isLiked) ?? null
        const created = all.filter(item => !item.isLiked)
        this.log('[Netease][' + requestId + '] playlists summary', { uid, likedFound: Boolean(liked), createdCount: created.length })
        return { uid, liked, created }
      }
      if (body.playlist.length === 0) throw new AccountError('歌单分页数据异常：more=true 但当前页为空。')
    }
    throw new AccountError('歌单分页超过安全上限，未展示不完整数据，请查看终端日志。')
  }

  async vip(): Promise<VipInfo> {
    const requestId = randomUUID().slice(0, 8)
    const { cookie, uid } = await this.account(requestId)
    this.log('[Netease][' + requestId + '] /vip/info request', { uid, hasCookie: true })
    const body = await this.request('/vip/info', requestId, () =>
      this.api.vip_info({ uid, cookie, timestamp: Date.now(), timeout: 15000 }))
    if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) {
      throw new AccountError('VIP 接口未返回 data 对象，请查看终端 JSON。')
    }
    const raw = redact(body.data) as JsonObject
    this.log('[Netease][' + requestId + '] VIP membership fields', JSON.stringify({
      uid, redVipLevel: raw.redVipLevel ?? null, redVipAnnualCount: raw.redVipAnnualCount ?? null,
      musicPackage: raw.musicPackage ?? null, associator: raw.associator ?? null
    }, null, 2))
    return { uid, raw, membership: normalizeMembership(raw), fetchedAt: Date.now() }
  }
}
