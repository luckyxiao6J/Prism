import { useLayoutEffect, useRef } from 'react'
﻿import { motion, useTransform, type MotionValue } from 'motion/react'
export interface GenieOrigin { x:number; y:number; scale:number }
// Twenty-four projective strips retain the row curve with fewer composited layers.
const bands=24
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
// One continuous sheet: the top opens first and the lower edge remains tethered
// to the dock. Reverse the same progress value to minimize along the same path.
export function genieRow(q:number,v:number,width:number,height:number,origin:GenieOrigin){
  q=clamp(q)
  const bend=Math.sin(Math.PI*q)
  const travel=clamp(q+.32*bend*(1-2*v))
  const spread=clamp(q+.70*bend*(1-2*v))
  const center=(origin.x+width*origin.scale/2)*(1-travel)+width/2*travel
  const rowWidth=width*(origin.scale+(1-origin.scale)*spread)
  const y=(origin.y+v*height*origin.scale)*(1-travel)+v*height*travel
  return {left:center-rowWidth/2,right:center+rowWidth/2,y}
}
// Keep one progress subscriber for the entire sheet. Updating refs avoids twenty-four
// Motion components and twenty-four independent derived-value subscriptions at mount.
function bandTransform(q:number,index:number,width:number,height:number,origin:GenieOrigin){
  const bandHeight=height/bands+.25
  const top=genieRow(q,index/bands,width,height,origin)
  const bottom=genieRow(q,index/bands+bandHeight/height,width,height,origin)
  const topWidth=top.right-top.left,bottomWidth=bottom.right-bottom.left
  const k=topWidth/Math.max(.001,bottomWidth)
  return `matrix3d(${topWidth/width},0,0,0,${(bottom.left*k-top.left)/bandHeight},${(bottom.y*k-top.y)/bandHeight},0,${(k-1)/bandHeight},0,0,1,0,${top.left},${top.y},0,1)`
}
export default function GenieCover({progress,width,height,left,top,origin,cover}:{progress:MotionValue<number>;width:number;height:number;left:number;top:number;origin:GenieOrigin;cover:string}){
  const nodes=useRef<(HTMLDivElement|null)[]>([])
  useLayoutEffect(()=>{
    const draw=(q:number)=>{
      for(let index=0;index<bands;index++){
        const node=nodes.current[index]
        if(node)node.style.transform=bandTransform(q,index,width,height,origin)
      }
    }
    draw(progress.get())
    return progress.on('change',draw)
  },[progress,width,height,origin])
  const opacity=useTransform(progress,[0,.94,1],[1,1,0])
  return <motion.div className="genie-flight" style={{opacity,position:'fixed',left,top,right:'auto',bottom:'auto',width,height,zIndex:300}} aria-hidden="true">
    {Array.from({length:bands},(_,index)=><div key={index} ref={node=>{nodes.current[index]=node}} className="genie-band" style={{width,height:height/bands+.25,transform:bandTransform(progress.get(),index,width,height,origin),transformOrigin:'0 0'}}>
      <img src={cover} alt="" referrerPolicy="no-referrer" draggable={false} decoding="async" style={{width,height,top:-index*height/bands}}/>
    </div>)}
  </motion.div>
}
