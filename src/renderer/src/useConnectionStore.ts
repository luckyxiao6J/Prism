import { create } from 'zustand'
import type { MusicSource } from '../../shared/search'
import type { PlatformAccount, PlatformAuthStatus, PlatformVipUpdate } from '../../shared/platform-auth'

interface ConnectionState {
  authStatus: PlatformAuthStatus
  accounts: Partial<Record<MusicSource, PlatformAccount>>
  connectedPlatforms: MusicSource[]
  activePlatform: MusicSource
  revision: number
  connectPlatform: (platform: MusicSource, accountId: string, profile?: { nickname: string; avatarUrl: string }) => void
  disconnectPlatform: (platform: MusicSource) => void
  setActivePlatform: (platform: MusicSource) => void
  updatePlatformVip: (platform: MusicSource, accountId: string, sessionVersion: number, update: PlatformVipUpdate) => void
}
const emptyAuthStatus = (): PlatformAuthStatus => ({ netease: false, qq: false, kugou: false, spotify: false, apple: false })
const validPlatform = (platform: MusicSource) => Object.hasOwn(emptyAuthStatus(), platform)
// Public session metadata only: credentials are encrypted and scoped by platform in main.
export const useConnectionStore = create<ConnectionState>(set => ({
  authStatus: emptyAuthStatus(), accounts: {}, connectedPlatforms: [], activePlatform: 'netease', revision: 0,
  connectPlatform: (platform, accountId, profile) => set(state => {
    if (!validPlatform(platform) || typeof accountId !== 'string' || !accountId.trim()) return state
    const old = state.accounts[platform]
    const sameSession = state.authStatus[platform] && old?.accountId === accountId
    if (sameSession && (!profile || (old.profile.nickname === profile.nickname && old.profile.avatarUrl === profile.avatarUrl))) return state
    const account: PlatformAccount = {
      accountId,
      profile: { nickname: profile?.nickname || (sameSession ? old.profile.nickname : '已连接账号'), avatarUrl: profile?.avatarUrl ?? (sameSession ? old.profile.avatarUrl : '') },
      vip: sameSession ? old.vip : null, vipLoading: sameSession ? old.vipLoading : false, vipError: sameSession ? old.vipError : '',
      sessionVersion: sameSession ? old.sessionVersion : state.revision + 1
    }
    return { authStatus: { ...state.authStatus, [platform]: true }, accounts: { ...state.accounts, [platform]: account },
      connectedPlatforms: state.connectedPlatforms.includes(platform) ? state.connectedPlatforms : [...state.connectedPlatforms, platform],
      activePlatform: state.connectedPlatforms.length ? state.activePlatform : platform, revision: sameSession ? state.revision : state.revision + 1 }
  }),
  disconnectPlatform: platform => set(state => {
    if (!validPlatform(platform) || !state.authStatus[platform]) return state
    const accounts = { ...state.accounts }; delete accounts[platform]
    const connectedPlatforms = state.connectedPlatforms.filter(item => item !== platform)
    return { authStatus: { ...state.authStatus, [platform]: false }, accounts, connectedPlatforms, revision: state.revision + 1,
      activePlatform: state.activePlatform === platform ? (connectedPlatforms[0] || 'netease') : state.activePlatform }
  }),
  setActivePlatform: activePlatform => set(state => validPlatform(activePlatform) && state.activePlatform !== activePlatform ? { activePlatform } : state),
  updatePlatformVip: (platform, accountId, sessionVersion, update) => set(state => {
    const account = state.accounts[platform]
    // An old account/session's late VIP response cannot overwrite a new login.
    if (!state.authStatus[platform] || !account || account.accountId !== accountId || account.sessionVersion !== sessionVersion) return state
    return { accounts: { ...state.accounts, [platform]: { ...account, vip: update.vip, vipLoading: update.loading, vipError: update.error } } }
  })
}))
