import { useEffect, useState } from 'react'
import { useConnectionStore } from './useConnectionStore'
import { usePlatformLibraryStore } from './usePlatformLibraryStore'
import type { UserProfile, PlaylistLibrary, VipInfo } from '../../shared/auth'

export interface AccountDataState {
  playlists: PlaylistLibrary | null
  vip: VipInfo | null
  playlistsLoading: boolean
  vipLoading: boolean
  playlistsError: string
  vipError: string
}
const empty: AccountDataState = {
  playlists: null, vip: null, playlistsLoading: false, vipLoading: false,
  playlistsError: '', vipError: ''
}
export function useAccountData(profile: UserProfile | null) {
  const [state, setState] = useState<AccountDataState>(empty)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let cancelled = false
    if (!profile) { setState(empty); return }
    setState({ ...empty, playlistsLoading: true, vipLoading: true })
    console.log('[Account] refresh started', { uid: profile.userId })
    const playlistSession = useConnectionStore.getState().accounts.netease?.sessionVersion
    const publishPlaylists = (status: 'loading' | 'ready' | 'error', playlists?: PlaylistLibrary, error = '') => {
      if (playlistSession === undefined) return
      const items = playlists ? [...(playlists.liked ? [playlists.liked] : []), ...playlists.created].map(item => ({ ...item, id: String(item.id) })) : undefined
      usePlatformLibraryStore.getState().updateLibrary('netease', String(profile!.userId), playlistSession, { status, playlists: items, error })
    }
    publishPlaylists('loading')
    async function playlists() {
      try {
        const result = await window.musicAuth.getPlaylists()
        if (cancelled) return
        if (!result.ok) throw new Error(result.error)
        if (result.data.uid !== profile!.userId) throw new Error('返回的歌单账号与当前账号不一致，请重新登录。')
        console.log('[Account] playlists loaded', result.data)
        publishPlaylists('ready', result.data)
        setState(old => ({ ...old, playlists: result.data, playlistsLoading: false }))
      } catch (error) {
        if (cancelled) return
        const message = error instanceof Error ? error.message : '读取歌单失败。'
        console.error('[Account] playlists failed:', message)
        publishPlaylists('error', undefined, message)
        setState(old => ({ ...old, playlistsLoading: false, playlistsError: message }))
      }
    }
    const sessionVersion = useConnectionStore.getState().accounts.netease?.sessionVersion
    const publishVip = (vip: VipInfo | null, loading: boolean, error: string) => {
      if (sessionVersion !== undefined) useConnectionStore.getState().updatePlatformVip('netease', String(profile!.userId), sessionVersion, { vip: vip?.membership || null, loading, error })
    }
    publishVip(null, true, '')
    async function vip() {
      try {
        const result = await window.musicAuth.getVipInfo()
        if (cancelled) return
        if (!result.ok) throw new Error(result.error)
        if (result.data.uid !== profile!.userId) throw new Error('返回的会员账号与当前账号不一致，请重新登录。')
        console.log('[Account] VIP response JSON', JSON.stringify(result.data, null, 2))
        publishVip(result.data, false, '')
        setState(old => ({ ...old, vip: result.data, vipLoading: false }))
      } catch (error) {
        if (cancelled) return
        const message = error instanceof Error ? error.message : '读取 VIP 数据失败。'
        console.error('[Account] VIP failed:', message)
        publishVip(null, false, message)
        setState(old => ({ ...old, vipLoading: false, vipError: message }))
      }
    }
    void playlists()
    void vip()
    // Ignore late results when logging out, switching accounts or refreshing.
    return () => { cancelled = true }
  }, [profile, version])
  return { ...state, refresh: () => setVersion(value => value + 1) }
}
