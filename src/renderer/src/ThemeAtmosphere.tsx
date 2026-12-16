import { memo } from 'react'
import type { CSSProperties } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useCoverTheme } from './useCoverTheme'
import { coverThemeVariables } from './coverTheme'
import { useReducedMotionPreference } from './useReducedMotionPreference'
import { useEffect, useState } from 'react'
import { usePlaybackSettings } from './usePlaybackSettings'
import { shouldUseStaticAtmosphere } from './backgroundPerformance'
export default memo(function ThemeAtmosphere({ obscured = false }: { obscured?: boolean }){
 const {mode,colors,cover,reason,status}=useCoverTheme(),reduced=useReducedMotionPreference()
 const smart = usePlaybackSettings(state=>state.smartTransition)
 const [hidden,setHidden]=useState(()=>document.visibilityState==='hidden')
 const [performanceFallback,setPerformanceFallback]=useState(false)
 useEffect(()=>{
  const update=()=>setHidden(document.visibilityState==='hidden')
  document.addEventListener('visibilitychange',update)
  return()=>document.removeEventListener('visibilitychange',update)
 },[])
 useEffect(()=>{
  if(mode!=='nebula'||reduced||hidden||obscured||performanceFallback)return
  let frame=0,previous=0,intervals:number[]=[],slowWindows=0,cancelled=false
  const sample=(time:number)=>{
   if(cancelled)return
   if(document.visibilityState==='hidden'){frame=requestAnimationFrame(sample);return}
   if(previous){intervals.push(time-previous)}
   previous=time
   if(intervals.length>=60){
    if(shouldUseStaticAtmosphere(intervals))slowWindows++
    else slowWindows=0
    intervals=[]
    if(slowWindows>=3){setPerformanceFallback(true);return}
   }
   frame=requestAnimationFrame(sample)
  }
  frame=requestAnimationFrame(sample)
  return()=>{cancelled=true;cancelAnimationFrame(frame)}
 },[mode,reduced,hidden,obscured,performanceFallback])
 const moving=mode==='nebula'&&!hidden&&!reduced&&!obscured&&!performanceFallback
 return <div className="theme-atmosphere" data-hidden={hidden} data-reduced-motion={reduced} data-performance-fallback={performanceFallback} data-mode={mode} data-cover={cover} data-reason={reason} data-status={status} aria-hidden="true">
  <AnimatePresence initial={false}><motion.div className="theme-atmosphere-palette" data-mode={mode} key={mode+colors.bg+colors.glow+colors.secondary} style={coverThemeVariables(colors) as CSSProperties} initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reduced?0:mode==='nebula'?(smart?2.9:1.65):1.1,ease:'easeInOut'}}>
   <div className="theme-environment"/>
   {moving&&<div className="theme-clouds"><i className="theme-cloud theme-cloud-one"/><i className="theme-cloud theme-cloud-two"/></div>}
  </motion.div></AnimatePresence>
  <div className="theme-grain"/><div className="theme-vignette"/>
 </div>
})
