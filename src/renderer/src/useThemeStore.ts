import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { fallbackImmersivePalette } from './immersivePalette.ts'
import type { ImmersivePalette } from './immersivePalette'
import { themeModes } from './coverTheme.ts'
import type { ThemeMode } from './coverTheme'
interface ThemeState {
 mode:ThemeMode; palette:ImmersivePalette; cover:string; reason:string; status:string
 setMode:(mode:ThemeMode)=>void
 setPalette:(palette:ImmersivePalette,cover:string,reason:string,status:string)=>void
}
export const useThemeStore=create<ThemeState>()(persist(set=>({
 mode:'cover',palette:fallbackImmersivePalette,cover:'',reason:'default',status:'fallback',
 setMode:mode=>{if(themeModes.includes(mode))set({mode})},
 setPalette:(palette,cover,reason,status)=>set({palette,cover,reason,status})
}),{name:'prism.appearance',version:1,storage:createJSONStorage(()=>localStorage),partialize:s=>({mode:s.mode}),merge:(saved,current)=>{
 const mode=(saved as {mode?:ThemeMode})?.mode
 return {...current,mode:mode&&themeModes.includes(mode)?mode:'cover'}
}}))
