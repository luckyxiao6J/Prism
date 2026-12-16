import type { PlaylistTrack } from './auth'
export type DiscoveryPlatform = 'netease' | 'qq' | 'kugou'
export interface DiscoveryChart { id:string; platform:DiscoveryPlatform; title:string; cover:string; description:string; total:number }
export interface DiscoveryChartPage { songs:PlaylistTrack[]; offset:number; more:boolean; total:number }
export interface DiscoveryPlatformData { platform:DiscoveryPlatform; charts:DiscoveryChart[]; hot:PlaylistTrack[]; fresh:PlaylistTrack[] }
export interface DiscoveryOverview { platforms:DiscoveryPlatformData[]; fetchedAt:number }

// Round-robin gives each available catalogue a turn. Keep alternate native IDs
// so playback can use the existing source selection logic after deduplication.
export function discoveryMix(groups:PlaylistTrack[][], limit=18):PlaylistTrack[] {
  const result:PlaylistTrack[]=[], known=new Map<string,PlaylistTrack>()
  const normalize=(s:string)=>s.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,'').trim()
  for(let row=0;row<Math.max(0,...groups.map(g=>g.length));row++) {
    for(const group of groups) {
      const song=group[row]
      if(!song)continue
      const key=normalize(song.name)+'|'+normalize(song.artists)
      const existing=known.get(key)
      if(existing) {
        if(song.ref)existing.availableSources={...existing.availableSources,[song.ref.platform]:{platform:song.ref.platform,track:song,demo:false}}
      } else if(result.length<limit) {
        const item={...song}
        if(song.ref)item.availableSources={[song.ref.platform]:{platform:song.ref.platform,track:song,demo:false}}
        known.set(key,item)
        result.push(item)
      }
    }
  }
  return result
}
