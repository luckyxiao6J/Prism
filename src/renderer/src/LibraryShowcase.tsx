import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowUpRight, LoaderCircle, Music2, Play } from 'lucide-react'
import type { PlaylistSummary, UserProfile } from '../../shared/auth'
import type { AccountDataState } from './useAccountData'
import { usePlayerStore } from './usePlayerStore'

function Artwork({playlist,className=''}:{playlist:PlaylistSummary;className?:string}) {
  const [failed,setFailed]=useState(false)
  return <div className={`showcase-artwork ${className}`}>
    {playlist.cover&&!failed?<img src={playlist.cover} alt="" draggable={false} referrerPolicy="no-referrer" loading="lazy" onError={()=>setFailed(true)}/>:<Music2 size={48} strokeWidth={1}/>}
  </div>
}

export default function LibraryShowcase({profile,account,view,onOpen,onConnect}:{
  profile:UserProfile|null;account:AccountDataState&{refresh:()=>void};view:string;
  onOpen:(playlist:PlaylistSummary)=>void;onConnect:()=>void
}) {
  const reduced=useReducedMotion()
  const [loading,setLoading]=useState<number|null>(null)
  const [error,setError]=useState('')
  const ticket=useRef(0)
  useEffect(()=>()=>{ticket.current++},[])
  const playlists=account.playlists?[...(account.playlists.liked?[account.playlists.liked]:[]),...account.playlists.created]:[]
  const featured=playlists.find(item=>!item.isLiked)||playlists[0]
  async function play(playlist:PlaylistSummary){
    const request=++ticket.current;setLoading(playlist.id);setError('')
    try {
      const result=await window.musicAuth.getPlaylistTracks(playlist.id)
      if(request!==ticket.current)return
      if(!result.ok)throw new Error(result.error)
      if(!result.data.length)throw new Error('这个歌单还没有歌曲。')
      await usePlayerStore.getState().playFromQueue(result.data,0)
      if(request!==ticket.current)return
      const problem=usePlayerStore.getState().playbackError
      if(problem)setError(problem)
    }catch(cause){if(request===ticket.current)setError(cause instanceof Error?cause.message:'暂时无法播放，请重试。')}
    finally{if(request===ticket.current)setLoading(null)}
  }
  return <div className="library-showcase">
    <section className="showcase-hero" aria-labelledby="featured-title">

      <div className="showcase-hero-shade"/>
      <div className="showcase-hero-copy">
        <p className="showcase-eyebrow">{featured?'从你的资料库精选':'音乐，回到你身边'}</p>
        <h2 id="featured-title">{featured?.name||'下一首，让心动发生。'}</h2>
        <p className="showcase-description">{featured?(featured.description||`${featured.trackCount} 首歌，收藏那些值得反复聆听的时刻。`):profile?'你的音乐空间正在准备，读取歌单后即可开始聆听。':'连接网易云，让收藏、歌单与熟悉的旋律在这里相遇。'}</p>
        <div className="showcase-hero-actions">
          <button className="showcase-primary" type="button" disabled={loading!==null||account.playlistsLoading} onClick={()=>featured?void play(featured):profile?account.refresh():onConnect()}>
            {loading===featured?.id?<LoaderCircle className="qr-loading" size={17}/>:<Play size={15} fill="currentColor"/>}
            {featured?'播放歌单':profile?'刷新资料库':'连接音乐平台'}
          </button>
          {featured&&<button className="showcase-secondary" type="button" onClick={()=>onOpen(featured)}>查看歌单 <ArrowUpRight size={15}/></button>}
        </div>
        {account.playlistsLoading&&<p className="showcase-status" role="status">正在同步你的歌单…</p>}
      </div>
      {featured?<button className="showcase-hero-cover" type="button" onClick={()=>onOpen(featured)} aria-label={`打开 ${featured.name}`}><Artwork playlist={featured}/></button>:<div className="showcase-hero-placeholder" aria-hidden="true"><Music2 size={80} strokeWidth={.8}/></div>}
    </section>
    {(error||account.playlistsError)&&<div className="showcase-error" role="alert">{error||account.playlistsError}<button type="button" onClick={account.refresh}>重新读取歌单</button></div>}
    <section className="showcase-collection" aria-labelledby="collection-title">
      <div className="showcase-section-heading"><div><p className="showcase-eyebrow">为每一种心情，留一段旋律</p><h2 id="collection-title">{view==='playlists'?'我的歌单':view==='home'?'回到喜欢的声音':'值得再听一次'}</h2></div><span>{playlists.length?`${playlists.length} 个歌单`:'你的音乐资料库'}</span></div>
      {playlists.length?<div className="showcase-grid">
        {playlists.map(playlist=><motion.article className="showcase-card" key={playlist.id}
          whileHover={reduced?undefined:{y:-5}} transition={{type:'spring',stiffness:320,damping:30}}>
          <div className="showcase-card-image">
            <button type="button" className="showcase-card-open" onClick={()=>onOpen(playlist)} aria-label={`打开 ${playlist.name}`}><Artwork playlist={playlist}/></button>
            <button type="button" className="showcase-card-play" disabled={loading!==null} onClick={()=>void play(playlist)} aria-label={`播放歌单 ${playlist.name}`}>
              {loading===playlist.id?<LoaderCircle className="qr-loading" size={20}/>:<Play size={18} fill="currentColor"/>}
            </button>
          </div>
          <button className="showcase-card-title" type="button" onClick={()=>onOpen(playlist)}>{playlist.name}</button>
          <p>{playlist.isLiked?'你的私人收藏':'你创建的歌单'} · {playlist.trackCount} 首</p>
        </motion.article>)}
      </div>:<div className="showcase-empty"><Music2 size={24}/><div><h3>{profile?'等待你的第一份收藏':'让喜欢的音乐，成为这里的主角'}</h3><p>{profile?'同步账号歌单，或先在网易云创建歌单。':'登录后，这里会展示你的真实歌单和封面。'}</p></div></div>}
    </section>
  </div>
}
