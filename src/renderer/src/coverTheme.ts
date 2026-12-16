import type { ImmersivePalette } from './immersivePalette'
export const themeModes=['cover','nebula'] as const
export type ThemeMode=typeof themeModes[number]
export const themeModeLabels:Record<ThemeMode,string>={cover:'静态封面色',nebula:'AM 流光'}
export interface CoverTheme {
  bg:string; glow:string; secondary:string; accent:string; text:string; muted:string
  panel:string; elevated:string; veil:string; kind:'color'|'monochrome'
}
const tone=(h:number,s:number,l:number)=>`hsl(${Math.round(h)} ${Math.round(s*100)}% ${Math.round(l*100)}%)`
function channels(value:string):[number,number,number]{
  const parts=value.match(/hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/)
  return parts?[+parts[1],+parts[2]/100,+parts[3]/100]:[0,0,.1]
}
// All consumers receive the same constrained palette. Artwork never directly
// becomes a text background, even when the cover is nearly white or neon.
export function buildCoverTheme(palette:ImmersivePalette,mode:ThemeMode):CoverTheme {
  const neutral:CoverTheme={bg:'#101012',glow:'#252527',secondary:'#202023',accent:'#d4d4d8',text:'#f5f5f7',muted:'#b9b9c3',panel:'#19191c',elevated:'#202023',veil:'rgb(0 0 0 / 14%)',kind:'monochrome'}
  if(palette.kind==='monochrome')return neutral
  const [h,s]=channels(palette.colors[0]),[h2,s2]=channels(palette.colors[1])
  const sat=Math.min(.32,s*.64),sat2=Math.min(.28,s2*.6)
  return {bg:tone(h,sat*.8,.095),glow:tone(h,mode==='nebula'?Math.min(.58,s*.82):sat,mode==='nebula'?.39:.265),secondary:tone(h2,mode==='nebula'?Math.min(.45,s2*.76):sat2,mode==='nebula'?.34:.23),accent:tone(h,Math.min(.3,s*.55),.76),text:neutral.text,muted:neutral.muted,panel:tone(h,sat*.55,.105),elevated:tone(h,sat*.5,.14),veil:'rgb(0 0 0 / 17%)',kind:'color'}
}
export function coverThemeVariables(t:CoverTheme):Record<string,string>{
  return {'--theme-bg':t.bg,'--theme-glow':t.glow,'--theme-glow-secondary':t.secondary,'--theme-accent':t.accent,'--theme-text':t.text,'--theme-muted':t.muted,'--theme-panel':t.panel,'--theme-elevated':t.elevated,'--theme-veil':t.veil}
}
