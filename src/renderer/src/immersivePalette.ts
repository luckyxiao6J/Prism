export interface ImmersivePalette {
  base: string; primary: string; secondary: string; accent: string
  colors: [string, string, string]; kind: 'color' | 'monochrome'
}
const clamp = (value:number,min:number,max:number) => Math.max(min,Math.min(max,value))
function hsl(r:number,g:number,b:number): [number,number,number] {
  r/=255;g/=255;b/=255
  const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2
  if(!d)return [0,0,l]
  const h=hi===r?((g-b)/d+6)%6:hi===g?(b-r)/d+2:(r-g)/d+4
  return [h*60,d/(1-Math.abs(2*l-1)),l]
}
const hueDistance=(a:number,b:number)=>Math.min(Math.abs(a-b),360-Math.abs(a-b))
const css=(h:number,s:number,l:number,alpha=1)=>'hsl('+Math.round(h)+' '+Math.round(s*100)+'% '+Math.round(l*100)+'% / '+alpha+')'
export const fallbackImmersivePalette: ImmersivePalette = {
  base:css(220,.28,.085),primary:css(218,.3,.18,.65),secondary:css(242,.21,.15,.48),accent:css(203,.22,.18,.28),
  colors:[css(218,.3,.18),css(242,.21,.15),css(203,.22,.18)],kind:'monochrome'
}
// Cluster by hue, preserving identifiable accents rather than mixing the whole
// cover into an average. Population prevents isolated bright pixels winning.
export function extractImmersivePalette(pixels: ArrayLike<number>): ImmersivePalette {
  const buckets=new Map<number,{r:number;g:number;b:number;count:number;saturation:number}>()
  let chromatic=0
  for(let i=0;i+3<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b)
    if(pixels[i+3]<160||hi<30||lo>235)continue
    const [h,s,l]=hsl(r,g,b)
    if(s<.1||l<.055||l>.94)continue
    const key=Math.floor(h/24)*4+Math.min(3,Math.floor(s*4))
    const old=buckets.get(key)||{r:0,g:0,b:0,count:0,saturation:0}
    old.r+=r;old.g+=g;old.b+=b;old.count++;old.saturation+=s;buckets.set(key,old);chromatic++
  }
  if(chromatic<Math.max(2,pixels.length/4*.025))return fallbackImmersivePalette
  const ranked=[...buckets.values()].map(bucket=>({
    ...bucket,hsl:hsl(bucket.r/bucket.count,bucket.g/bucket.count,bucket.b/bucket.count),
    score:bucket.count*(.55+bucket.saturation/bucket.count*.45)
  })).sort((a,b)=>b.score-a.score)
  const first=ranked[0],chosen=[first]
  for(let i=0;i<2;i++){
    const candidates=ranked.filter(candidate=>candidate.count>=chromatic*.035&&chosen.every(old=>hueDistance(old.hsl[0],candidate.hsl[0])>=28))
    candidates.sort((a,b)=>{
      const weight=(v:typeof a)=>Math.sqrt(v.count)*Math.min(...chosen.map(old=>hueDistance(old.hsl[0],v.hsl[0])))
      return weight(b)-weight(a)
    })
    if(candidates[0])chosen.push(candidates[0])
  }
  const second=chosen[1]||first,third=chosen[2]||second
  const tone=(item:typeof first,light:number,alpha=1)=>css(item.hsl[0],clamp(item.hsl[1]*.7,.28,.58),light,alpha)
  return {
    base:css(first.hsl[0],clamp(first.hsl[1]*.5,.25,.48),.10),
    primary:tone(first,.23,.84),secondary:tone(second,.21,.68),accent:tone(third,.23,.32),
    colors:[tone(first,.23),tone(second,.21),tone(third,.23)],kind:'color'
  }
}
