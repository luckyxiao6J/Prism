import type { PlaylistTrack } from '../shared/auth'
import type { DiscoveryPlatform, DiscoveryChart, DiscoveryChartPage, DiscoveryOverview, DiscoveryPlatformData } from '../shared/discovery'

type Raw = Record<string,any>
type Endpoint = (args:Raw)=>Promise<{body:Raw}>
interface Dependencies {
  api:{toplist:Endpoint;top_song:Endpoint;playlist_detail:Endpoint;song_detail:Endpoint}
  cookie:()=>Promise<string|null>
  external:(platform:'qq'|'kugou',kind:'charts'|'new'|'chart',id?:string,offset?:number)=>Promise<Raw>
}
const platforms:DiscoveryPlatform[]=['netease','qq','kugou']
const image=(value:unknown)=>typeof value==='string'&&/^https?:\/\//.test(value)?value.replace(/^http:/,'https:').replace(/\{size\}/g,'400'):''
const text=(value:unknown,fallback='')=>typeof value==='string'&&value.trim()?value.trim():fallback
export function discoverySong(platform:DiscoveryPlatform,s:Raw):PlaylistTrack|null {
  let song:PlaylistTrack
  if(platform==='netease') {
    if(!Number.isSafeInteger(Number(s.id))||Number(s.id)<=0)return null
    song={id:Number(s.id),name:text(s.name,'未命名歌曲'),artists:(s.ar||s.artists||[]).map((a:Raw)=>a.name).filter(Boolean).join(' / ')||'未知歌手',album:text((s.al||s.album)?.name),cover:image((s.al||s.album)?.picUrl),duration:Number(s.dt||s.duration||0)/1000,ref:{platform,trackId:Number(s.id)}}
  }else if(platform==='qq') {
    const mid=text(s.mid||s.songmid)
    if(!mid)return null
    song={id:Number(s.id||s.songid)||0,name:text(s.name||s.title,'未命名歌曲'),artists:(s.singer||[]).map((a:Raw)=>a.name).filter(Boolean).join(' / ')||'未知歌手',album:text(s.album?.name),cover:s.album?.mid?`https://y.gtimg.cn/music/photo_new/T002R300x300M000${encodeURIComponent(s.album.mid)}.jpg`:'',duration:Number(s.interval||0),ref:{platform,trackId:mid,mediaMid:s.file?.media_mid}}
  }else {
    const hash=text(s.audio_info?.hash_128||s.hash||s.deprecated?.hash)
    if(!/^[a-f\d]{32}$/i.test(hash))return null
    song={id:Number(s.album_audio_id||s.audio_id)||0,name:text(s.songname||s.song_name,'未命名歌曲'),artists:text(s.author_name,'未知歌手'),album:text(s.album_info?.album_name),cover:image(s.album_info?.sizable_cover||s.trans_param?.union_cover),duration:Number(s.audio_info?.duration_128||s.duration||0)/1000,ref:{platform,trackId:hash,albumAudioId:s.album_audio_id?String(s.album_audio_id):undefined,mode:'standard'}}
  }
  if(!Number.isFinite(song.duration))song.duration=0
  return song
}
function verify(p:DiscoveryPlatform,b:Raw):Raw {
  if((p==='kugou'&&b.status!==1)||(p!=='kugou'&&b.code!==200))throw new Error(`Catalogue rejected (${b.code??b.errcode??b.error_code??b.status??'unknown'})`)
  return b
}
export class DiscoveryService {
  private cache=new Map<string,{expires:number;value:Promise<any>}>()
  constructor(private deps:Dependencies){}
  private async bounded<T>(action:()=>Promise<T>):Promise<T>{
    let timer:ReturnType<typeof setTimeout>|undefined
    try {
      return await Promise.race([action(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Catalogue request timed out')),15000)})])
    } finally {clearTimeout(timer)}
  }
  private cached<T>(key:string,action:()=>Promise<T>):Promise<T>{
    const entry=this.cache.get(key)
    if(entry&&entry.expires>Date.now())return entry.value
    if(this.cache.size>=96)this.cache.delete(this.cache.keys().next().value!)
    const value=action().catch(error=>{this.cache.delete(key);throw error})
    this.cache.set(key,{expires:Date.now()+5*60_000,value})
    return value
  }
  private async raw(p:DiscoveryPlatform,kind:'charts'|'new'|'chart',id?:string,offset=0):Promise<Raw>{
    if(p!=='netease')return verify(p,await this.deps.external(p,kind,id,offset))
    const cookie=await this.deps.cookie()||''
    const args={cookie,timeout:12000}
    if(kind==='charts')return verify(p,(await this.deps.api.toplist(args)).body)
    if(kind==='new')return verify(p,(await this.deps.api.top_song({...args,type:0})).body)
    const detail=verify(p,(await this.deps.api.playlist_detail({...args,id})).body).playlist
    const ids=(detail?.trackIds||[]).slice(offset,offset+24).map((t:Raw)=>t.id)
    const songs=ids.length?verify(p,(await this.deps.api.song_detail({...args,ids:ids.join(',')})).body).songs:[]
    return {code:200,songs,total:Number(detail?.trackCount||0)}
  }
  private async charts(p:DiscoveryPlatform):Promise<DiscoveryChart[]> {
    const b=await this.raw(p,'charts')
    const list=p==='netease'?b.list:p==='qq'?(b.groups||[]).flatMap((g:Raw)=>g.toplists||[]):b.data?.info
    return (Array.isArray(list)?list:[]).map((c:Raw)=>({id:String(p==='kugou'?c.rankid:c.id),platform:p,title:text(c.name||c.title||c.rankname,'热门榜单'),cover:image(c.coverImgUrl||c.cover||c.album_img_9||c.imgurl),description:text(c.description||c.intro),total:Number(c.trackCount||c.total||0)})).filter((c:DiscoveryChart)=>/^\d+$/.test(c.id)).slice(0,32)
  }
  async chart(input:unknown):Promise<DiscoveryChartPage>{
    const {platform:p,id,offset=0}=(input||{}) as {platform:DiscoveryPlatform;id:string;offset?:number}
    if(!platforms.includes(p)||typeof id!=='string'||!/^\d{1,16}$/.test(id)||!Number.isInteger(offset)||offset<0||offset>2400||offset%24)throw new Error('Invalid chart request')
    return this.cached(`chart:${p}:${id}:${offset}`,async()=>{
      const b=await this.raw(p,'chart',id,offset)
      const list=p==='kugou'?b.data?.songlist:b.songs
      const songs=(Array.isArray(list)?list:[]).map(s=>discoverySong(p,s)).filter((s):s is PlaylistTrack=>s!==null)
      const total=Number(b.total??b.toplist?.total??b.data?.total??songs.length)
      console.log('[Discovery] chart',{platform:p,id,offset,count:songs.length,total})
      return {songs,offset,total,more:offset+24<total}
    })
  }
  async overview(refresh=false):Promise<DiscoveryOverview>{
    if(refresh)this.cache.delete('overview')
    return this.cached('overview',async()=>{
      const results=await Promise.allSettled(platforms.map(p=>this.bounded(async()=>{
        const charts=await this.charts(p)
        const primary=charts.find(c=>/热歌|TOP500/.test(c.title))||charts[0]
        // Kugou's dependency top_song/newsong_recommend use the concept app.
        // Use its standard-app new-song chart instead of mixing app protocols.
        const freshChart=charts.find(c=>/新歌/.test(c.title))
        const parts=await Promise.allSettled([
          primary?this.chart({platform:p,id:primary.id}):Promise.resolve({songs:[]}),
          p==='kugou'?(freshChart?this.chart({platform:p,id:freshChart.id}).then(r=>r.songs):Promise.resolve([])):
            this.raw(p,'new').then(b=>(p==='netease'?b.data:b.songs||[]).map((s:Raw)=>discoverySong(p,s)).filter(Boolean) as PlaylistTrack[])
        ])
        parts.forEach((r,i)=>{if(r.status==='rejected')console.warn('[Discovery] module failed',{platform:p,module:i?'new':'hot',reason:r.reason instanceof Error?r.reason.message:'Request failed'})})
        const hot=parts[0].status==='fulfilled'?(parts[0].value as DiscoveryChartPage).songs.slice(0,18):[]
        const fresh=parts[1].status==='fulfilled'?(parts[1].value as PlaylistTrack[]).slice(0,12):[]
        console.log('[Discovery] catalogue',{platform:p,charts:charts.length,hot:hot.length,fresh:fresh.length})
        return {platform:p,charts,hot,fresh} satisfies DiscoveryPlatformData
      })))
      results.forEach((r,i)=>{if(r.status==='rejected')console.warn('[Discovery] platform unavailable',{platform:platforms[i],reason:r.reason instanceof Error?r.reason.message:'Request failed'})})
      return {platforms:results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]),fetchedAt:Date.now()}
    })
  }
}
