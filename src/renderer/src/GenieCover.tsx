import { useLayoutEffect, useRef } from 'react'
import { motion, useTransform, type MotionValue } from 'motion/react'
import { genieBandTransform, type GenieOrigin, type FlightQuad } from './playerFlightGeometry'
const bands=16
export default function GenieCover({progress,width,height,left,top,origin,cover,surface,closing=false}:{progress:MotionValue<number>;width:number;height:number;left:number;top:number;origin:GenieOrigin;cover:string;surface?:FlightQuad;closing?:boolean}){
  const nodes=useRef<(HTMLDivElement|null)[]>([])
  useLayoutEffect(()=>{
    const draw=(q:number)=>{
      for(let index=0;index<bands;index++){
        const node=nodes.current[index]
        if(node)node.style.transform=genieBandTransform(q,index,bands,width,height,origin,surface)
      }
    }
    draw(progress.get())
    return progress.on('change',draw)
  },[progress,width,height,origin,surface])
  const opacity=useTransform(progress,[0,.94,1],[1,1,0])
  return <motion.div className="genie-flight" style={{opacity:closing?1:opacity,position:'fixed',left,top,right:'auto',bottom:'auto',width,height,zIndex:300}} aria-hidden="true">
    {Array.from({length:bands},(_,index)=><div key={index} ref={node=>{nodes.current[index]=node}} className="genie-band" style={{width,height:height/bands+.25,transform:genieBandTransform(progress.get(),index,bands,width,height,origin,surface),transformOrigin:'0 0'}}>
      <img src={cover} alt="" referrerPolicy="no-referrer" draggable={false} decoding="async" style={{width,height,top:-index*height/bands,objectFit:'fill'}}/>
    </div>)}
  </motion.div>
}
