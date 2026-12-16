// Three consecutive 60-frame windows above ~40fps trigger a session-only fallback.
export function shouldUseStaticAtmosphere(intervals:number[]):boolean{
 if(intervals.length<60)return false
 const ordered=[...intervals].sort((a,b)=>a-b)
 const p95=ordered[Math.min(ordered.length-1,Math.floor(ordered.length*.95))]
 return p95>25 || ordered[ordered.length-1]>120
}
