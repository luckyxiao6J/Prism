import test from 'node:test'
import assert from 'node:assert/strict'
import {genieBandMatrix,rectangularFlight,projectFlightPoint} from '../src/renderer/src/playerFlightGeometry.ts'
const bands=16,width=325,height=370
const origin={x:400,y:600,scale:44/width,scaleY:44/height}
const tilted=[{x:0,y:0},{x:290,y:28},{x:325,y:330},{x:12,y:370}]
function apply(m,x,y){const w=m[3]*x+m[7]*y+m[15];return{x:(m[0]*x+m[4]*y+m[12])/w,y:(m[1]*x+m[5]*y+m[13])/w}}
function near(actual,expected){assert.ok(Math.abs(actual.x-expected.x)<1e-7,JSON.stringify({actual,expected}));assert.ok(Math.abs(actual.y-expected.y)<1e-7,JSON.stringify({actual,expected}))}
test('closing starts on the real tilted quadrilateral, rather than its outer rectangle',()=>{
 for(let i=0;i<bands;i++){
  const m=genieBandMatrix(1,i,bands,width,height,origin,tilted),h=height/bands+.25
  near(apply(m,0,0),projectFlightPoint(tilted,0,i/bands))
  near(apply(m,width,0),projectFlightPoint(tilted,1,i/bands))
  near(apply(m,width,h),projectFlightPoint(tilted,1,i/bands+h/height))
  near(apply(m,0,h),projectFlightPoint(tilted,0,i/bands+h/height))
 }
})
test('the dock endpoint stays square even when the projected cover bounds are rectangular',()=>{
 near(apply(genieBandMatrix(0,0,bands,width,height,origin,tilted),0,0),{x:400,y:600})
 near(apply(genieBandMatrix(0,0,bands,width,height,origin,tilted),width,0),{x:444,y:600})
 near(apply(genieBandMatrix(0,15,bands,width,height,origin,tilted),width,height/bands),{x:444,y:644})
})
test('the unchanged flat trajectory has finite, continuous bands when reversed rapidly',()=>{
 for(const surface of [tilted,rectangularFlight(width,height)])for(const q of [0,.01,.1,.25,.5,.75,.9,.99,1,.75,.35,0])for(let i=0;i<bands;i++){
  const m=genieBandMatrix(q,i,bands,width,height,origin,surface)
  assert.ok(m.every(Number.isFinite))
  const bottom=apply(m,width,height/bands)
  // The quarter-pixel overlap slightly extends each band beyond its nominal
  // row. Its projective approximation stays inside that quarter-pixel overlap.
  if(i<bands-1){const next=apply(genieBandMatrix(q,i+1,bands,width,height,origin,surface),width,0);assert.ok(Math.hypot(bottom.x-next.x,bottom.y-next.y)<.25)}
 }
})
