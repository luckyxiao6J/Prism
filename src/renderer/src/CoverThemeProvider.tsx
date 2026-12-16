import { useEffect, useLayoutEffect } from 'react'
import { usePlayerStore } from './usePlayerStore'
import { useConnectionStore } from './useConnectionStore'
import { useThemeContextStore } from './useThemeContextStore'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import { usePlatformLibraryStore } from './usePlatformLibraryStore'
import { useThemeStore } from './useThemeStore'
import { useCoverTheme } from './useCoverTheme'
import { sampleCoverPalette } from './useImmersivePalette'
import { fallbackImmersivePalette } from './immersivePalette'
import { coverThemeVariables } from './coverTheme'
import { resolveThemeCover } from './themePriority'

export default function CoverThemeProvider(){
 const songCover=usePlayerStore(s=>s.currentSong?.cover),hasSong=usePlayerStore(s=>!!s.currentSong)
 const platform=useConnectionStore(s=>s.activePlatform),accountId=useConnectionStore(s=>s.accounts[s.activePlatform]?.accountId)
 const contexts=useThemeContextStore(s=>s.contexts),localCover=useThemeContextStore(s=>s.localBrowsingCover)
 const localDefault=useLocalPlaylistStore(s=>s.playlists[0]?.songs[0]?.cover||'')
 const cloudDefault=usePlatformLibraryStore(s=>{const library=s.libraries[platform];return library?.accountId===accountId?library?.playlists[0]?.cover||'':''})
 const resolved=resolveThemeCover(hasSong?{cover:songCover||''}:null,platform,contexts)
 const cover=hasSong?resolved.cover:localCover??(resolved.cover||cloudDefault||localDefault)
 const reason=hasSong?'playing':localCover!==undefined?'browsing':resolved.cover?resolved.reason:cloudDefault||localDefault?'default':'fallback'
 const theme=useCoverTheme()
 useEffect(()=>{
  let active=true
  const store=useThemeStore.getState()
  if(!cover){store.setPalette(fallbackImmersivePalette,'',reason,'fallback');return}
  // Keep the displayed palette while the next artwork is sampled once at 48px.
  useThemeStore.setState({cover,reason,status:'pending'})
  void sampleCoverPalette(cover).then(palette=>{if(active)useThemeStore.getState().setPalette(palette,cover,reason,'sampled')}).catch(()=>{if(active)useThemeStore.getState().setPalette(fallbackImmersivePalette,cover,reason,'fallback')})
  return()=>{active=false}
 },[cover,reason])
 useLayoutEffect(()=>{
  const root=document.documentElement
  root.dataset.themeMode=theme.mode
  for(const [name,value] of Object.entries(coverThemeVariables(theme.colors)))root.style.setProperty(name,value)
 },[theme.mode,theme.colors])
 return null
}
