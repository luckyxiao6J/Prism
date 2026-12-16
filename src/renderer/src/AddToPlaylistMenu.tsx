import { floatingGlassPanelClassName } from './glassPanel'
import { motion, useReducedMotion } from 'motion/react'
import { createPortal } from 'react-dom'
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Folder, LoaderCircle } from 'lucide-react'
import PlatformBadge from './PlatformBadge'
import { useLocalPlaylistStore } from './useLocalPlaylistStore'
import type { PlaylistLibrary } from '../../shared/auth'
export type PlaylistDestination = { source: 'local'; id: string; name: string } | { source: 'netease'; id: number; name: string }
export interface PlaylistMenuContext { cloudPlaylists?: PlaylistLibrary | null; cloudLoading?: boolean; cloudError?: string }
export default function AddToPlaylistMenu({anchor,onClose,onAdd,cloudPlaylists,cloudLoading,cloudError}:PlaylistMenuContext & {anchor:HTMLElement;onClose:()=>void;onAdd:(target:PlaylistDestination)=>Promise<void>}) {
 const playlists=useLocalPlaylistStore(state=>state.playlists)
 const panel=useRef<HTMLDivElement>(null),alive=useRef(true),locked=useRef(false)
 const [busy,setBusy]=useState(false),[position,setPosition]=useState<CSSProperties>({visibility:'hidden'})
 const reduced=!!useReducedMotion()
 useLayoutEffect(()=>{
  alive.current=true
  const place=()=>{const r=anchor.getBoundingClientRect(),height=panel.current!.offsetHeight,width=panel.current!.offsetWidth;setPosition({top:r.bottom+height+8<=innerHeight-8?r.bottom+8:Math.max(40,r.top-height-8),left:Math.max(8,Math.min(r.right-width,innerWidth-width-8))})}
  place()
  const outside=(event:PointerEvent)=>{if(!panel.current?.contains(event.target as Node)&&!anchor.contains(event.target as Node))onClose()}
  const dismiss=(event:Event)=>{if(!panel.current?.contains(event.target as Node))onClose()}
  document.addEventListener('pointerdown',outside);window.addEventListener('resize',dismiss);window.addEventListener('scroll',dismiss,true)
  return()=>{alive.current=false;document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',dismiss);window.removeEventListener('scroll',dismiss,true);if(anchor.isConnected)anchor.focus({preventScroll:true})}
 },[anchor,onClose,playlists.length,cloudPlaylists,cloudLoading,cloudError])
 useLayoutEffect(()=>{if(position.visibility!=='hidden'&&!locked.current)panel.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({preventScroll:true})},[position])
 async function add(target:PlaylistDestination){if(locked.current)return;locked.current=true;setBusy(true);try{await onAdd(target);if(alive.current)onClose()}catch{/* SearchPage reports a safe error through its toast. */}finally{locked.current=false;if(alive.current)setBusy(false)}}
 const cloud=cloudPlaylists?[...(cloudPlaylists.liked?[cloudPlaylists.liked]:[]),...cloudPlaylists.created]:[]
 return createPortal(<motion.div ref={panel} className={'add-playlist-menu '+floatingGlassPanelClassName} style={position} role="menu" aria-label="添加到歌单" aria-busy={busy} initial={reduced?false:{opacity:0,scale:.96,y:-6}} animate={{opacity:1,scale:1,y:0}} exit={{opacity:0,scale:.96,y:-4,transition:{duration:reduced?0:.12}}} transition={reduced?{duration:0}:{type:'spring',stiffness:300,damping:28}} onKeyDown={event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();onClose();return}
  if(event.key==='Tab'){onClose();return}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return
  event.preventDefault();const options=[...panel.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];if(!options.length)return;const i=options.indexOf(document.activeElement as HTMLButtonElement);options[event.key==='Home'?0:event.key==='End'?options.length-1:(i+(event.key==='ArrowUp'?-1:1)+options.length)%options.length]?.focus()
 }}><p className="add-playlist-heading">{busy?<><LoaderCircle size={12}/>正在添加…</>:'添加到歌单'}</p><div className="add-playlist-options">
 <p className="add-playlist-group">本地</p>{playlists.map(item=><button key={item.id} type="button" role="menuitem" disabled={busy} onClick={()=>void add({source:'local',id:item.id,name:item.name})}><Folder size={15} strokeWidth={1.5}/><span>{item.name}</span><small>{item.songs.length}</small></button>)}{!playlists.length&&<p className="add-playlist-hint">暂无本地歌单，可在左侧新建。</p>}
 <p className="add-playlist-group">网易云音乐</p>{cloud.map(item=><button key={item.id} type="button" role="menuitem" disabled={busy||cloudLoading} onClick={()=>void add({source:'netease',id:item.id,name:item.name})}><PlatformBadge source="netease" decorative/><span>{item.isLiked?'我喜欢的音乐':item.name}</span><small>{item.trackCount}</small></button>)}{cloudLoading&&<p className="add-playlist-hint" role="status">正在读取云端歌单…</p>}{cloudError&&<p className="add-playlist-hint" role="alert">{cloudError}</p>}{!cloudLoading&&!cloudError&&!cloud.length&&<p className="add-playlist-hint">{cloudPlaylists?'暂无云端歌单。':'连接网易云后显示云端歌单。'}</p>}
 </div></motion.div>,anchor.closest('dialog') || document.body)
}
