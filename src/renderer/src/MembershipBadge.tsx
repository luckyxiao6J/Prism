import { useEffect, useState } from 'react'
import type { MembershipInfo } from '../../shared/auth'
import type { MusicSource } from '../../shared/search'
import { platformNames } from '../../shared/recommendations'
export default function MembershipBadge({membership,platform='netease'}:{membership?:MembershipInfo;platform?:MusicSource}){
 const [,tick]=useState(0)
 const expiresAt=membership?.expiresAt,fallback=membership?.fallbackVipExpiresAt
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined
  const arm=()=>{
   const now=Date.now(),next=[expiresAt,fallback].filter((value):value is number=>typeof value==='number'&&value>now).sort((a,b)=>a-b)[0]
   if(next)timer=setTimeout(()=>{tick(value=>value+1);arm()},Math.min(next-now,2147483647))
  }
  arm();return()=>clearTimeout(timer)
 },[expiresAt,fallback])
 if(!membership||membership.kind==='none')return null
 const expired=!!expiresAt&&expiresAt<=Date.now()
 const kind=expired&&membership.kind==='svip'&&fallback&&fallback>Date.now()?'vip':expired?'none':membership.kind
 if(kind==='none')return null
 return <div className="relative inline-flex items-center justify-center select-none mt-1" data-tier={kind} aria-label={platformNames[platform]+' '+(kind==='svip'?'SVIP':'VIP')}><span className="text-[10px] font-extrabold italic tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#B8860B] via-[#FCEABB] to-[#B8860B] bg-[length:200%_100%] animate-shimmer-text" style={{ WebkitTextStroke: '0.5px rgba(232, 199, 130, 0.3)' }}>{kind==='svip'?'SVIP':'VIP'}</span></div>
}
