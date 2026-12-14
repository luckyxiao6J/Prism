import type { MembershipInfo } from './auth'
import type { MusicSource } from './search'

export type PlatformAuthStatus = Record<MusicSource, boolean>
export interface PlatformIdentity { accountId: string; nickname: string; avatarUrl: string }
export interface PlatformAccount {
  accountId: string
  profile: { nickname: string; avatarUrl: string }
  vip: MembershipInfo | null
  vipLoading: boolean
  vipError: string
  sessionVersion: number
}
export interface PlatformVipUpdate { vip: MembershipInfo | null; loading: boolean; error: string }
