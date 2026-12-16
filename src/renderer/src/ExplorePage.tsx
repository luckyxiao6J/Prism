import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDown, ChevronLeft, ChevronRight, Music2, Play, RefreshCw, Sparkles } from 'lucide-react'
import type { PlaylistTrack } from '../../shared/auth'
import type { DiscoveryChart, DiscoveryChartPage, DiscoveryOverview } from '../../shared/discovery'
import { discoveryMix } from '../../shared/discovery'
import { listeningProfile } from '../../shared/listening-profile'
import { platformNames } from '../../shared/recommendations'
import { usePlayerStore } from './usePlayerStore'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import { useListeningHistoryStore } from './useListeningHistoryStore'
import { useReducedMotionPreference } from './useReducedMotionPreference'

let snapshot:DiscoveryOverview|undefined
let pending:Promise<void>|undefined
function catalogue(refresh=false){
  if(!pending)pending=window.musicAuth.getDiscovery(refresh).then(r=>{if(!r.ok)throw new Error(r.error);snapshot=r.data}).finally(()=>{pending=undefined})
  return pending
}
function Artwork({src,className=''}:{src:string;className?:string}) {
  const [broken,setBroken]=useState(false)
  useEffect(()=>setBroken(false),[src])
  return <span className={'discovery-art '+className}>{src&&!broken?<img src={src} alt="" loading="lazy" decoding="async" onError={()=>setBroken(true)}/>:<Music2 size={30} strokeWidth={1}/>}</span>
}
function Songs({songs,label}:{songs:PlaylistTrack[];label:string}){
  const play=usePlayerStore(s=>s.playFromQueue)
  return <div className="discovery-song-grid" aria-label={label}>{songs.map((s,i)=><button className="discovery-song" type="button" key={`${s.ref?.platform}:${s.ref?.trackId||s.id}:${i}`} onClick={()=>void play(songs,i)} aria-label={`播放 ${s.name}，${s.artists}`}>
    <span className="discovery-cover"><Artwork src={s.cover}/><span className="discovery-play" aria-hidden="true"><Play size={20} fill="currentColor"/></span><small className="discovery-source">{platformNames[s.ref?.platform||'netease']}</small></span>
    <strong title={s.name}>{s.name}</strong><span className="discovery-artist" title={s.artists}>{s.artists}</span>
  </button>)}</div>
}
function Fresh({data}:{data:DiscoveryOverview}){
  const ref=useRef<HTMLDivElement>(null),[visible,setVisible]=useState(false)
  useEffect(()=>{const el=ref.current;if(!el)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setVisible(true);observer.disconnect()}},{root:el.closest('.library-main'),rootMargin:'240px'});observer.observe(el);return()=>observer.disconnect()},[])
  const groups=data.platforms.filter(p=>p.fresh.length)
  if(!groups.length)return null
  return <div ref={ref} className="discovery-fresh">{visible?groups.map(p=><section className="discovery-section" key={p.platform}><div className="discovery-heading"><h2>新歌速递</h2><span>{platformNames[p.platform]}</span></div><Songs songs={p.fresh.slice(0,6)} label={platformNames[p.platform]+'新歌'}/></section>):<div className="discovery-lazy-space" aria-hidden="true"/>}</div>
}
export default function ExplorePage(){
  const [data,setData]=useState(snapshot),[loading,setLoading]=useState(!snapshot),[error,setError]=useState('')
  const [selected,setSelected]=useState<DiscoveryChart|null>(null),[page,setPage]=useState<DiscoveryChartPage|null>(null),[chartLoading,setChartLoading]=useState(false),[chartError,setChartError]=useState('')
  const reduced=useReducedMotionPreference(),request=useRef(0),mounted=useRef(true),panel=useRef<HTMLDivElement>(null)
  const history=useListeningHistoryStore(s=>s.entries),playlists=useLocalPlaylistStore(s=>s.playlists)
  const taste=useMemo(()=>listeningProfile(history,playlists.flatMap(p=>p.songs)),[history,playlists])
  const hot=useMemo(()=>discoveryMix(data?.platforms.map(p=>p.hot)||[],18),[data])
  const featured=(data?.platforms||[]).map(p=>p.charts.find(c=>/热歌|TOP500/.test(c.title))||p.charts[0]).filter(Boolean).slice(0,2)
  async function refresh(force=false){setLoading(true);setError('');try{await catalogue(force);if(mounted.current)setData(snapshot)}catch{if(mounted.current)setError('暂时无法读取推荐，请稍后重试。')}finally{if(mounted.current)setLoading(false)}}
  useEffect(()=>{mounted.current=true;if(!snapshot||Date.now()-snapshot.fetchedAt>300_000)void refresh();return()=>{mounted.current=false;request.current++}},[])
  async function open(chart:DiscoveryChart,offset=0,scroll=false){
    const ticket=++request.current
    setSelected(chart);setChartLoading(true);setChartError('');setPage(null)
    try{const r=await window.musicAuth.getDiscoveryChart({platform:chart.platform,id:chart.id,offset});if(ticket!==request.current||!mounted.current)return;if(r.ok)setPage(r.data);else setChartError('榜单暂时无法读取，请重试。')}
    catch{if(ticket===request.current&&mounted.current)setChartError('榜单暂时无法读取，请重试。')}
    finally{if(ticket===request.current&&mounted.current){setChartLoading(false);if(scroll)panel.current?.scrollIntoView({behavior:reduced?'instant':'smooth',block:'nearest'})}}
  }
  return <section className="discovery-page" aria-labelledby="library-page-title">
    <div className="discovery-intro"><p>来自多个平台的热门与新鲜声音</p><button type="button" className="discovery-refresh" onClick={()=>void refresh(true)} disabled={loading} aria-label="刷新发现"><RefreshCw size={17}/></button></div>
    {loading&&!data&&<div className="discovery-loading" role="status">正在寻找值得一听的声音…</div>}
    {error&&<div className="discovery-notice" role="status"><p>{error}</p><button type="button" onClick={()=>void refresh(true)}>重新加载</button></div>}
    {data&&<>
      {featured.length>0&&<div className="discovery-heroes">{featured.map((c,i)=><button type="button" className="discovery-hero" key={c.platform+c.id} onClick={()=>void open(c,0,true)} aria-label={`打开${platformNames[c.platform]}${c.title}`}><Artwork src={c.cover}/><span className="discovery-hero-shade"/><span className="discovery-hero-copy"><small>{i?'此刻热听':'精选榜单'} · {platformNames[c.platform]}</small><strong>{c.title}</strong><span>{i?'从熟悉旋律，到下一首惊喜':'沿着热门声音，发现新的心动'}</span></span><span className="discovery-hero-arrow" aria-hidden="true"><ArrowDown size={20}/></span></button>)}</div>}
      {hot.length>0&&<section className="discovery-section"><div className="discovery-heading"><h2>综合热榜</h2><span>多平台 · 交替精选</span></div><Songs songs={hot} label="综合热榜歌曲"/></section>}
      {data.platforms.some(p=>p.charts.length>0)&&<section className="discovery-section"><div className="discovery-heading"><h2>平台榜单</h2><span>各有声音，各有发现</span></div><div className="discovery-platforms">{data.platforms.filter(p=>p.charts.length).map(p=>{const c=p.charts.find(c=>/热歌|TOP500/.test(c.title))||p.charts[0];return <button type="button" className="discovery-platform" key={p.platform} aria-expanded={selected?.platform===p.platform} aria-controls="discovery-chart-panel" onClick={()=>{if(selected?.platform===p.platform){request.current++;setSelected(null)}else void open(c)}}><Artwork src={c.cover}/><span><strong>{platformNames[p.platform]}</strong><small>{c.title}</small></span><ChevronRight size={18}/></button>})}</div>
        <AnimatePresence initial={false}>{selected&&<motion.div id="discovery-chart-panel" ref={panel} className="discovery-chart-panel" key="chart" initial={{opacity:0,y:reduced?0:6}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduced?0:.2}}>
          <div className="discovery-chart-tabs" aria-label={platformNames[selected.platform]+'可选榜单'}>{data.platforms.find(p=>p.platform===selected.platform)?.charts.slice(0,8).map(c=><button type="button" key={c.id} aria-pressed={selected.id===c.id} onClick={()=>void open(c)}>{c.title}</button>)}</div>
          <div className="discovery-heading"><h3>{selected.title}</h3><button type="button" onClick={()=>{request.current++;setSelected(null)}}>收起榜单</button></div>
          {chartLoading&&<p className="discovery-loading" role="status">正在读取榜单…</p>}{chartError&&<p className="discovery-notice" role="status">{chartError}<button type="button" onClick={()=>void open(selected)}>重试</button></p>}
          {page&&<><Songs songs={page.songs} label={selected.title}/>{!page.songs.length&&<p className="discovery-loading">此榜单暂时没有歌曲</p>}<div className="discovery-pagination"><button type="button" disabled={!page.offset} onClick={()=>void open(selected,page.offset-24)}><ChevronLeft size={16}/>上一页</button><span>第 {page.offset/24+1} 页</span><button type="button" disabled={!page.more} onClick={()=>void open(selected,page.offset+24)}>下一页<ChevronRight size={16}/></button></div></>}
        </motion.div>}</AnimatePresence>
      </section>}
      <Fresh data={data}/>
      {!data.platforms.length&&!loading&&<p className="discovery-loading" role="status">热门与新歌暂时不可用，稍后再来听听。</p>}
    </>}
    <section className="discovery-taste"><div className="discovery-heading"><h2><Sparkles size={18} strokeWidth={1.4}/>音乐品味画像</h2><span>保存在本机</span></div><p>{taste.summary}</p>{taste.tags.length>0&&<div className="discovery-taste-tags">{taste.tags.map(tag=><span key={tag}>{tag}</span>)}</div>}</section>
  </section>
}
