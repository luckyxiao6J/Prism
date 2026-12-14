import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import type { MergedSong } from '../../shared/search'
import type { AuthBridge } from '../../shared/auth'
import type { PlaylistDestination } from './AddToPlaylistMenu'
export interface BatchAddSummary { added:number;duplicates:number;failed:{key:string;error:string}[] }
export async function addSongsToPlaylist(songs:MergedSong[],target:PlaylistDestination,bridge:Pick<AuthBridge,'addSongsToPlaylist'>=window.musicAuth):Promise<BatchAddSummary>{
 if(!songs.length||songs.length>100)throw new Error('请选择 1–100 首歌曲。')
 if(target.source==='local'){
  const result=useLocalPlaylistStore.getState().addSongsToPlaylist(target.id,songs.map(({key:_,...track})=>track))
  return{...result,failed:[]}
 }
 const failed:BatchAddSummary['failed']=[],groups=new Map<number,MergedSong[]>()
 for(const song of songs){const source=song.availableSources.netease;if(!source||source.demo||source.track.id<=0){failed.push({key:song.key,error:'演示音源只能保存到本地。'});continue}groups.set(source.track.id,[...(groups.get(source.track.id)||[]),song])}
 if(!groups.size)return{added:0,duplicates:0,failed}
 const result=await bridge.addSongsToPlaylist({playlistId:target.id,songIds:[...groups.keys()]})
 if(!result.ok)throw new Error(result.error)
 const added=new Set(result.data.added),duplicates=new Set(result.data.duplicates),errors=new Map(result.data.failed.map(item=>[item.songId,item.error]))
 let count=0,existing=0
 for(const [id,items] of groups){if(added.has(id)){count++;existing+=items.length-1}else if(duplicates.has(id))existing+=items.length;else failed.push(...items.map(song=>({key:song.key,error:errors.get(id)||'添加结果未确认，请刷新歌单检查。'})))}
 return{added:count,duplicates:existing,failed}
}
