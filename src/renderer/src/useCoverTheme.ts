import { useMemo } from 'react'
import { useThemeStore } from './useThemeStore'
import { buildCoverTheme } from './coverTheme'
// No audio-progress subscription. Used by surfaces and future desktop lyrics.
export function useCoverTheme(){
 const mode=useThemeStore(s=>s.mode),palette=useThemeStore(s=>s.palette)
 const cover=useThemeStore(s=>s.cover),reason=useThemeStore(s=>s.reason),status=useThemeStore(s=>s.status)
 const colors=useMemo(()=>buildCoverTheme(palette,mode),[palette,mode])
 return {mode,palette,colors,cover,reason,status}
}
