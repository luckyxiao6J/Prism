import {genieBandMatrix,rectangularFlight} from '../src/renderer/src/playerFlightGeometry.ts'
const width=325,height=370,bands=16,origin={x:400,y:600,scale:44/width,scaleY:44/height}
const tilted=[{x:0,y:0},{x:290,y:28},{x:325,y:330},{x:12,y:370}]
const apply=(m,x,y)=>{const w=m[3]*x+m[7]*y+m[15];return{x:(m[0]*x+m[4]*y+m[12])/w,y:(m[1]*x+m[5]*y+m[13])/w}}
const out=[]
for(const surface of [tilted,rectangularFlight(width,height)])for(const q of [0,.01,.1,.25,.5,.75,.9,.99,1])for(let i=0;i<15;i++){
 const a=apply(genieBandMatrix(q,i,bands,width,height,origin,surface),width,height/bands),b=apply(genieBandMatrix(q,i+1,bands,width,height,origin,surface),width,0)
 out.push({q,i,delta:Math.hypot(a.x-b.x,a.y-b.y),a,b})
}
console.log(out.sort((a,b)=>b.delta-a.delta).slice(0,5))
