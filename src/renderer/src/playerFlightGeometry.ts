export interface FlightPoint { x:number; y:number }
export type FlightQuad = [FlightPoint,FlightPoint,FlightPoint,FlightPoint]
export interface GenieOrigin { x:number; y:number; scale:number; scaleY?:number }
const clamp=(value:number)=>Math.max(0,Math.min(1,value))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

function homography(quad:FlightQuad){
  const [p0,p1,p2,p3]=quad
  const dx1=p1.x-p2.x,dx2=p3.x-p2.x,dx3=p0.x-p1.x+p2.x-p3.x
  const dy1=p1.y-p2.y,dy2=p3.y-p2.y,dy3=p0.y-p1.y+p2.y-p3.y
  const den=dx1*dy2-dx2*dy1
  const g=Math.abs(den)>1e-8?(dx3*dy2-dx2*dy3)/den:0
  const h=Math.abs(den)>1e-8?(dx1*dy3-dx3*dy1)/den:0
  return {a:p1.x-p0.x+g*p1.x,b:p3.x-p0.x+h*p3.x,c:p0.x,d:p1.y-p0.y+g*p1.y,e:p3.y-p0.y+h*p3.y,f:p0.y,g,h}
}
export function projectFlightPoint(quad:FlightQuad,u:number,v:number):FlightPoint{
  const m=homography(quad),w=m.g*u+m.h*v+1
  return {x:(m.a*u+m.b*v+m.c)/w,y:(m.d*u+m.e*v+m.f)/w}
}
export function rectangularFlight(width:number,height:number):FlightQuad{
  return [{x:0,y:0},{x:width,y:0},{x:width,y:height},{x:0,y:height}]
}
function row(q:number,v:number,width:number,height:number,origin:GenieOrigin,surface:FlightQuad){
  q=clamp(q)
  const bend=Math.sin(Math.PI*q),travel=clamp(q+.32*bend*(1-2*v)),spread=clamp(q+.7*bend*(1-2*v))
  const left=projectFlightPoint(surface,0,v),right=projectFlightPoint(surface,1,v)
  const center=mix(origin.x+width*origin.scale/2,(left.x+right.x)/2,travel)
  const rowWidth=mix(width*origin.scale,right.x-left.x,spread)
  const y=origin.y+v*height*(origin.scaleY??origin.scale)
  return {left:{x:center-rowWidth/2,y:mix(y,left.y,travel)},right:{x:center+rowWidth/2,y:mix(y,right.y,travel)}}
}
export function genieBandMatrix(q:number,index:number,bands:number,width:number,height:number,origin:GenieOrigin,surface=rectangularFlight(width,height)):number[]{
  const bandHeight=height/bands+.25
  const top=row(q,index/bands,width,height,origin,surface),bottom=row(q,index/bands+bandHeight/height,width,height,origin,surface)
  const m=homography([top.left,top.right,bottom.right,bottom.left])
  return [m.a/width,m.d/width,0,m.g/width,m.b/bandHeight,m.e/bandHeight,0,m.h/bandHeight,0,0,1,0,m.c,m.f,0,1]
}
export function genieBandTransform(q:number,index:number,bands:number,width:number,height:number,origin:GenieOrigin,surface?:FlightQuad):string{
  return `matrix3d(${genieBandMatrix(q,index,bands,width,height,origin,surface).join(',')})`
}
