import { useEffect, useState } from 'react'
import { extractImmersivePalette, fallbackImmersivePalette } from './immersivePalette'
import type { ImmersivePalette } from './immersivePalette'
const cache=new Map<string,ImmersivePalette>()
const pending=new Map<string,Promise<ImmersivePalette>>()
function sample(cover:string):Promise<ImmersivePalette>{
  if(cache.has(cover))return Promise.resolve(cache.get(cover)!)
  if(pending.has(cover))return pending.get(cover)!
  const task=new Promise<ImmersivePalette>((resolve,reject)=>{
    const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';image.decoding='async'
    const timer=setTimeout(()=>{image.onload=image.onerror=null;reject(new Error('palette timeout'))},12000)
    image.onerror=()=>{clearTimeout(timer);reject(new Error('palette image unavailable'))}
    image.onload=()=>{
      clearTimeout(timer)
      requestIdleCallback(()=>{
        try{
          const canvas=document.createElement('canvas');canvas.width=canvas.height=48
          const context=canvas.getContext('2d',{willReadFrequently:true})!
          context.drawImage(image,0,0,48,48)
          const palette=extractImmersivePalette(context.getImageData(0,0,48,48).data)
          if(cache.size>=96)cache.delete(cache.keys().next().value!)
          cache.set(cover,palette);resolve(palette)
        }catch(error){reject(error)}
      },{timeout:900})
    }
    const url=new URL(cover,location.href)
    if(/(^|\.)music\.126\.net$/.test(url.hostname))url.searchParams.set('param','96y96')
    image.src=url.href
  }).finally(()=>pending.delete(cover))
  pending.set(cover,task);return task
}
export function useImmersivePalette(cover:string){
  const [state,setState]=useState(()=>({palette:cache.get(cover)||fallbackImmersivePalette,status:cache.has(cover)?'cached':'pending'}))
  useEffect(()=>{
    let alive=true
    if(!cover){setState({palette:fallbackImmersivePalette,status:'fallback'});return}
    if(cache.has(cover)){setState({palette:cache.get(cover)!,status:'cached'});return}
    // Preserve the last successful palette while the next cover is loading.
    setState(old=>({...old,status:'pending'}))
    void sample(cover).then(palette=>{if(alive)setState({palette,status:'sampled'})}).catch(()=>{if(alive)setState({palette:fallbackImmersivePalette,status:'fallback'})})
    return()=>{alive=false}
  },[cover])
  return state
}
