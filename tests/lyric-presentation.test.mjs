import test from 'node:test'
import assert from 'node:assert/strict'
import {lyricReadingOffset,lyricPresentation,timedWordEmphasis,wordLift} from '../src/renderer/src/lyricPresentation.ts'

test('reading focus anchors the first line with bounded upper reading space',()=>{
 assert.equal(lyricReadingOffset(700),126);assert.equal(lyricReadingOffset(200),52);assert.equal(lyricReadingOffset(1000),144)
})
test('true overlapping words retain both voices until the earlier voice ends; seeks do not traverse intermediate lines',()=>{
 const lines=[{time:1,text:'a',endTime:100,words:[{time:1,duration:3,text:'a'}]},{time:3,text:'b',words:[{time:3,duration:3,text:'b'}]},{time:7,text:'c'}]
 assert.deepEqual(lyricPresentation(lines,.5),{index:-1,active:[]})
 assert.deepEqual(lyricPresentation(lines,3.5),{index:0,active:[0,1]})
 assert.deepEqual(lyricPresentation(lines,4),{index:1,active:[1]})
 assert.deepEqual(lyricPresentation(lines,8),{index:2,active:[2]})
 assert.deepEqual(lyricPresentation(lines,1.2),{index:0,active:[0]})
 assert.deepEqual(lyricPresentation([{time:1,text:'ordinary'},{time:2,text:'next'}],3),{index:1,active:[1]})
})
test('syllables rise once and hold through the phrase; phrase release has no overshoot',()=>{
 const w={time:10,duration:2,text:'held'}
 const short={...w,duration:.2}
 assert.equal(timedWordEmphasis(short,10.1),.45)
 assert.equal(timedWordEmphasis(w,9),0);assert.equal(timedWordEmphasis(w,NaN),0)
 assert.ok(timedWordEmphasis(w,10.1)>0&&timedWordEmphasis(w,10.1)<1)
 assert.equal(timedWordEmphasis(w,11),1);assert.equal(timedWordEmphasis(w,11.8),1)
 assert.ok(timedWordEmphasis(w,12.16)>.4&&timedWordEmphasis(w,12.16)<.6)
 assert.equal(timedWordEmphasis(w,12.4),0)
 assert.equal(timedWordEmphasis(short,10.5,12),.45)
 assert.equal(timedWordEmphasis(short,11.9,12),.45)
 let previous=0
 for(let t=10;t<12;t+=.005){const next=timedWordEmphasis(short,t,12);assert.ok(next>=previous);previous=next}
 previous=.45
 for(let t=12;t<12.4;t+=.005){const next=timedWordEmphasis(short,t,12);assert.ok(next<=previous+.000001);previous=next}
 assert.equal(timedWordEmphasis({...w,duration:0},10.1),0)
 for(let t=9;t<13;t+=.005)assert.ok(timedWordEmphasis(w,t)>=0&&timedWordEmphasis(w,t)<=1)
})

test('short words rise gently over multiple frames and release with the phrase',()=>{
 const word={time:1,duration:.08,text:'a'}
 assert.equal(wordLift(word,1,2),0)
 assert.ok(wordLift(word,1.04,2)<.03)
 assert.ok(wordLift(word,1.1,2)<wordLift(word,1.22,2))
 assert.equal(wordLift(word,1.5,2),.45)
 assert.equal(wordLift(word,2.33,2),0)
})
