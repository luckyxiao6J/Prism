import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { ListMusic, Music2, Volume2 } from 'lucide-react'
import type { PlaylistTrack } from '../../shared/auth'

const ROW_HEIGHT = 64, OVERSCAN = 4, VIRTUAL_THRESHOLD = 80
const QueueRow = memo(function QueueRow({ track, position, currentIndex, total, virtual, onPlay, onFocus, onNavigate }: {
 track: PlaylistTrack; position: number; currentIndex: number; total: number; virtual: boolean
 onPlay: (index: number, direction?: -1 | 1) => Promise<void>; onFocus: (index: number) => void; onNavigate: (index: number) => void
}) {
 return <button type="button" className="queue-track" data-queue-position={position}
  aria-current={position === currentIndex ? 'true' : undefined} aria-label={track.name + ' · ' + track.artists + '，第 ' + (position + 1) + ' 首，共 ' + total + ' 首'}
  style={virtual ? { position:'absolute',top:position * ROW_HEIGHT,height:ROW_HEIGHT,minHeight:ROW_HEIGHT } : undefined}
  onFocus={() => onFocus(position)} onKeyDown={event => {
   if (!virtual) return
   const target = event.key === 'ArrowDown' ? position + 1 : event.key === 'ArrowUp' ? position - 1 : event.key === 'Home' ? 0 : event.key === 'End' ? total - 1 : undefined
   if (target !== undefined) { event.preventDefault(); onNavigate(Math.max(0, Math.min(total - 1, target))) }
  }} onClick={() => { void onPlay(position, position >= currentIndex ? 1 : -1) }}>
  <span className="queue-artwork"><Music2 size={18} aria-hidden="true"/>
   {track.cover && <img src={track.cover} alt="" width={40} height={40} loading="lazy" decoding="async" onError={event => { event.currentTarget.style.visibility = 'hidden' }}/>}
   {position === currentIndex && <span className="queue-current-indicator"><Volume2 size={16} aria-hidden="true"/></span>}
  </span>
  <span className="queue-track-copy"><strong>{track.name}</strong><small>{track.artists}</small></span>
  <span className="queue-track-duration">{Math.floor(track.duration / 60)}:{String(Math.floor(track.duration % 60)).padStart(2,'0')}</span>
 </button>
})
export default function QueueTrackList({ queue, currentIndex, onPlay }: { queue: PlaylistTrack[]; currentIndex: number; onPlay: (index: number, direction?: -1 | 1) => Promise<void> }) {
 const scroller = useRef<HTMLDivElement>(null), frame = useRef<number | null>(null), focusFrame = useRef<number | null>(null)
 const [range, setRange] = useState({ start:0,end:20 })
 const [focused, setFocused] = useState(-1)
 const virtual = queue.length > VIRTUAL_THRESHOLD
 const measure = useCallback(() => {
  const element = scroller.current
  if (!element || !virtual) return
  const start = Math.max(0, Math.floor(element.scrollTop / ROW_HEIGHT) - OVERSCAN)
  const end = Math.min(queue.length, Math.ceil((element.scrollTop + element.clientHeight) / ROW_HEIGHT) + OVERSCAN)
  setRange(old => old.start === start && old.end === end ? old : { start,end })
 }, [virtual,queue.length])
 const schedule = () => { if(frame.current !== null)return;frame.current=requestAnimationFrame(() => {frame.current=null;measure()}) }
 useLayoutEffect(() => {
  const element=scroller.current
  if(!element)return
  measure();const observer=new ResizeObserver(measure);observer.observe(element)
  return()=>{observer.disconnect();if(frame.current!==null)cancelAnimationFrame(frame.current);frame.current=null}
 },[measure])
 useLayoutEffect(() => {
  const element=scroller.current
  if(!element||!virtual)return
  const top=Math.max(0,currentIndex)*ROW_HEIGHT
  if(top<element.scrollTop||top+ROW_HEIGHT>element.scrollTop+element.clientHeight)element.scrollTop=Math.max(0,top-element.clientHeight/2)
  measure()
 },[queue,currentIndex,virtual,measure])
 useLayoutEffect(()=>()=>{if(focusFrame.current!==null)cancelAnimationFrame(focusFrame.current)},[])
 const navigate=(index:number)=>{
  const element=scroller.current
  if(!element)return
  setFocused(index);const top=index*ROW_HEIGHT
  if(top<element.scrollTop||top+ROW_HEIGHT>element.scrollTop+element.clientHeight)element.scrollTop=Math.max(0,top-element.clientHeight/2)
  measure();if(focusFrame.current!==null)cancelAnimationFrame(focusFrame.current)
  focusFrame.current=requestAnimationFrame(()=>{focusFrame.current=null;element.querySelector<HTMLButtonElement>('[data-queue-position="'+index+'"]')?.focus({preventScroll:true})})
 }
 const indices = virtual ? Array.from({length:Math.max(0,range.end-range.start)},(_,i)=>range.start+i) : queue.map((_,i)=>i)
 if(virtual&&focused>=0&&focused<queue.length&&!indices.includes(focused))indices.push(focused)
 return <div ref={scroller} className="queue-scroll" onScroll={schedule} data-virtualized={virtual || undefined}>
  {!queue.length ? <div className="queue-empty flex h-full flex-col items-center justify-center" role="status"><ListMusic size={28} strokeWidth={1.5} aria-hidden="true"/><p>暂无待播歌曲</p><small>从歌单或搜索结果选择一首歌。</small></div>
  : <div className="queue-track-list" style={virtual?{position:'relative',height:queue.length*ROW_HEIGHT}:undefined}>
   {indices.map(position=>queue[position]&&<QueueRow key={queue[position].id+'-'+position} track={queue[position]} position={position} currentIndex={currentIndex} total={queue.length} virtual={virtual} onPlay={onPlay} onFocus={setFocused} onNavigate={navigate}/>)}
  </div>}
 </div>
}
