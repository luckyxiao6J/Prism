import { randomUUID } from 'node:crypto'
import type { QrState, QrTicket, UserProfile } from '../shared/auth'

type Reply = { body: Record<string, any> }
export interface MusicApi {
  login_qr_key(params: Record<string, unknown>): Promise<Reply>
  login_qr_create(params: Record<string, unknown>): Promise<Reply>
  login_qr_check(params: Record<string, unknown>): Promise<Reply>
  login_status(params: Record<string, unknown>): Promise<Reply>
  playlist_detail(params: Record<string, unknown>): Promise<Reply>
  song_detail(params: Record<string, unknown>): Promise<Reply>
  song_url_v1(params: Record<string, unknown>): Promise<Reply>
}
export interface AuthStore {
  read(): Promise<string | null>
  write(cookie: string): Promise<void>
  clear(): Promise<void>
}
export class LoginError extends Error {}
interface Ticket { id: string; key: string; expires: number; lastCheck: number; busy: boolean; cookie?: string }

// One active ticket per window. Raw keys and cookies never cross IPC.
export class AuthService {
  private tickets = new Map<number, Ticket>()
  private api: MusicApi
  private store: AuthStore
  private avatar: (url: string) => Promise<string>
  private now: () => number
  constructor(api: MusicApi, store: AuthStore, avatar: (url: string) => Promise<string>, now = Date.now) {
    this.api = api; this.store = store; this.avatar = avatar; this.now = now
  }

  private async profile(cookie: string): Promise<UserProfile | null> {
    const response = await this.api.login_status({ cookie, timestamp: this.now(), timeout: 15000 })
    const data = response.body.data ?? response.body
    if (data.code !== 200) throw new LoginError('获取用户资料失败，请稍后重试。')
    const profile = data.profile
    if (!profile) return null
    if (!Number.isSafeInteger(profile.userId) || typeof profile.nickname !== 'string') {
      throw new LoginError('用户资料格式异常，请重试。')
    }
    return {
      userId: profile.userId,
      nickname: profile.nickname,
      avatarUrl: await this.avatar(typeof profile.avatarUrl === 'string' ? profile.avatarUrl : '').catch(() => '')
    }
  }

  async create(owner: number): Promise<QrTicket> {
    // Install a placeholder before awaiting so a cancelled/replaced request cannot revive.
    const ticket: Ticket = { id: randomUUID(), key: '', expires: this.now() + 180000, lastCheck: 0, busy: false }
    this.tickets.set(owner, ticket)
    try {
      const keyResult = await this.api.login_qr_key({ timestamp: this.now(), timeout: 15000 })
      const key = keyResult.body.data?.unikey
      if (typeof key !== 'string' || !key) throw new LoginError('无法获取二维码，请重试。')
      ticket.key = key
      const imageResult = await this.api.login_qr_create({ key, qrimg: true, timestamp: this.now() })
      const image = imageResult.body.data?.qrimg
      if (typeof image !== 'string' || !image.startsWith('data:image/png;base64,')) {
        throw new LoginError('二维码图片生成失败，请重试。')
      }
      if (this.tickets.get(owner) !== ticket) throw new LoginError('二维码请求已取消。')
      return { sessionId: ticket.id, image }
    } catch (error) {
      if (this.tickets.get(owner) === ticket) this.tickets.delete(owner)
      throw error
    }
  }

  cancel(owner: number, id?: string): void {
    if (!id || this.tickets.get(owner)?.id === id) this.tickets.delete(owner)
  }

  async check(owner: number, id: string): Promise<QrState> {
    const ticket = this.tickets.get(owner)
    if (!ticket || ticket.id !== id || this.now() >= ticket.expires) {
      if (ticket?.id === id) this.tickets.delete(owner)
      return { code: 800 }
    }
    if (ticket.busy || this.now() - ticket.lastCheck < 2000) throw new LoginError('请稍候再检查扫码状态。')
    ticket.busy = true
    ticket.lastCheck = this.now()
    try {
      const result = ticket.cookie
        ? { body: { code: 803, cookie: ticket.cookie } }
        : await this.api.login_qr_check({ key: ticket.key, timestamp: this.now(), timeout: 15000 })
      if (this.tickets.get(owner) !== ticket) return { code: 800 }
      const code = result.body.code
      if (code === 800) { this.tickets.delete(owner); return { code } }
      if (code === 801 || code === 802) return { code }
      if (code !== 803) throw new LoginError('扫码状态异常，请刷新二维码后重试。')
      const cookie = result.body.cookie
      if (typeof cookie !== 'string' || !cookie) throw new LoginError('授权返回的登录凭证为空，请重新扫码。')
      ticket.cookie = cookie
      await this.store.write(cookie)
      const profile = await this.profile(cookie)
      if (this.tickets.get(owner) !== ticket) return { code: 800 }
      if (!profile) throw new LoginError('已授权，但暂未获取到用户资料，请稍后重试。')
      this.tickets.delete(owner)
      return { code: 803, profile }
    } finally { ticket.busy = false }
  }

  async restore(): Promise<UserProfile | null> {
    const cookie = await this.store.read()
    if (!cookie) return null
    const profile = await this.profile(cookie)
    // Only an explicit logged-out response invalidates a saved session.
    if (!profile) await this.store.clear()
    return profile
  }

  async logout(): Promise<void> {
    this.tickets.clear()
    await this.store.clear()
  }
}
