import type { PlaylistTrack } from './auth'
export interface ListeningEntry { id:number; name:string; artists:string; platform:string; playedAt:number }
export function listeningProfile(history:ListeningEntry[],saved:Pick<PlaylistTrack,'name'|'artists'>[]):{tags:string[];summary:string} {
  const distinct=new Set([...history,...saved].map(s=>s.name+'|'+s.artists))
  if(distinct.size<3)return {tags:[],summary:'再听几首歌，生成你的音乐画像'}
  const artists=new Map<string,number>()
  for(const s of [...history,...saved])for(const artist of s.artists.split(/\s+\/\s+|、/).filter(a=>a&&a!=='未知歌手'))artists.set(artist,(artists.get(artist)||0)+1)
  const ranked=[...artists].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))
  const tags=[...ranked.slice(0,2).map(([name])=>name),`听过 ${new Set(history.map(s=>s.name+'|'+s.artists)).size} 首`,`收藏 ${saved.length} 首`,`遇见 ${artists.size} 位歌手`]
  return {tags:tags.slice(0,5),summary:ranked.length?`你的聆听与收藏中，${ranked[0][0]}出现最多。已从 ${distinct.size} 首歌曲中找到这些偏好。`:`已从 ${distinct.size} 首聆听与收藏中整理你的足迹。`}
}
