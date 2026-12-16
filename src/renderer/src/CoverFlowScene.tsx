import { playerSpring } from './playerMotion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform, useSpring, useIsPresent } from 'motion/react'
import type { MotionValue } from 'motion/react'
import type { PlaylistTrack } from '../../shared/auth'
import { Music2 } from 'lucide-react'
import { usePlayerStore } from './usePlayerStore'
import { projectCoverRelease } from './coverFlowPhysics'

// Estimated from the supplied video, not recovered iPod implementation values.
const FLOW = { angle: 60, depth: 150, stiffness: 150, damping: 20, mass: 0.7 }
interface Slot { logical: number; song: PlaylistTrack }
interface Scene { center: number; slots: Slot[] }
const modulo = (value: number, length: number) => ((value % length) + length) % length
function windowSlots(queue: PlaylistTrack[], center: number): Slot[] {
  if (!queue.length) return []
  return [-3,-2,-1,0,1,2,3].map(offset => ({ logical:center+offset, song:queue[modulo(center+offset,queue.length)] }))
}

function Record({ sharedCover, slot, center, position, drag, expanded, reduced, canSkip, onToggle, onSkip, blocked, tiltLimit }: {
  sharedCover:boolean; slot:Slot; center:number; position:MotionValue<number>; drag:MotionValue<number>;
  expanded:boolean; reduced:boolean; canSkip:boolean; tiltLimit:number; onToggle:()=>void;
  onSkip:(direction:-1|1)=>void; blocked:()=>boolean
}) {
  const present = useIsPresent()
  const pointerX = useMotionValue(0)
  const pointerY = useMotionValue(0)
  const tiltY = useTransform(pointerX, value=>value*tiltLimit)
  const tiltX = useTransform(pointerY, value=>-value*tiltLimit)
  const springX = useSpring(tiltX, {stiffness:300,damping:26})
  const springY = useSpring(tiltY, {stiffness:300,damping:26})
  const boundedX = useTransform(springX, value=>Math.max(-tiltLimit,Math.min(tiltLimit,value)))
  const boundedY = useTransform(springY, value=>Math.max(-tiltLimit,Math.min(tiltLimit,value)))
  const shineX = useTransform(springY, [-8,8], [24,-24])
  const shineY = useTransform(springX, [-8,8], [-24,24])
  const tiltFrame = useRef<number | null>(null)
  const tiltPointer = useRef({ x: 0, y: 0 })
  const hitTarget = useRef<HTMLButtonElement>(null)
  const tiltBounds = useRef<DOMRect | null>(null)
  const resetTilt = () => {
    if (tiltFrame.current !== null) cancelAnimationFrame(tiltFrame.current)
    tiltFrame.current = null; pointerX.set(0); pointerY.set(0)
  }
  useLayoutEffect(() => () => { if (tiltFrame.current !== null) cancelAnimationFrame(tiltFrame.current) }, [])
  const scheduleTilt = (x: number, y: number) => {
    tiltPointer.current = { x, y }
    if (tiltFrame.current !== null) return
    tiltFrame.current = requestAnimationFrame(() => {
      tiltFrame.current = null
      const rect = tiltBounds.current
      if (!rect || !rect.width || !rect.height) return
      // Read stable hit geometry once per frame; never store coordinates in React.
      pointerX.set(Math.max(-1, Math.min(1, (tiltPointer.current.x - rect.left - rect.width / 2) / (rect.width / 2))))
      pointerY.set(Math.max(-1, Math.min(1, (tiltPointer.current.y - rect.top - rect.height / 2) / (rect.height / 2))))
    })
  }
  useLayoutEffect(()=>{
    const element=hitTarget.current
    if(!element||!expanded||!present||slot.logical!==center||reduced||!tiltLimit)return
    // Read on entry/resize, never after lyric ink has invalidated the next frame.
    const measure=()=>{tiltBounds.current=element.getBoundingClientRect()}
    const enter=(event:PointerEvent)=>{measure();scheduleTilt(event.clientX,event.clientY)}
    const move=(event:PointerEvent)=>scheduleTilt(event.clientX,event.clientY)
    measure()
    const observer=new ResizeObserver(measure);observer.observe(element)
    element.addEventListener('pointerenter',enter)
    element.addEventListener('pointermove',move,{passive:true})
    element.addEventListener('pointerleave',resetTilt)
    return()=>{observer.disconnect();element.removeEventListener('pointerenter',enter);element.removeEventListener('pointermove',move);element.removeEventListener('pointerleave',resetTilt);tiltBounds.current=null;resetTilt()}
  },[expanded,present,slot.logical,center,reduced,tiltLimit])
  useEffect(()=>{if(!expanded||reduced||!present||slot.logical!==center)resetTilt()},[expanded,reduced,present,slot.logical,center])
  const relative = useTransform(() => slot.logical-position.get()+drag.get())
  const x = useTransform(relative, value => {
    const distance=Math.abs(value)
    return `${Math.sign(value)*(distance<=1 ? distance*78 : 78+(distance-1)*24)}%`
  })
  const z = useTransform(relative, value => reduced ? 0 : -Math.min(Math.abs(value),1)*FLOW.depth-Math.max(0,Math.abs(value)-1)*30)
  const rotateY = useTransform(relative, value => reduced ? 0 : -Math.max(-1,Math.min(1,value))*FLOW.angle)
  const scale = useTransform(relative, value => reduced ? 1 : 1-Math.min(1,Math.abs(value))*.2)
  const opacity = useTransform(relative, value => Math.max(0,1-Math.max(0,Math.abs(value)-1)*.38))
  const dim = useTransform(relative, value => Math.min(1,Math.abs(value))*.6)
  const current=slot.logical===center
  const side=slot.logical<center?-1:1
  const hidden=!current&&(expanded||reduced||!canSkip)
  return <motion.div className={`flow-record ${current?'cover-flow-object':'flow-side'}`}
    data-logical={slot.logical} data-song-id={slot.song.id} style={{x,z,rotateY,scale,opacity:current?1:opacity,pointerEvents:hidden?"none":"auto"}}>
    <motion.div className="flow-visibility" initial={false} animate={{opacity:hidden?0:1, x:hidden?(side===-1?"78%":"-78%"):0, scale:hidden?.5:1}}
      transition={reduced?{duration:0}:playerSpring} inert={hidden} aria-hidden={hidden}>
      <button ref={hitTarget} type="button" className="cover-hit-target"
        onBlur={resetTilt}
        data-side={current?undefined:side} tabIndex={hidden?-1:0}
        aria-label={current?(expanded?'点击封面隐藏歌词':'点击封面显示歌词，也可左右拖拽切歌'):(side===-1?'播放上一首封面':'播放下一首封面')}
        aria-expanded={current?expanded:undefined} aria-controls={current?'now-playing-lyrics':undefined}
        onClick={()=>{
          if(current&&expanded){onToggle();return}
          if(blocked())return
          if(current)onToggle();else onSkip(side)
        }}>
        <motion.div className="cover-tilt-group" style={{rotateX:boundedX,rotateY:boundedY,transformStyle:'preserve-3d'}}>
        {current&&[[0,0],[100,0],[100,100],[0,100]].map(([left,top],i)=><span key={i} data-cover-corner={i} aria-hidden="true" style={{position:'absolute',left:left+'%',top:top+'%',width:0,height:0,pointerEvents:'none'}}/>)}
        <div className={`now-playing-artwork ${current?'cover-flow-card':'cover-flow-neighbor'}`}>
          {slot.song.cover?<motion.img layoutId={current&&sharedCover?"player-cover":undefined} layoutDependency={slot.song.cover} transition={reduced?{duration:0}:playerSpring} style={{borderRadius:24}} src={slot.song.cover} alt={current?`${slot.song.name}的专辑封面`:''} referrerPolicy="no-referrer" draggable={false} decoding="async"/>:<Music2 size={48}/>}
          <motion.span className="flow-dim" style={{opacity:dim}} aria-hidden="true"/>
          {current&&<span className="cover-tilt-light" aria-hidden="true"><motion.span style={{x:shineX,y:shineY,opacity:expanded&&!reduced?.09:0}}/></span>}
        </div>
      <div className="cover-flow-reflection" aria-hidden="true">
        {slot.song.cover&&<img src={slot.song.cover} alt="" referrerPolicy="no-referrer" draggable={false}/>}
      </div>
        </motion.div>
      </button>
    </motion.div>
  </motion.div>
}

export default function CoverFlowScene({sharedCover=true,expanded,onToggle,onPreview,tiltLimit=8}:{sharedCover?:boolean;tiltLimit?:number;expanded:boolean;onToggle:()=>void;onPreview?:(song:PlaylistTrack|null)=>void}) {
  const queue=usePlayerStore(s=>s.playQueue)
  const index=usePlayerStore(s=>s.currentIndex)
  const sequence=usePlayerStore(s=>s.playbackSequence)
  const direction=usePlayerStore(s=>s.transitionDirection)
  const mode=usePlayerStore(s=>s.playMode)
  const reduced=!!useReducedMotion()
  const [scene,setScene]=useState<Scene>(()=>({center:Math.max(0,index),slots:windowSlots(queue,Math.max(0,index))}))
  const position=useMotionValue(Math.max(0,index))
  const drag=useMotionValue(0)
  const controls=useRef<ReturnType<typeof animate>|null>(null)
  const previous=useRef({queue,index,center:Math.max(0,index)})
  const stage=useRef<HTMLDivElement>(null)
  const dragWidth=useRef(300)
  const blockClick=useRef(0)
  const gesture=useRef(false)
  const pointer=useRef<{id:number;startX:number;lastX:number;lastTime:number;velocity:number;logical:number;moved:boolean}|null>(null)
  const ownCommit=useRef<{index:number;logical:number}|null>(null)
  const pending=useRef(0)
  const firstLayout=useRef(true)
  const sceneRef=useRef(scene)
  sceneRef.current=scene
  const motionSpring={type:'spring' as const,stiffness:FLOW.stiffness,damping:FLOW.damping,mass:FLOW.mass}

  useLayoutEffect(()=>{
    // Initial state already contains this queue and position. Do not rebuild all
    // seven records in a second synchronous mount commit before the first paint.
    if(firstLayout.current){firstLayout.current=false;return}
    const old=previous.current
    if(old.queue===queue&&ownCommit.current?.index===index){
      previous.current={queue,index,center:ownCommit.current.logical}
      ownCommit.current=null
      return
    }
    controls.current?.stop();pending.current++;pointer.current=null;gesture.current=false;blockClick.current=0;onPreview?.(null)
    let target=Math.max(0,index)
    const sameQueue=old.queue===queue
    if(sameQueue&&old.index===index)target=old.center
    if(sameQueue&&queue.length&&old.index!==index&&mode!=='shuffle') {
      target=old.center+(modulo(old.index+direction,queue.length)===index?direction:index-old.index)
    }
    const next=windowSlots(queue,target)
    const retained=sameQueue?scene.slots.filter(slot=>Math.abs(slot.logical-target)<=3&&!next.some(item=>item.logical===slot.logical)):[]
    // State changes only at a track boundary, never during pointer movement.
    setScene({center:target,slots:[...retained,...next]})
    previous.current={queue,index,center:target}
    if(!sameQueue||reduced||mode==='shuffle') {position.set(target);drag.set(0)}
    else {
      position.set(position.get()-drag.get());drag.set(0)
      controls.current=animate(position,target,motionSpring)
    }
    return ()=>{controls.current?.stop()}
    // A URL response does not restart the scene animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[queue,index,sequence,reduced])

  useLayoutEffect(()=>()=>{pending.current++;controls.current?.stop()},[])
  useEffect(()=>{
    const abort=()=>{
      if(!pointer.current)return
      const id=pointer.current.id
      pointer.current=null;gesture.current=false;blockClick.current=0;pending.current++
      controls.current?.stop();drag.set(0);position.set(previous.current.center);onPreview?.(null)
      const track=stage.current?.querySelector('.flow-track') as HTMLElement|null
      if(track?.hasPointerCapture(id))track.releasePointerCapture(id)
    }
    window.addEventListener('blur',abort)
    return()=>window.removeEventListener('blur',abort)
  },[onPreview,drag,position])

  useLayoutEffect(()=>{
    if(expanded){
      gesture.current=false;pointer.current=null;blockClick.current=0;pending.current++;controls.current?.stop()
      position.set(position.get()-drag.get());drag.set(0)
      if(reduced)position.set(previous.current.center)
      else controls.current=animate(position,previous.current.center,motionSpring)
    }
  },[expanded,drag,position,reduced])

  function skip(side:-1|1){
    settle(Math.round(position.get()-drag.get())+side,0)
  }
  function settle(target:number,velocity:number){
    controls.current?.stop()
    const ticket=++pending.current
    const actual=position.get()-drag.get()
    position.set(actual);drag.set(0)
    const next=windowSlots(queue,target)
    const retained=sceneRef.current.slots.filter(slot=>Math.abs(slot.logical-target)<=7&&!next.some(item=>item.logical===slot.logical))
    setScene({center:target,slots:[...retained,...next]})
    onPreview?.(queue[modulo(target,queue.length)]||null)
    const commit=()=>{
      if(ticket!==pending.current)return
      const targetIndex=modulo(target,queue.length)
      const state=usePlayerStore.getState()
      if(state.playQueue!==queue)return
      if(targetIndex===state.currentIndex){previous.current={queue,index:targetIndex,center:target};onPreview?.(null);return}
      ownCommit.current={index:targetIndex,logical:target}
      void state.playAtIndex(targetIndex,target>=previous.current.center?1:-1)
      onPreview?.(null)
    }
    if(reduced){position.set(target);commit()}
    else controls.current=animate(position,target,{...motionSpring,velocity,restDelta:.001,restSpeed:.02,onComplete:commit})
  }
  function down(event:ReactPointerEvent<HTMLDivElement>){
    if(expanded||queue.length<2||event.button!==0||pointer.current)return
    const record=(event.target as HTMLElement).closest<HTMLElement>('[data-logical]')
    if(!record)return
    controls.current?.stop();pending.current++
    position.set(position.get()-drag.get());drag.set(0)
    dragWidth.current=Math.max(1,(stage.current?.getBoundingClientRect().width||300)*.78)
    pointer.current={id:event.pointerId,startX:event.clientX,lastX:event.clientX,lastTime:event.timeStamp,velocity:0,logical:Number(record?.dataset.logical??scene.center),moved:false}
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function move(event:PointerEvent){
    const p=pointer.current;if(!p||p.id!==event.pointerId)return
    const delta=event.clientX-p.startX
    if(!p.moved&&Math.abs(delta)<4)return
    p.moved=true;gesture.current=true;blockClick.current=Infinity
    const dt=event.timeStamp-p.lastTime
    if(dt>0)p.velocity=p.velocity*.25+(event.clientX-p.lastX)/dt*1000*.75
    p.lastX=event.clientX;p.lastTime=event.timeStamp
    drag.set(Math.max(-3,Math.min(3,delta/dragWidth.current)))
  }
  useLayoutEffect(()=>{
    const track=stage.current?.querySelector('.flow-track')
    if(!track)return
    // Pointer positions stay outside React's synthetic hover dispatch. Gesture
    // thresholds, velocity estimation and release physics are unchanged.
    const listener=(event:Event)=>move(event as PointerEvent)
    track.addEventListener('pointermove',listener,{passive:true})
    return()=>track.removeEventListener('pointermove',listener)
  },[drag])
  function up(event:ReactPointerEvent<HTMLDivElement>){
    const p=pointer.current;if(!p||p.id!==event.pointerId)return
    pointer.current=null;gesture.current=false;blockClick.current=performance.now()+350
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId)
    if(!p.moved){
      if(p.logical===sceneRef.current.center)onToggle()
      else settle(p.logical,0)
      return
    }
    const velocity=event.timeStamp-p.lastTime>100?0:p.velocity
    const target=projectCoverRelease(position.get(),drag.get(),velocity,dragWidth.current,reduced)
    settle(target,-velocity/dragWidth.current)
  }
  function cancel(){
    if(!pointer.current)return
    pointer.current=null;gesture.current=false;blockClick.current=performance.now()+200
    pending.current++;controls.current?.stop()
    position.set(position.get()-drag.get());drag.set(0)
    if(reduced)position.set(previous.current.center)
    else controls.current=animate(position,previous.current.center,motionSpring)
    onPreview?.(null)
  }
  return <div ref={stage} className={`cover-flow flow-scene ${expanded?'cover-flow-expanded':''}`}
    onDragStart={event=>event.preventDefault()}>
    <div className="flow-track" onPointerDown={down} onPointerUp={up}
      onPointerCancel={cancel} onLostPointerCapture={cancel}>
      {scene.slots.map(slot=><Record tiltLimit={tiltLimit} sharedCover={sharedCover} key={slot.logical} slot={slot} center={scene.center}
        position={position} drag={drag} expanded={expanded} reduced={reduced}
        canSkip={queue.length>1} onToggle={onToggle} onSkip={skip}
        blocked={()=>performance.now()<blockClick.current}/>)}
    </div>
  </div>
}
