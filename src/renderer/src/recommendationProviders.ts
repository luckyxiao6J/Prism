import type { SongSource, MusicSource } from '../../shared/search'
import { platformNames } from '../../shared/recommendations'

export async function fetchPlatformRecommendations(platform: MusicSource, limit: number): Promise<SongSource[]> {
  if(platform!=='netease'&&platform!=='qq'&&platform!=='kugou')throw new Error(platformNames[platform]+' 尚未接入')
  const response=await (platform==='netease'?window.musicAuth.getDailyRecommendations(limit):window.musicAuth.externalDaily(platform))
  if(!response.ok)throw new Error(response.error)
  if(!response.data.length)throw new Error('平台未返回推荐歌曲')
  return response.data.map(track=>({platform,demo:false,track:{
    ...track,name:track.name?.trim()||'未知歌曲',artists:track.artists?.trim()||'未知歌手',
    album:track.album?.trim()||'未知专辑',cover:track.cover||'',duration:track.duration||0
  }}))
}
